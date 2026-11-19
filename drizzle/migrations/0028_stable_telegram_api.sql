CREATE TABLE public.telegram_api_keys (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, api_key text NOT NULL UNIQUE CHECK (api_key ~ '^[A-Za-z]{15}$'), created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.telegram_api_keys TO service_role;
ALTER TABLE public.telegram_api_keys ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.telegram_api_key() RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE result text; alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'; bytes bytea; i integer;
BEGIN
IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND NOT blocked) THEN RAISE EXCEPTION 'Sign in required'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,3199));
SELECT api_key INTO result FROM public.telegram_api_keys WHERE user_id=auth.uid();
IF result IS NOT NULL THEN RETURN result; END IF;
LOOP
result := ''; bytes := gen_random_bytes(32);
FOR i IN 0..31 LOOP
IF get_byte(bytes,i)<208 THEN result := result || substr(alphabet,1+get_byte(bytes,i)%52,1); END IF;
EXIT WHEN length(result)=15;
END LOOP;
IF length(result)<>15 THEN CONTINUE; END IF;
BEGIN INSERT INTO public.telegram_api_keys(user_id,api_key) VALUES(auth.uid(),result); RETURN result;
EXCEPTION WHEN unique_violation THEN NULL; END;
END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.telegram_api_key() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.telegram_api_key() TO authenticated;
REVOKE DELETE ON public.telegram_accounts FROM authenticated;
DROP POLICY IF EXISTS telegram_owner_delete ON public.telegram_accounts;
NOTIFY pgrst, 'reload schema';