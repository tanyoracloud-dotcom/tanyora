CREATE TABLE public.payout_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  earning_percent numeric NOT NULL DEFAULT 100 CHECK (earning_percent >= 1 AND earning_percent <= 100),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.payout_settings (id) VALUES (true) ON CONFLICT DO NOTHING;
GRANT SELECT ON public.payout_settings TO authenticated, anon;
GRANT ALL ON public.payout_settings TO service_role;
ALTER TABLE public.payout_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone reads payout settings" ON public.payout_settings FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.admin_set_earning_percent(_percent numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'not allowed'; end if;
  if _percent is null or _percent < 1 or _percent > 100 then raise exception 'Percent must be between 1 and 100'; end if;
  update public.payout_settings set earning_percent = round(_percent, 2), updated_at = now() where id;
end $$;
REVOKE ALL ON FUNCTION public.admin_set_earning_percent(numeric) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_earning_percent(numeric) TO authenticated;

CREATE OR REPLACE FUNCTION public.record_view(_slug text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o uuid; fid uuid; pf uuid; po uuid; pb boolean; r uuid; b boolean; v uuid := auth.uid(); n int;
  pct numeric; amt numeric; com numeric;
begin
  if not public.claim_file_view(_slug) then return; end if;
  update public.files set views = views + 1 where slug = _slug returning owner_id, id, parent_file_id into o, fid, pf;
  if o is null then return; end if;
  insert into public.view_daily(file_id, owner_id, day, views) values (fid, o, current_date, 1)
    on conflict (file_id, day) do update set views = view_daily.views + 1;
  if o = v then return; end if;
  select coalesce((select earning_percent from public.payout_settings where id), 100) into pct;
  amt := 0.004 * pct / 100; com := amt / 10;
  select referred_by, blocked into r, b from public.profiles where id = o;
  if not b then
    update public.profiles set balance = balance + amt where id = o;
    if r is not null then
      update public.profiles set balance = balance + com, referral_earnings = referral_earnings + com where id = r;
      insert into public.referral_daily(referrer_id, referred_id, day, commission) values (r, o, current_date, com)
        on conflict (referrer_id, referred_id, day) do update set commission = referral_daily.commission + com;
    end if;
    if pf is not null then
      select f.owner_id into po from public.files f where f.id = pf;
      if po is not null and po <> o and po is distinct from v then
        select blocked into pb from public.profiles where id = po;
        if not coalesce(pb, true) then
          update public.profiles set balance = balance + 0.00015 where id = po;
          insert into public.oc_bonus_daily(owner_id, day, views, amount) values (po, current_date, 1, 0.00015)
            on conflict (owner_id, day) do update set views = oc_bonus_daily.views + 1, amount = oc_bonus_daily.amount + 0.00015;
        end if;
      end if;
    end if;
  end if;
end $function$;