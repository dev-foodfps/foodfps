ALTER TABLE public.session_recordings ADD COLUMN IF NOT EXISTS match_id uuid, ADD COLUMN IF NOT EXISTS game_mode text;
CREATE INDEX IF NOT EXISTS session_recordings_match_id_idx ON public.session_recordings(match_id) WHERE match_id IS NOT NULL;

CREATE TABLE public.recording_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  username text NOT NULL DEFAULT '',
  game_mode text,
  started_at timestamptz,
  ended_at timestamptz,
  duration_seconds integer NOT NULL DEFAULT 0,
  recording_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  verdict text,
  confidence integer,
  summary text,
  findings jsonb NOT NULL DEFAULT '[]'::jsonb,
  telemetry jsonb NOT NULL DEFAULT '{}'::jsonb,
  model text,
  error text,
  raw_deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recording_reviews_status_chk CHECK (status IN ('pending','completed','failed')),
  CONSTRAINT recording_reviews_verdict_chk CHECK (verdict IS NULL OR verdict IN ('clean','suspicious','likely_cheating')),
  CONSTRAINT recording_reviews_confidence_chk CHECK (confidence IS NULL OR (confidence BETWEEN 0 AND 100))
);
CREATE INDEX recording_reviews_created_idx ON public.recording_reviews(created_at DESC);
GRANT SELECT ON public.recording_reviews TO authenticated;
GRANT ALL ON public.recording_reviews TO service_role;
ALTER TABLE public.recording_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners can view recording reviews" ON public.recording_reviews FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'owner'));
CREATE TRIGGER recording_reviews_updated_at BEFORE UPDATE ON public.recording_reviews FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();