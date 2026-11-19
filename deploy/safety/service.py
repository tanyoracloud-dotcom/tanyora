"""VPS-only service. Never import this module into the web/Worker application."""
import json
import os
import subprocess
import tempfile
import threading
import time
import shutil
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit

import psycopg2
import requests
import drive_provider
from policy import dangerous_signature, document_restriction, restriction, scan_result, automatic_sharing_status
from scan_config import scan_capacity


def db():
    return psycopg2.connect(host=os.environ['SAFETY_DB_HOST'], port=5432, dbname='postgres', user='postgres', password=os.environ['POSTGRES_PASSWORD'], connect_timeout=5)


def decide(path, status, note, claim):
    with db() as conn, conn.cursor() as cur:
        cur.execute("SELECT id FROM public.files WHERE id=%s AND scanned_at=%s AND scan_status='scanning' FOR UPDATE", claim)
        if cur.fetchone() is None:
            return  # Interrupted/requeued attempts cannot overwrite a newer result.
        cur.execute("SELECT id,moderation_status,moderation_note FROM public.files WHERE storage_path=%s FOR UPDATE", (path,))
        rows = cur.fetchall()
        group_blocked = any(old_status == 'blocked' for _, old_status, _ in rows)
        group_reported = any(old_note == 'Safety report: review required' for _, _, old_note in rows)
        for fid, old_status, old_note in rows:
            next_status = automatic_sharing_status(status, old_status, old_note)
            if group_blocked:
                next_status = 'blocked'
            elif group_reported:
                next_status = 'pending'
            next_note = old_note if old_status == 'blocked' else 'Blocked by related file moderation' if group_blocked else 'Safety report: review required' if group_reported else note
            cur.execute("UPDATE public.files SET scan_status=%s, scanned_at=now(), moderation_status=%s, moderation_note=%s WHERE id=%s", (status, next_status, next_note, fid))
        cur.execute("INSERT INTO public.content_safety_events(file_id,action,note) SELECT id,%s,%s FROM public.files WHERE storage_path=%s AND source='original'", ('scan_' + status, note, path))


def scan_one():
    with db() as conn, conn.cursor() as cur:
        cur.execute("SELECT id,storage_path,name,size FROM public.files WHERE source='original' AND scan_status='pending' ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED")
        row = cur.fetchone()
        if row is None:
            return False
        fid, path, name, size = row
        cur.execute("UPDATE public.files SET scan_status='scanning',scanned_at=now() WHERE id=%s RETURNING scanned_at", (fid,))
        claim = (fid, cur.fetchone()[0])
    def finish(status, note):
        decide(path, status, note, claim)
    try:
        max_bytes = scan_capacity()
    except (OSError, ValueError):
        finish('error', 'Antivirus capacity configuration requires verification')
        return True
    # Storage identity is immutable; display names can be renamed while queued.
    scan_name = path or name
    issue = restriction(scan_name, size, max_bytes)
    if issue or not path:
        finish('unsupported', issue or 'Missing uploaded file')
        return True
    key = os.environ['SERVICE_ROLE_KEY']
    if shutil.disk_usage(tempfile.gettempdir()).free < size + 64 * 1024 * 1024:
        finish('error', 'Insufficient temporary capacity for a complete scan')
        return True
    with tempfile.NamedTemporaryFile() as temporary:
        try:
            from urllib.parse import quote
            with db() as conn, conn.cursor() as cur:
                cur.execute('SELECT drive_id FROM public.drive_objects WHERE storage_path=%s AND deleted_at IS NULL', (path,))
                drive_row = cur.fetchone()
            response_source = drive_provider.download(drive_row[0]) if drive_row else requests.get('http://127.0.0.1:8000/storage/v1/object/authenticated/files/' + quote(path, safe='/'), headers={'apikey': key, 'Authorization': 'Bearer ' + key}, stream=True, timeout=(10, 90))
            with response_source as response:
                response.raise_for_status()
                total = 0
                prefix = b''
                for chunk in response.iter_content(65536):
                    if len(prefix) < 32:
                        prefix += chunk[:32 - len(prefix)]
                    total += len(chunk)
                    if total > max_bytes:
                        finish('unsupported', 'File exceeds antivirus scan limit')
                        return True
                    temporary.write(chunk)
                if total != size:
                    finish('error', 'Stored file size does not match upload metadata')
                    return True
                if dangerous_signature(prefix, scan_name):
                    finish('unsupported', 'Executable or archive disguised as another file type')
                    return True
            temporary.flush()
            issue = document_restriction(temporary.name, scan_name)
            if issue:
                finish('unsupported', issue)
                return True
            # Stream bytes across the daemon socket; services use isolated /tmp namespaces.
            # Use this exact verified config rather than a different default daemon.
            result = subprocess.run(['clamdscan', '--config-file', os.environ.get('SAFETY_CLAMD_CONFIG', '/etc/clamav/clamd.conf'), '--stream', '--no-summary', temporary.name], capture_output=True, text=True, timeout=int(os.environ.get('SAFETY_SCAN_TIMEOUT_SECONDS', '180')))
            status = scan_result(result.returncode, result.stdout) if not result.stderr.strip() else 'infected' if result.returncode == 1 else 'error'
            finish(status, 'Malware scan passed; sharing enabled automatically' if status == 'clean' else 'Malware detected' if status == 'infected' else 'Antivirus check unavailable; sharing blocked')
        except Exception:
            finish('error', 'Safety checking failed; sharing blocked')
    return True


def worker():
    # One worker across processes: no overlapping temp budgets or scan attempts.
    while True:
        try:
            with db() as lease, lease.cursor() as cur:
                cur.execute('SELECT pg_try_advisory_lock(3199001)')
                if not cur.fetchone()[0]:
                    time.sleep(15)
                    continue
                try:
                    # The previous sole worker is gone; all interrupted claims can retry.
                    cur.execute("UPDATE public.files SET scan_status='pending' WHERE scan_status='scanning'")
                    lease.commit()
                    while True:
                        cur.execute('SELECT 1')  # Detect lost lock connection before starting work.
                        if not scan_one():
                            time.sleep(5)
                finally:
                    cur.execute('SELECT pg_advisory_unlock(3199001)')
        except Exception:
            time.sleep(15)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Never log signed URLs or tokens.

    def do_GET(self):
        if self.path == '/health':
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b'ok')
            return
        path = urlsplit(self.headers.get('X-Original-URI', '')).path
        if self.headers.get('X-Original-Method', 'GET') not in ('GET', 'HEAD'):
            # Upload/signing requests remain protected by storage RLS; never override it.
            self.send_response(204)
            self.end_headers()
            return
        status = 403
        try:
            # Guard every object/render delivery path including issued-before-rollout URLs.
            pieces = unquote(path).split('/files/', 1)
            if len(pieces) != 2 or not pieces[1] or '\x00' in pieces[1]:
                raise ValueError('Invalid object path')
            storage_path = pieces[1]
            with db() as conn, conn.cursor() as cur:
                cur.execute("SELECT EXISTS (SELECT 1 FROM public.files WHERE storage_path=%s AND public.file_is_shareable(id))", (storage_path,))
                allowed = cur.fetchone()[0]
                if not allowed:
                    # Allow clean review media only for a verified admin bearer or admin-signed URL.
                    token = self.headers.get('Authorization', '').removeprefix('Bearer ')
                    query = urlsplit(self.headers.get('X-Original-URI', '')).query
                    from urllib.parse import parse_qs
                    token = token or parse_qs(query).get('token', [''])[0]
                    if token:
                        import base64
                        import hashlib
                        import hmac
                        parts = token.split('.')
                        if len(parts) == 3:
                            signing = (parts[0] + '.' + parts[1]).encode()
                            expected = base64.urlsafe_b64encode(hmac.new(os.environ['JWT_SECRET'].encode(), signing, hashlib.sha256).digest()).rstrip(b'=').decode()
                            if hmac.compare_digest(expected, parts[2]):
                                claims = json.loads(base64.urlsafe_b64decode(parts[1] + '=' * (-len(parts[1]) % 4)))
                                subject = claims.get('sub')
                                scoped = claims.get('url') == 'files/' + storage_path if 'url' in claims else claims.get('role') == 'authenticated'
                                if scoped and subject and claims.get('exp', 0) > time.time():
                                    cur.execute("SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=%s AND role='admin') AND EXISTS (SELECT 1 FROM public.files WHERE storage_path=%s AND scan_status='clean' AND moderation_status<>'blocked')", (subject, storage_path))
                                    allowed = cur.fetchone()[0]
                status = 204 if allowed else 403
        except Exception:
            status = 403
        self.send_response(status)
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()


if __name__ == '__main__':
    threading.Thread(target=worker, daemon=True).start()
    ThreadingHTTPServer(('127.0.0.1', 3199), Handler).serve_forever()
