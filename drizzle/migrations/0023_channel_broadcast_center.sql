-- Website-only channel broadcast center: destinations, announcement log, admin controls.
-- No mobile/app code depends on this; the Android app never reads these tables.

create table public.channel_settings (
  id boolean primary key default true check (id),
  telegram_target text not null default '',
  telegram_join_url text not null default '',
  discord_channel_id text not null default '',
  discord_join_url text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.channel_settings (id) values (true) on conflict do nothing;
GRANT SELECT ON public.channel_settings TO authenticated;
GRANT ALL ON public.channel_settings TO service_role;
ALTER TABLE public.channel_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read channel settings" ON public.channel_settings FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  body text not null,
  channels text[] not null default '{}',
  status text not null default 'sent' check (status in ('sent','partial','failed')),
  results jsonb not null default '[]'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now()
);
GRANT SELECT, INSERT ON public.announcements TO authenticated;
GRANT ALL ON public.announcements TO service_role;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read announcements" ON public.announcements FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins log announcements" ON public.announcements FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));

create or replace function public.admin_set_channel_settings(
  _telegram_target text, _telegram_join_url text,
  _discord_channel_id text, _discord_join_url text
) returns void language plpgsql security definer set search_path = 'public' as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'not allowed'; end if;
  update public.channel_settings set
    telegram_target = coalesce(trim(_telegram_target), ''),
    telegram_join_url = coalesce(trim(_telegram_join_url), ''),
    discord_channel_id = coalesce(trim(_discord_channel_id), ''),
    discord_join_url = coalesce(trim(_discord_join_url), ''),
    updated_at = now()
  where id;
end $$;
revoke all on function public.admin_set_channel_settings(text, text, text, text) from public, anon;
grant execute on function public.admin_set_channel_settings(text, text, text, text) to authenticated;

-- Public join links only, for the /channels page. Destinations stay admin-only.
create or replace function public.channel_links()
returns json language sql security definer set search_path = 'public' as $$
  select json_build_object(
    'telegram', (select telegram_join_url from public.channel_settings where id),
    'discord', (select discord_join_url from public.channel_settings where id)
  )
$$;
revoke all on function public.channel_links() from public;
grant execute on function public.channel_links() to anon, authenticated;