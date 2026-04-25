-- Open World progress + feature lock for beta/owner gating

CREATE TABLE public.open_world_progress (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE,
  discovered_pois text[] NOT NULL DEFAULT ARRAY[]::text[],
  last_x real NOT NULL DEFAULT 0,
  last_z real NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.open_world_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own open world progress"
ON public.open_world_progress FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own open world progress"
ON public.open_world_progress FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own open world progress"
ON public.open_world_progress FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all open world progress"
ON public.open_world_progress FOR SELECT
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

CREATE TRIGGER update_open_world_progress_updated_at
BEFORE UPDATE ON public.open_world_progress
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at();

-- Gate the open world mode behind beta_tester min role
INSERT INTO public.feature_locks (feature_key, label, min_role)
VALUES ('mode_open_world', 'Open World Mode', 'beta_tester')
ON CONFLICT DO NOTHING;