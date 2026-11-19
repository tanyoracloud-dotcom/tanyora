# Private Google Drive storage (VPS only)

The storage-protocol adapter routes new `files` uploads to the operator's connected Drive through the connector gateway. Website and existing Android APKs keep their current backend URLs, insertion flow and signed-link player. Other buckets and existing R2 files keep their original storage provider. Drive objects are private; no Drive permissions are made public.

## Deployment

Back up the database, Nginx configuration, safety service and daemon config before applying `drive-storage.sql`. Install Python `requests`, `psycopg2`, and `werkzeug`. Deploy `drive_provider.py`, `drive_service.py`, and the Drive-aware safety scanner together, preserving the current safety environment. Add gateway credentials through a protected environment file, never source control. Install `tanyora-drive.service` and route `/backend/storage/v1/object/` to port 3200, rewriting `/backend` away, disabling buffering and caching. Retain the existing render/image delivery guard. Test Nginx before reloading. Schema must precede the updated scanner.

## Limits and unfinished large-file sharing

The operator Drive has a verified 5 TiB quota. Uploads stream through temporary VPS disk with bounded 8 MiB gateway chunks; at most one upload runs at once, with a 2 GiB temporary-space reserve. The adapter accepts supported uploads up to 10 GiB. This is not a scalability guarantee. Existing Android builds still base64-read the whole file and are not suitable for 5–10 GiB uploads.

The actual ClamAV daemon is configured for 100 MiB full-file scans. Files above verified scanning capacity stay private/unsupported, never automatically approved. Do not simply raise limits to 10 GiB: the scanner's technical limits and VPS resources need a separately validated large-file scanning solution. Drive upload availability does not mean 10 GiB safe playback is implemented.

Signed delivery rechecks current file safety, account state, expiry and original/copy holds on every request. Owner deletion tombstones the private mapping before asynchronous provider deletion; orphaned uploads are removed after 24 hours. Account removal is detected through disappearance of metadata. Converted files do not own originals. Provider failures return a retry message, not fallback uploads to R2 or public Drive URLs.

Before production claims, verify real authenticated upload/metadata insertion, clean scan, signed media read including byte ranges, expiry/report revocation, conversion and cleanup on the VPS. A connector-only upload/readback is not enough.

## Verified activation, 19 November 2026

Backup `/var/backups/tanyora/drive-20261119T063359Z` includes a complete database dump, prior safety service and Nginx configuration. Adapter and Drive-aware scanner are active; Nginx syntax and service health passed. Two isolated temporary authenticated accounts verified multipart upload with no R2 copy, metadata insertion, quarantine signing denial, complete clean malware scan and automatic approval, signed read and 206 byte-range delivery, cross-account deletion denial, conversion to the same original, report revocation of an issued URL and owner tombstoning. All fixture users/files were removed. Public live Privacy and Terms disclose Drive and availability/data-loss risks, verified in Chromium.

7 provider/delivery tests, 8 scanner tests, 25 safety-policy tests and 34 web sharing/safety tests passed. Actual Android device upload and signed-in website upload UI remain unverified. Large-file safety limits have not been relaxed; 5–10 GiB safe sharing is not complete. Existing-account objects were not migrated. Server provider credentials remain private and are not included in backups created before credential linking or in the repository.