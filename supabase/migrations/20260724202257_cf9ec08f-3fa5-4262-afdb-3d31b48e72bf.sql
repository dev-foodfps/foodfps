-- 1. Drop bot system (remove tables entirely)
DROP TABLE IF EXISTS public.bot_instructions CASCADE;
DROP TABLE IF EXISTS public.bot_status CASCADE;
DROP TABLE IF EXISTS public.bot_accounts CASCADE;

-- 2. Add event_theme to game_settings
ALTER TABLE public.game_settings
  ADD COLUMN IF NOT EXISTS event_theme TEXT;

-- 3. AI Manager log
CREATE TABLE IF NOT EXISTS public.ai_manager_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  command TEXT NOT NULL,
  response TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, DELETE ON public.ai_manager_log TO authenticated;
GRANT ALL ON public.ai_manager_log TO service_role;

ALTER TABLE public.ai_manager_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can view ai manager log"
  ON public.ai_manager_log FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'owner'::app_role));

CREATE POLICY "Owners can insert ai manager log"
  ON public.ai_manager_log FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'owner'::app_role) AND owner_id = auth.uid());

CREATE POLICY "Owners can delete ai manager log"
  ON public.ai_manager_log FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'owner'::app_role));

CREATE INDEX IF NOT EXISTS ai_manager_log_owner_created_idx
  ON public.ai_manager_log (owner_id, created_at DESC);