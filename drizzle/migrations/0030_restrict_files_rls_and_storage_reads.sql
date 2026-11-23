DROP POLICY IF EXISTS "anyone reads files" ON public.files;

REVOKE SELECT ON public.files FROM anon;

CREATE POLICY "owner reads own files"
  ON public.files
  FOR SELECT
  TO authenticated
  USING (auth.uid() = owner_id);

CREATE POLICY "admin reads all files"
  ON public.files
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "viewer reads watched files"
  ON public.files
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.view_events ve
      WHERE ve.viewer_id = auth.uid()
        AND ve.file_slug = files.slug
    )
  );

CREATE OR REPLACE FUNCTION public.convert_shared_file(_slug text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  me uuid := auth.uid();
  src public.files;
  new_id uuid;
  new_slug text;
BEGIN
  IF me IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_authenticated');
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = me AND blocked) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'blocked');
  END IF;

  IF _slug IS NULL OR _slug !~ '^[A-Za-z0-9_-]{1,64}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;

  SELECT * INTO src FROM public.files WHERE slug = _slug;
  IF src.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;

  IF src.expires_at IS NOT NULL AND src.expires_at <= now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'expired');
  END IF;

  IF src.owner_id = me THEN
    RETURN jsonb_build_object('ok', false, 'error', 'own_file');
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.files
    WHERE owner_id = me
      AND source = 'converted'
      AND storage_path IS NOT DISTINCT FROM src.storage_path
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_converted');
  END IF;

  INSERT INTO public.files (
    owner_id,
    name,
    file_type,
    mime,
    size,
    storage_path,
    source,
    parent_file_id
  )
  VALUES (
    me,
    src.name,
    src.file_type,
    src.mime,
    src.size,
    src.storage_path,
    'converted',
    src.id
  )
  RETURNING id, slug INTO new_id, new_slug;

  RETURN jsonb_build_object('ok', true, 'id', new_id, 'slug', new_slug);
END
$function$;

REVOKE ALL ON FUNCTION public.convert_shared_file(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.convert_shared_file(text) TO authenticated;

DROP POLICY IF EXISTS "files read all" ON storage.objects;

CREATE POLICY "files read own"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'files'
    AND (storage.foldername(name))[1] = (select auth.uid()::text)
  );

CREATE POLICY "admin reads stored files"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'files'
    AND public.has_role(auth.uid(), 'admin')
  );