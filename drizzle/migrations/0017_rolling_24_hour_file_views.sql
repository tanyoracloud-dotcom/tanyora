ALTER TABLE public.view_events ADD COLUMN IF NOT EXISTS counted_at timestamptz NOT NULL DEFAULT clock_timestamp();
CREATE INDEX IF NOT EXISTS view_events_cooldown ON public.view_events(file_slug, viewer_id, counted_at DESC);
CREATE OR REPLACE FUNCTION public.claim_file_view(_slug text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v uuid := auth.uid(); t timestamptz;
BEGIN
  IF v IS NULL THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v::text || ':' || _slug, 0));
  t := clock_timestamp();
  IF EXISTS (SELECT 1 FROM public.view_events WHERE file_slug = _slug AND viewer_id = v AND counted_at > t - interval '24 hours') THEN RETURN false; END IF;
  INSERT INTO public.view_events(file_slug, viewer_id, day, counted_at) VALUES (_slug, v, current_date, t)
    ON CONFLICT (file_slug, viewer_id, day) DO UPDATE SET counted_at = EXCLUDED.counted_at;
  RETURN true;
END $function$;
REVOKE ALL ON FUNCTION public.claim_file_view(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_file_view(text) TO service_role;
DO $migration$
DECLARE definition text; old_block text := E'  if v is not null then\n    insert into public.view_events(file_slug, viewer_id) values (_slug, v) on conflict do nothing;\n    get diagnostics n = row_count;\n    if n = 0 then return; end if;\n  end if;';
BEGIN
  SELECT pg_get_functiondef('public.record_view(text)'::regprocedure) INTO definition;
  IF position(old_block IN definition) = 0 THEN RAISE EXCEPTION 'Unexpected record_view definition; migration refused'; END IF;
  EXECUTE replace(definition, old_block, '  if not public.claim_file_view(_slug) then return; end if;');
END $migration$;
COMMENT ON COLUMN public.view_events.counted_at IS 'Server timestamp of the last credited opening; rolling 24-hour viewer/file deduplication. Legacy rows start cooldown at migration time.';
NOTIFY pgrst, 'reload schema';