import unittest
from unittest.mock import MagicMock, patch
import telegram_service as telegram

class TelegramRules(unittest.TestCase):
    def test_private_identity(self):
        self.assertIsNotNone(telegram.private_message({'message': {'chat': {'id': 123, 'type': 'private'}, 'from': {'id': 123}}}))
        self.assertIsNone(telegram.private_message({'message': {'chat': {'id': -123, 'type': 'group'}, 'from': {'id': 123}}}))
        self.assertIsNone(telegram.private_message({'message': {'chat': {'id': 456, 'type': 'private'}, 'from': {'id': 123}}}))

    def test_only_owner_hosts(self):
        self.assertEqual(telegram.source_slug('https://tanyora.com/s/abc123'), 'abc123')
        self.assertIsNone(telegram.source_slug('https://evil.test/s/abc123'))
        self.assertIsNone(telegram.source_slug('https://tanyora.com@evil.test/s/abc123'))
        self.assertIsNone(telegram.source_slug('http://tanyora.com/s/abc123'))

    def test_unconnected_cannot_upload(self):
        cur = MagicMock(); cur.fetchone.return_value = None
        conn = MagicMock(); conn.cursor.return_value.__enter__.return_value = cur
        with patch.object(telegram, 'db') as db, patch.object(telegram, 'upload') as upload:
            db.return_value.__enter__.return_value = conn
            result, done = telegram.process('upload', 1, {'message': {'chat': {'id': 123, 'type': 'private'}, 'from': {'id': 123}, 'video': {'file_id': 'test'}}}, None)
            self.assertIn('ACCOUNT NOT CONNECTED', result); self.assertTrue(done); upload.assert_not_called()

    def test_oversized_is_not_downloaded(self):
        with patch.object(telegram, 'api') as api:
            fid, result = telegram.upload('upload', 1, 'owner', {'file_size': 20 * 1024 * 1024 + 1})
            self.assertIsNone(fid); self.assertIn('20 MB', result); api.assert_not_called()

    def test_bad_pairing_never_queries(self):
        cur = MagicMock()
        self.assertFalse(telegram.pair(cur, 123, 'bad'))
        cur.execute.assert_not_called()

    def test_stable_fifteen_letter_key_is_reusable(self):
        for _ in range(2):
            cur = MagicMock(); cur.fetchone.side_effect = [('owner',), (123,)]
            self.assertTrue(telegram.pair(cur, 123, 'AbCdEfGhIjKlMnO'))
            self.assertIn('telegram_api_keys', cur.execute.call_args_list[0].args[0])
            self.assertFalse(any('DELETE FROM public.telegram_pairing' in c.args[0] for c in cur.execute.call_args_list))

    def test_stable_key_cannot_take_another_identity(self):
        cur = MagicMock(); cur.fetchone.side_effect = [('owner',), (999,)]
        self.assertFalse(telegram.pair(cur, 123, 'AbCdEfGhIjKlMnO'))
        self.assertFalse(any('DELETE' in c.args[0] for c in cur.execute.call_args_list))

    def test_short_key_is_rejected(self):
        cur = MagicMock()
        self.assertFalse(telegram.pair(cur,123,'AbCdEfGhI'))
        cur.execute.assert_not_called()

    def test_progress_card_shows_percent_and_eta(self):
        card = telegram.progress_card('cloud', 5 * 1024**2, 10 * 1024**2, telegram.time.monotonic() - 5)
        self.assertIn('50%', card); self.assertIn('Time left', card)

    def test_link_keyboard_offers_copy_and_share(self):
        rows = telegram.link_keyboard('x https://tanyora.com/s/abc123 y')['inline_keyboard']
        self.assertEqual(rows[0][1]['copy_text']['text'], 'https://tanyora.com/s/abc123')
        self.assertIn('t.me/share', rows[1][0]['url'])

if __name__ == '__main__':
    unittest.main()