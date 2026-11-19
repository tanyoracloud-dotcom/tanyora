-- VPS only. No changes to managed storage schemas or generated clients.
BEGIN;
CREATE TABLE public.drive_objects (
  storage_path text PRIMARY KEY,
  owner_id uuid NOT NULL,
  drive_id text NOT NULL UNIQUE,
  size bigint NOT NULL CHECK (size > 0),
  mime text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  purged_at timestamptz
);
GRANT ALL ON public.drive_objects TO service_role;
ALTER TABLE public.drive_objects ENABLE ROW LEVEL SECURITY;
-- No client policies: identities are only available to the verified VPS service.
DO $$ DECLARE definition text; before_text text; after_text text; BEGIN
  before_text := 'NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id=''files'' AND name=NEW.storage_path)';
  after_text := '(NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id=''files'' AND name=NEW.storage_path) AND NOT EXISTS (SELECT 1 FROM public.drive_objects WHERE storage_path=NEW.storage_path AND owner_id=auth.uid() AND size=NEW.size AND mime=NEW.mime AND deleted_at IS NULL))';
  SELECT pg_get_functiondef('public.enforce_file_safety()'::regprocedure) INTO definition;
  IF position(before_text IN definition)=0 THEN RAISE EXCEPTION 'Unexpected safety trigger; review before applying'; END IF;
  EXECUTE replace(definition,before_text,after_text);
END $$;
COMMIT;