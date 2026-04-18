-- Create dedicated custom_weapons table for storing real weapon stats
CREATE TABLE IF NOT EXISTS public.custom_weapons (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  damage integer NOT NULL DEFAULT 50,
  fire_rate real NOT NULL DEFAULT 0.2,
  ammo integer NOT NULL DEFAULT 30,
  spread real NOT NULL DEFAULT 5,
  bullet_speed real NOT NULL DEFAULT 400,
  color text NOT NULL DEFAULT '#FFB84D',
  is_melee boolean NOT NULL DEFAULT false,
  game_mode text,
  price_coins integer NOT NULL DEFAULT 0,
  price_gems integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.custom_weapons ENABLE ROW LEVEL SECURITY;

-- Anyone can view active custom weapons (so they can use them in-game)
CREATE POLICY "Anyone can view active custom weapons"
ON public.custom_weapons
FOR SELECT
USING (is_active = true);

-- Admins/owners can view all (including inactive)
CREATE POLICY "Admins can view all custom weapons"
ON public.custom_weapons
FOR SELECT TO authenticated
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

CREATE POLICY "Admins can insert custom weapons"
ON public.custom_weapons
FOR INSERT TO authenticated
WITH CHECK (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

CREATE POLICY "Admins can update custom weapons"
ON public.custom_weapons
FOR UPDATE TO authenticated
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]))
WITH CHECK (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

CREATE POLICY "Admins can delete custom weapons"
ON public.custom_weapons
FOR DELETE TO authenticated
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

-- Auto-update updated_at
CREATE TRIGGER update_custom_weapons_updated_at
BEFORE UPDATE ON public.custom_weapons
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at();