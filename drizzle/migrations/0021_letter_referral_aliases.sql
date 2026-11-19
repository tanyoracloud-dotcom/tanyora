CREATE SEQUENCE public.referral_letter_seq AS bigint MINVALUE 0 MAXVALUE 308915775 START 0 NO CYCLE;
CREATE OR REPLACE FUNCTION public.next_referral_letter_code() RETURNS text LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public AS $$
DECLARE n bigint; code text; i integer;
BEGIN
 LOOP
  n := nextval('public.referral_letter_seq'); code := '';
  FOR i IN 1..6 LOOP code := chr(97+(n%26)::integer)||code; n := n/26; END LOOP;
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE referral_code=code OR referral_short_code=code) THEN RETURN code; END IF;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.next_referral_letter_code() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.next_referral_letter_code() TO service_role;
ALTER TABLE public.profiles ADD COLUMN referral_letter_code text DEFAULT public.next_referral_letter_code();
CREATE UNIQUE INDEX profiles_referral_letter_unique ON public.profiles(referral_letter_code);
ALTER TABLE public.profiles ADD CONSTRAINT referral_letter_format CHECK(referral_letter_code ~ '^[a-z]{6}$');
ALTER TABLE public.profiles ALTER COLUMN referral_short_code SET DEFAULT NULL;
COMMENT ON COLUMN public.profiles.referral_short_code IS 'DEPRECATED for new links: preserved numeric aliases; use referral_letter_code';
CREATE OR REPLACE FUNCTION public.protect_referral_identifiers() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF current_user IN ('authenticated','anon') THEN
  NEW.referral_letter_code := OLD.referral_letter_code;
  NEW.referral_short_code := OLD.referral_short_code;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER profiles_protect_referral_identifiers BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.protect_referral_identifiers();
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ref uuid;
BEGIN
 SELECT id INTO ref FROM public.profiles WHERE (referral_code=NEW.raw_user_meta_data->>'ref' OR referral_short_code=NEW.raw_user_meta_data->>'ref' OR referral_letter_code=NEW.raw_user_meta_data->>'ref') AND NOT blocked;
 INSERT INTO public.profiles(id,email,display_name,referred_by) VALUES(NEW.id,NEW.email,coalesce(NEW.raw_user_meta_data->>'display_name',split_part(NEW.email,'@',1)),ref);
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.attach_signup_referral(_code text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ref uuid; me uuid := auth.uid(); n integer;
BEGIN
 IF me IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 IF _code IS NULL OR _code !~ '^[A-Za-z0-9]{2,20}$' THEN RETURN false; END IF;
 SELECT id INTO ref FROM public.profiles WHERE (referral_code=_code OR referral_short_code=_code OR referral_letter_code=_code) AND id<>me AND NOT blocked;
 IF ref IS NULL THEN RETURN false; END IF;
 UPDATE public.profiles SET referred_by=ref WHERE id=me AND referred_by IS NULL AND created_at>=now()-interval '10 minutes' AND balance=0 AND referral_earnings=0;
 GET DIAGNOSTICS n=ROW_COUNT;
 RETURN n=1;
END $$;
REVOKE ALL ON FUNCTION public.attach_signup_referral(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attach_signup_referral(text) TO authenticated;