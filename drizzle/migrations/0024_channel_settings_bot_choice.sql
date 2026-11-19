alter table public.channel_settings add column if not exists telegram_bot text not null default '';

create or replace function public.admin_set_channel_settings(
  _telegram_target text, _telegram_join_url text,
  _discord_channel_id text, _discord_join_url text, _telegram_bot text
) returns void language plpgsql security definer set search_path = 'public' as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'not allowed'; end if;
  update public.channel_settings set
    telegram_target = coalesce(trim(_telegram_target), ''),
    telegram_join_url = coalesce(trim(_telegram_join_url), ''),
    discord_channel_id = coalesce(trim(_discord_channel_id), ''),
    discord_join_url = coalesce(trim(_discord_join_url), ''),
    telegram_bot = coalesce(trim(_telegram_bot), ''),
    updated_at = now()
  where id;
end $$;
revoke all on function public.admin_set_channel_settings(text, text, text, text, text) from public, anon;
grant execute on function public.admin_set_channel_settings(text, text, text, text, text) to authenticated;
drop function if exists public.admin_set_channel_settings(text, text, text, text);