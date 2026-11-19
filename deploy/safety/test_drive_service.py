import unittest
from unittest.mock import patch
import drive_service as service


class PrivateDelivery(unittest.TestCase):
    def test_signed_link_bound_to_exact_path_and_expiry(self):
        with patch.dict(service.os.environ, {'JWT_SECRET': 'isolated-fixture-only'}), patch.object(service.time, 'time', return_value=1000):
            token = service.sign('owner/file.mp4', 3600)
            self.assertTrue(service.valid_signature(token, 'owner/file.mp4'))
            self.assertFalse(service.valid_signature(token, 'owner/another.mp4'))
        with patch.dict(service.os.environ, {'JWT_SECRET': 'isolated-fixture-only'}), patch.object(service.time, 'time', return_value=4601):
            self.assertFalse(service.valid_signature(token, 'owner/file.mp4'))

    def test_upload_accepts_5_and_10_gib_but_not_larger(self):
        self.assertEqual(service.MAX_UPLOAD, 10 * 1024**3)
        self.assertIsNone(service.restriction('owner/video.mp4', 5 * 1024**3, service.MAX_UPLOAD))
        self.assertIsNone(service.restriction('owner/video.mp4', 10 * 1024**3, service.MAX_UPLOAD))
        self.assertIsNotNone(service.restriction('owner/video.mp4', 10 * 1024**3 + 1, service.MAX_UPLOAD))

    def test_interrupted_body_rejected(self):
        import io
        reader = service.LimitedReader(io.BytesIO(b'abc'), 4)
        self.assertEqual(reader.read(), b'abc')
        with self.assertRaises(ValueError):
            reader.read()


if __name__ == '__main__':
    unittest.main()