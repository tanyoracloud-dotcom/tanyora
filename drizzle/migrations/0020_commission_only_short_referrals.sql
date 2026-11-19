CREATE SEQUENCE public.referral_short_code_seq AS integer MINVALUE 10000 MAXVALUE 99999 START 10000 NO CYCLE;
GRANT USAGE ON SEQUENCE public.referral_short_code_seq TO authenticated, service_role;
ALTER TABLE public.profiles ADD COLUMN referral_short_code text DEFAULT nextval('public.referral_short_code_seq')::text;
CREATE UNIQUE INDEX profiles_referral_short_code_unique ON public.profiles(referral_short_code);
ALTER TABLE public.profiles ADD CONSTRAINT referral_short_code_format CHECK (referral_short_code ~ '^[0-9]{5}$');
COMMENT ON COLUMN public.referral_daily.signup_bonus IS 'DEPRECATED: historical bonuses only; new signups earn no bonus';
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare ref uuid;
begin
 select id into ref from public.profiles where (referral_code = new.raw_user_meta_data->>'ref' or referral_short_code = new.raw_user_meta_data->>'ref') and not blocked;
 insert into public.profiles(id,email,display_name,referred_by) values(new.id,new.email,coalesce(new.raw_user_meta_data->>'display_name',split_part(new.email,'@',1)),ref);
 return new;
end $$;
CREATE OR REPLACE FUNCTION public.attach_signup_referral(_code text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare ref uuid; me uuid := auth.uid(); n integer;
begin
 if me is null then raise exception 'Sign in required'; end if;
 if _code is null or _code !~ '^[A-Za-z0-9]{2,20}$' then return false; end if;
 select id into ref from public.profiles where (referral_code=_code or referral_short_code=_code) and id<>me and not blocked;
 if ref is null then return false; end if;
 update public.profiles set referred_by=ref where id=me and referred_by is null and created_at >= now()-interval '10 minutes' and balance=0 and referral_earnings=0;
 get diagnostics n=row_count;
 return n=1;
end $$;
REVOKE ALL ON FUNCTION public.attach_signup_referral(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.attach_signup_referral(text) TO authenticated;
CREATE OR REPLACE FUNCTION public.my_referrals() RETURNS TABLE(name text, joined timestamptz, earned numeric) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
 select left(coalesce(p.display_name,'User'),2)||'***',p.created_at,coalesce((select sum(d.signup_bonus+d.commission) from public.referral_daily d where d.referrer_id=auth.uid() and d.referred_id=p.id),0) from public.profiles p where p.referred_by=auth.uid() order by p.created_at desc
$$;