
-- Alt detection table
CREATE TABLE public.alt_detections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  primary_user_id UUID NOT NULL,
  alt_user_id UUID NOT NULL,
  primary_username TEXT NOT NULL,
  alt_username TEXT NOT NULL,
  detection_method TEXT NOT NULL,
  detection_details JSONB DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.alt_detections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can manage alt detections"
ON public.alt_detections FOR ALL
USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]))
WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

-- Deleted accounts (soft delete, 7-day retention)
CREATE TABLE public.deleted_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  original_user_id UUID NOT NULL,
  username TEXT NOT NULL,
  account_data JSONB DEFAULT '{}'::jsonb,
  deletion_reason TEXT,
  deleted_by UUID NOT NULL,
  deleted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days')
);

ALTER TABLE public.deleted_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can manage deleted accounts"
ON public.deleted_accounts FOR ALL
USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]))
WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

-- Add forgot_password_disabled to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS forgot_password_disabled BOOLEAN NOT NULL DEFAULT false;

-- Anti-cheat settings table
CREATE TABLE public.anti_cheat_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  max_session_score INTEGER NOT NULL DEFAULT 100000,
  max_score_per_minute INTEGER NOT NULL DEFAULT 10000,
  max_afk_ms INTEGER NOT NULL DEFAULT 120000,
  max_map_bounds_multiplier REAL NOT NULL DEFAULT 4.0,
  ban_hours INTEGER NOT NULL DEFAULT 87600,
  max_accuracy_percent REAL NOT NULL DEFAULT 98,
  max_flamethrower_kills INTEGER NOT NULL DEFAULT 100,
  warnings_before_ban INTEGER NOT NULL DEFAULT 3,
  enabled BOOLEAN NOT NULL DEFAULT true,
  speed_hack_threshold REAL NOT NULL DEFAULT 2.0,
  teleport_distance_threshold REAL NOT NULL DEFAULT 500,
  rapid_kill_threshold INTEGER NOT NULL DEFAULT 10,
  rapid_kill_window_seconds INTEGER NOT NULL DEFAULT 5,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID
);

ALTER TABLE public.anti_cheat_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read anti-cheat settings"
ON public.anti_cheat_settings FOR SELECT USING (true);

CREATE POLICY "Owners can manage anti-cheat settings"
ON public.anti_cheat_settings FOR ALL
USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]))
WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

-- Insert default anti-cheat config
INSERT INTO public.anti_cheat_settings (id) VALUES ('00000000-0000-0000-0000-000000000002');
