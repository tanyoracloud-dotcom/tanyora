CREATE OR REPLACE FUNCTION public.record_view(_slug text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare o uuid; fid uuid; pf uuid; po uuid; pb boolean; r uuid; b boolean; v uuid := auth.uid();
  pct numeric; amt numeric; own_amt numeric; share numeric := 0; com numeric;
begin
  if not public.claim_file_view(_slug) then return; end if;
  update public.files set views = views + 1 where slug = _slug returning owner_id, id, parent_file_id into o, fid, pf;
  if o is null then return; end if;
  insert into public.view_daily(file_id, owner_id, day, views) values (fid, o, current_date, 1)
    on conflict (file_id, day) do update set views = view_daily.views + 1;
  if o = v then return; end if;
  select coalesce((select earning_percent from public.payout_settings where id), 100) into pct;
  amt := 0.004 * pct / 100;
  select referred_by, blocked into r, b from public.profiles where id = o;
  if b then return; end if;
  if pf is not null then
    select f.owner_id into po from public.files f where f.id = pf;
    if po is not null and po <> o and po is distinct from v then
      select blocked into pb from public.profiles where id = po;
      if not coalesce(pb, true) then share := amt * 0.05; end if;
    end if;
  end if;
  own_amt := amt - share;
  com := own_amt / 10;
  update public.profiles set balance = balance + own_amt where id = o;
  if r is not null then
    update public.profiles set balance = balance + com, referral_earnings = referral_earnings + com where id = r;
    insert into public.referral_daily(referrer_id, referred_id, day, commission) values (r, o, current_date, com)
      on conflict (referrer_id, referred_id, day) do update set commission = referral_daily.commission + com;
  end if;
  if share > 0 then
    update public.profiles set balance = balance + share where id = po;
    insert into public.oc_bonus_daily(owner_id, day, views, amount) values (po, current_date, 1, share)
      on conflict (owner_id, day) do update set views = oc_bonus_daily.views + 1, amount = oc_bonus_daily.amount + share;
  end if;
end $function$;