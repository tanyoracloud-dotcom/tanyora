CREATE TABLE public.telegram_pairing (code_hash text PRIMARY KEY, user_id uuid NOT NULL, expires_at timestamptz NOT NULL);
GRANT ALL ON public.telegram_pairing TO service_role;
ALTER TABLE public.telegram_pairing ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.telegram_accounts (telegram_id bigint PRIMARY KEY, user_id uuid NOT NULL UNIQUE, connected_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, DELETE ON public.telegram_accounts TO authenticated;
GRANT ALL ON public.telegram_accounts TO service_role;
ALTER TABLE public.telegram_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY telegram_owner_read ON public.telegram_accounts FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE POLICY telegram_owner_delete ON public.telegram_accounts FOR DELETE TO authenticated USING (user_id=auth.uid());
CREATE TABLE public.telegram_deliveries (bot text NOT NULL, update_id bigint NOT NULL, user_id uuid NOT NULL, file_id uuid, PRIMARY KEY(bot,update_id));
GRANT ALL ON public.telegram_deliveries TO service_role;
ALTER TABLE public.telegram_deliveries ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.telegram_offsets (bot text PRIMARY KEY, next_update bigint NOT NULL DEFAULT 0);
GRANT ALL ON public.telegram_offsets TO service_role;
ALTER TABLE public.telegram_offsets ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.create_telegram_pairing() RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE code text; BEGIN
IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND NOT blocked) THEN RAISE EXCEPTION 'Sign in required'; END IF;
DELETE FROM public.telegram_pairing WHERE user_id=auth.uid() OR expires_at<now();
code:=replace(gen_random_uuid()::text,'-','');
INSERT INTO public.telegram_pairing VALUES(encode(digest(code,'sha256'),'hex'),auth.uid(),now()+interval '10 minutes');
RETURN code; END $$;
REVOKE ALL ON FUNCTION public.create_telegram_pairing() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_telegram_pairing() TO authenticated;