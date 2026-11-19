"""Private Drive protocol checks, with no real credentials or network calls."""
import io
import unittest
from unittest.mock import MagicMock, patch
import drive_provider as drive


class DriveProtocol(unittest.TestCase):
    def test_chunks_remain_bounded_for_10_gib(self):
        self.assertEqual(drive.CHUNK_BYTES, 8 * 1024 * 1024)
        self.assertEqual((10 * 1024**3) // drive.CHUNK_BYTES, 1280)

    def test_sessions_never_leave_gateway(self):
        self.assertEqual(drive.session_gateway('https://www.googleapis.com/upload/drive/v3/files?upload_id=fixture'),
            drive.gateway('/upload/drive/v3/files?upload_id=fixture'))
        with self.assertRaises(ValueError):
            drive.session_gateway('https://evil.invalid/upload/drive/v3/files?upload_id=fixture')

    def test_verified_completion_required(self):
        start = MagicMock(status_code=200, headers={'Location': 'https://www.googleapis.com/upload/drive/v3/files?upload_id=fixture'})
        final = MagicMock(status_code=200)
        final.json.return_value = {'id': 'fixture_id', 'size': '3'}
        with patch.object(drive, 'headers', return_value={}), patch.object(drive.requests, 'post', return_value=start), patch.object(drive.requests, 'put', return_value=final) as put:
            self.assertEqual(drive.upload(io.BytesIO(b'abc'), 'file.txt', 'text/plain', 3), 'fixture_id')
            self.assertEqual(put.call_args.kwargs['headers']['Content-Range'], 'bytes 0-2/3')
            final.json.return_value['size'] = '2'
            with self.assertRaises(RuntimeError):
                drive.upload(io.BytesIO(b'abc'), 'file.txt', 'text/plain', 3)

    def test_multiple_ranges_fail_closed(self):
        with self.assertRaises(ValueError):
            drive.download('fixture_id', 'bytes=0-1,4-5')


if __name__ == '__main__':
    unittest.main()