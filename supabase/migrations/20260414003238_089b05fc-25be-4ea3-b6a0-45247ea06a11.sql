
-- Add UNIQUE constraint on profiles.user_id if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_user_id_key'
  ) THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_user_id_key UNIQUE (user_id);
  END IF;
END $$;

-- Create session_recordings table for rrweb-based full-site recording
CREATE TABLE IF NOT EXISTS public.session_recordings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  username text NOT NULL,
  recording_data jsonb NOT NULL DEFAULT '[]'::jsonb,
  page_url text,
  duration_seconds integer NOT NULL DEFAULT 0,
  file_size integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.session_recordings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own recordings"
ON public.session_recordings FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all recordings"
ON public.session_recordings FOR SELECT
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

CREATE POLICY "Users can view own recordings"
ON public.session_recordings FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins can delete recordings"
ON public.session_recordings FOR DELETE
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

-- Create index for sorting by username and auto-cleanup
CREATE INDEX idx_session_recordings_username ON public.session_recordings (username);
CREATE INDEX idx_session_recordings_created_at ON public.session_recordings (created_at);

-- Update grant_owner_with_password to use vault secret instead of hardcoded password
CREATE OR REPLACE FUNCTION public.grant_owner_with_password(_user_id uuid, _password text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  correct_password text;
BEGIN
  -- Read from app_config table for the owner password
  SELECT value INTO correct_password FROM public.app_config WHERE key = 'owner_password' LIMIT 1;
  
  IF correct_password IS NULL OR _password != correct_password THEN
    RETURN false;
  END IF;

  DELETE FROM public.user_roles WHERE user_id = _user_id;
  INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, 'owner');

  INSERT INTO public.player_currencies (user_id, coins, gems, gold)
  VALUES (_user_id, 999999999, 999999999, 999999999)
  ON CONFLICT (user_id) DO UPDATE SET
    coins = 999999999, gems = 999999999, gold = 999999999, updated_at = now();

  RETURN true;
END;
$$;

-- Create app_config table for storing configurable values
CREATE TABLE IF NOT EXISTS public.app_config (
  key text PRIMARY KEY,
  value text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Only owners can manage config"
ON public.app_config FOR ALL
USING (has_role(auth.uid(), 'owner'::app_role))
WITH CHECK (has_role(auth.uid(), 'owner'::app_role));

CREATE POLICY "Admins can read config"
ON public.app_config FOR SELECT
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));
