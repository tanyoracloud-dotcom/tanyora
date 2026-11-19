CREATE TABLE public.telegram_inbox (bot text NOT NULL, update_id bigint NOT NULL, payload jsonb NOT NULL, state text NOT NULL DEFAULT 'pending', attempts integer NOT NULL DEFAULT 0, result text, file_id uuid, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(bot,update_id));
GRANT ALL ON public.telegram_inbox TO service_role;
ALTER TABLE public.telegram_inbox ENABLE ROW LEVEL SECURITY;