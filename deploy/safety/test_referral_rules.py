"""Run against an explicitly disposable database, never the application database."""
import os
from pathlib import Path
import shlex
import subprocess
import unittest


class ReferralRulesTest(unittest.TestCase):
    @classmethod
    def sql(cls, query):
        command = shlex.split(os.environ.get("TANYORA_TEST_PSQL", "psql"))
        result = subprocess.run(command + ["-X", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", cls.database, "-At"], input=query, text=True, capture_output=True)
        if result.returncode:
            raise AssertionError(result.stderr)
        return result.stdout.strip().splitlines()

    @classmethod
    def setUpClass(cls):
        cls.database = os.environ.get("TANYORA_TEST_DATABASE", "")
        if not cls.database.startswith("tanyora_referral_test_"):
            raise unittest.SkipTest("requires disposable tanyora_referral_test_* database")
        cls.sql("""
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
CREATE TABLE profiles(id uuid PRIMARY KEY, email text, display_name text, referral_code text UNIQUE DEFAULT substr(md5(random()::text),1,8), referred_by uuid, blocked boolean DEFAULT false, balance numeric DEFAULT 0, referral_earnings numeric DEFAULT 0, created_at timestamptz DEFAULT now());
CREATE TABLE referral_daily(referrer_id uuid,referred_id uuid,day date,signup_bonus numeric DEFAULT 0,commission numeric DEFAULT 0);
CREATE TABLE fake_signup(id uuid,email text,raw_user_meta_data jsonb);
""")
        cls.sql(Path(os.environ["TANYORA_TEST_REFERRAL_MIGRATION"]).read_text())
        if os.environ.get("TANYORA_TEST_LETTER_MIGRATION"):
            cls.sql(Path(os.environ["TANYORA_TEST_LETTER_MIGRATION"]).read_text())
        if os.environ.get("TANYORA_TEST_RANDOM_MIGRATION"):
            cls.sql(Path(os.environ["TANYORA_TEST_RANDOM_MIGRATION"]).read_text())
        cls.sql("CREATE TRIGGER test_signup AFTER INSERT ON fake_signup FOR EACH ROW EXECUTE FUNCTION handle_new_user();")

    def setUp(self):
        self.sql("TRUNCATE profiles,referral_daily,fake_signup; INSERT INTO profiles(id,referral_code) VALUES ('00000000-0000-0000-0000-000000000001','legacy12');")
        if os.environ.get("TANYORA_TEST_RANDOM_MIGRATION"):
            self.sql("UPDATE profiles SET referral_letter_code='aaaaar' WHERE referral_code='legacy12';")

    def test_signup_no_bonus_and_legacy_attribution(self):
        self.sql("INSERT INTO fake_signup VALUES ('00000000-0000-0000-0000-000000000002','test@example.test','{\"ref\":\"legacy12\"}');")
        self.assertEqual(self.sql("SELECT balance,referral_earnings FROM profiles WHERE referral_code='legacy12'; SELECT count(*) FROM referral_daily; SELECT referred_by FROM profiles WHERE email='test@example.test';"), ["0|0", "0", "00000000-0000-0000-0000-000000000001"])

    def test_five_digit_codes_unique(self):
        if os.environ.get("TANYORA_TEST_LETTER_MIGRATION"):
            self.sql("UPDATE profiles SET referral_short_code='10005' WHERE referral_code='legacy12'; INSERT INTO fake_signup VALUES ('00000000-0000-0000-0000-000000000002','numeric@example.test','{\"ref\":\"10005\"}');")
            self.assertEqual(self.sql("SELECT referred_by FROM profiles WHERE email='numeric@example.test';"), ["00000000-0000-0000-0000-000000000001"])
            return
        self.sql("INSERT INTO profiles(id) SELECT md5(i::text)::uuid FROM generate_series(1,1000)i;")
        self.assertEqual(self.sql("SELECT count(distinct referral_short_code)=count(*) AND bool_and(referral_short_code ~ '^[0-9]{5}$') FROM profiles;"), ["t"])

    def test_short_code_signup_attribution(self):
        if os.environ.get("TANYORA_TEST_LETTER_MIGRATION"):
            self.sql("UPDATE profiles SET referral_short_code='10005' WHERE referral_code='legacy12';")
        self.sql("INSERT INTO fake_signup SELECT '00000000-0000-0000-0000-000000000002','short@example.test',jsonb_build_object('ref',referral_short_code) FROM profiles WHERE referral_code='legacy12';")
        self.assertEqual(self.sql("SELECT referred_by FROM profiles WHERE email='short@example.test'; SELECT balance FROM profiles WHERE referral_code='legacy12';"), ["00000000-0000-0000-0000-000000000001", "0"])

    def test_google_referral_is_write_once(self):
        self.sql("INSERT INTO profiles(id) VALUES ('00000000-0000-0000-0000-000000000002'); SET request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';")
        self.assertEqual(self.sql("SET request.jwt.claim.sub='00000000-0000-0000-0000-000000000002'; SELECT attach_signup_referral('legacy12'); SELECT attach_signup_referral('legacy12');"), ["SET", "t", "f"])

    def test_old_accounts_cannot_change_referral(self):
        self.sql("INSERT INTO profiles(id,created_at) VALUES ('00000000-0000-0000-0000-000000000002',now()-interval '1 day');")
        self.assertEqual(self.sql("SET request.jwt.claim.sub='00000000-0000-0000-0000-000000000002'; SELECT attach_signup_referral('legacy12');"), ["SET", "f"])

    def test_letter_codes_unique_and_signup_attribution(self):
        if not os.environ.get("TANYORA_TEST_LETTER_MIGRATION"):
            self.skipTest("letter migration not supplied")
        self.sql("INSERT INTO profiles(id) SELECT md5(i::text)::uuid FROM generate_series(1,1000)i;")
        if not os.environ.get("TANYORA_TEST_RANDOM_MIGRATION"):
            self.assertEqual(self.sql("SELECT count(distinct referral_letter_code)=count(*) AND bool_and(referral_letter_code ~ '^[a-z]{6}$') FROM profiles;"), ["t"])
        self.sql("INSERT INTO fake_signup SELECT '00000000-0000-0000-0000-000000000002','letters@example.test',jsonb_build_object('ref',referral_letter_code) FROM profiles WHERE referral_code='legacy12';")
        self.assertEqual(self.sql("SELECT referred_by FROM profiles WHERE email='letters@example.test'; SELECT balance FROM profiles WHERE referral_code='legacy12'; SELECT count(*) FROM referral_daily;"), ["00000000-0000-0000-0000-000000000001", "0", "0"])

    def test_letter_referral_attach_is_write_once(self):
        if not os.environ.get("TANYORA_TEST_LETTER_MIGRATION"):
            self.skipTest("letter migration not supplied")
        self.sql("INSERT INTO profiles(id) VALUES ('00000000-0000-0000-0000-000000000002');")
        self.assertEqual(self.sql("SET request.jwt.claim.sub='00000000-0000-0000-0000-000000000002'; SELECT attach_signup_referral(referral_letter_code) FROM profiles WHERE referral_code='legacy12'; SELECT attach_signup_referral(referral_letter_code) FROM profiles WHERE referral_code='legacy12';"), ["SET", "t", "f"])

    def test_random_codes_are_unique_and_not_sequential(self):
        if not os.environ.get("TANYORA_TEST_RANDOM_MIGRATION"):
            self.skipTest("random migration not supplied")
        self.sql("INSERT INTO profiles(id) SELECT md5(i::text)::uuid FROM generate_series(1,1000)i;")
        self.assertEqual(self.sql("SELECT count(distinct referral_random_code)=count(*), bool_and(referral_random_code ~ '^[a-z]{6}$'), count(*) FILTER (WHERE referral_random_code LIKE 'aaaa%') < 5 FROM profiles;"), ["t|t|t"])

    def test_random_and_existing_letter_links_attribute(self):
        if not os.environ.get("TANYORA_TEST_RANDOM_MIGRATION"):
            self.skipTest("random migration not supplied")
        self.sql("UPDATE profiles SET referral_letter_code='aaaaar' WHERE referral_code='legacy12'; INSERT INTO fake_signup SELECT '00000000-0000-0000-0000-000000000002','random@example.test',jsonb_build_object('ref',referral_random_code) FROM profiles WHERE referral_code='legacy12'; INSERT INTO fake_signup VALUES ('00000000-0000-0000-0000-000000000003','old@example.test','{\"ref\":\"aaaaar\"}');")
        self.assertEqual(self.sql("SELECT count(*) FROM profiles WHERE referred_by='00000000-0000-0000-0000-000000000001'; SELECT count(*) FROM referral_daily;"), ["2", "0"])


if __name__ == "__main__":
    unittest.main()