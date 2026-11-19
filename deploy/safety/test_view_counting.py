"""Integration tests; run only in a disposable tanyora_view_test_* database."""
import concurrent.futures
import os
from pathlib import Path
import shlex
import subprocess
import unittest


class ViewCountingTest(unittest.TestCase):
    viewer = "00000000-0000-0000-0000-000000000001"
    owner = "00000000-0000-0000-0000-000000000002"
    referrer = "00000000-0000-0000-0000-000000000003"

    @classmethod
    def sql(cls, query):
        command = shlex.split(os.environ.get("TANYORA_TEST_PSQL", "psql"))
        result = subprocess.run(command + ["-X", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", cls.database, "-At"],
                                input=query, text=True, capture_output=True)
        if result.returncode:
            raise AssertionError(result.stderr)
        return result.stdout.strip().splitlines()

    @classmethod
    def setUpClass(cls):
        cls.database = os.environ.get("TANYORA_TEST_DATABASE", "")
        if not cls.database.startswith("tanyora_view_test_"):
            raise unittest.SkipTest("requires a disposable tanyora_view_test_* database")
        cls.sql("""
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$
 SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
CREATE TABLE profiles(id uuid PRIMARY KEY, balance numeric DEFAULT 0, referral_earnings numeric DEFAULT 0, blocked boolean DEFAULT false, referred_by uuid);
CREATE TABLE files(id uuid PRIMARY KEY, slug text UNIQUE, owner_id uuid, parent_file_id uuid, views integer DEFAULT 0, safe boolean DEFAULT true);
CREATE TABLE view_events(file_slug text, viewer_id uuid, day date DEFAULT current_date, PRIMARY KEY(file_slug,viewer_id,day));
CREATE TABLE view_daily(file_id uuid, owner_id uuid, day date, views int, PRIMARY KEY(file_id,day));
CREATE TABLE referral_daily(referrer_id uuid, referred_id uuid, day date, commission numeric DEFAULT 0, PRIMARY KEY(referrer_id,referred_id,day));
CREATE TABLE oc_bonus_daily(owner_id uuid, day date, views int, amount numeric, PRIMARY KEY(owner_id,day));
CREATE FUNCTION file_is_shareable(_id uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT safe FROM files WHERE id=_id $$;
""")
        original = Path(os.environ["TANYORA_TEST_ORIGINAL_FUNCTION"]).read_text()
        original = original.replace("0.003", "0.004").replace("0.0003", "0.0004")
        cls.sql(original + ";")
        cls.sql(Path(os.environ["TANYORA_TEST_VIEW_MIGRATION"]).read_text())

    def setUp(self):
        self.sql("TRUNCATE view_events, view_daily, referral_daily, oc_bonus_daily, files, profiles;")
        self.sql(f"""
INSERT INTO profiles(id) VALUES ('{self.viewer}'),('{self.owner}'),('{self.referrer}');
UPDATE profiles SET referred_by='{self.referrer}' WHERE id='{self.owner}';
INSERT INTO files(id,slug,owner_id) VALUES ('10000000-0000-0000-0000-000000000001','file-a','{self.owner}'),('10000000-0000-0000-0000-000000000002','file-b','{self.owner}');
""")

    def record(self, slug="file-a", viewer=None):
        return self.sql(f"SET request.jwt.claim.sub='{viewer or self.viewer}'; SELECT record_view('{slug}');")

    def totals(self):
        return self.sql(f"SELECT views FROM files WHERE slug='file-a'; SELECT balance FROM profiles WHERE id='{self.owner}'; SELECT commission FROM referral_daily;")

    def test_repeat_open_counts_once_and_credits_once(self):
        self.record()
        self.record()
        self.assertEqual(self.totals(), ["1", "0.004", "0.0004"])

    def test_just_under_24_hours_is_not_counted(self):
        self.record()
        self.sql("UPDATE view_events SET counted_at=clock_timestamp()-interval '23 hours 59 minutes';")
        self.record()
        self.assertEqual(self.totals(), ["1", "0.004", "0.0004"])

    def test_24_hours_allows_one_new_count(self):
        self.record()
        self.sql("UPDATE view_events SET counted_at=clock_timestamp()-interval '24 hours';")
        self.record()
        self.record()
        self.assertEqual(self.totals(), ["2", "0.008", "0.0008"])

    def test_midnight_does_not_reset_cooldown(self):
        self.record()
        self.sql("UPDATE view_events SET day=current_date-1, counted_at=clock_timestamp()-interval '1 minute';")
        self.record()
        self.assertEqual(self.totals(), ["1", "0.004", "0.0004"])

    def test_other_files_and_other_viewers_are_independent(self):
        self.record()
        self.record("file-b")
        self.record(viewer=self.referrer)
        self.assertEqual(self.sql("SELECT sum(views) FROM files;"), ["3"])

    def test_concurrent_opens_credit_once(self):
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
            list(executor.map(lambda _: self.record(), range(16)))
        self.assertEqual(self.totals(), ["1", "0.004", "0.0004"])

    def test_anonymous_and_unsafe_do_not_count(self):
        self.sql("SET request.jwt.claim.sub=''; SELECT record_view('file-a');")
        self.sql("UPDATE files SET safe=false WHERE slug='file-a';")
        self.record()
        self.assertEqual(self.sql("SELECT views FROM files WHERE slug='file-a'; SELECT count(*) FROM view_events;"), ["0", "0"])

    def test_owner_open_does_not_earn(self):
        self.record(viewer=self.owner)
        self.record(viewer=self.owner)
        self.assertEqual(self.sql(f"SELECT views FROM files WHERE slug='file-a'; SELECT balance FROM profiles WHERE id='{self.owner}';"), ["1", "0"])

    def test_cooldown_helper_is_not_publicly_callable(self):
        self.assertEqual(self.sql("SELECT has_function_privilege('authenticated','claim_file_view(text)','EXECUTE'), has_function_privilege('anon','claim_file_view(text)','EXECUTE');"), ["f|f"])


if __name__ == "__main__":
    unittest.main()