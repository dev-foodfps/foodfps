-- Pet upgrades: each player can level up each owned pet to boost damage & health.
CREATE TABLE IF NOT EXISTS public.pet_upgrades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  pet_id uuid NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  level integer NOT NULL DEFAULT 1,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, pet_id)
);

ALTER TABLE public.pet_upgrades ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own pet upgrades"
ON public.pet_upgrades FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users insert own pet upgrades"
ON public.pet_upgrades FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own pet upgrades"
ON public.pet_upgrades FOR UPDATE
USING (auth.uid() = user_id);

-- Atomic upgrade RPC: validates ownership, max level (10), spends coins
-- using a tier-scaled cost = 200 * level.
CREATE OR REPLACE FUNCTION public.upgrade_pet(_pet_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id uuid := auth.uid();
  _current_level integer;
  _next_level integer;
  _cost integer;
  _coins integer;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Must own the pet
  IF NOT EXISTS (SELECT 1 FROM public.player_pets WHERE user_id = _user_id AND pet_id = _pet_id) THEN
    RAISE EXCEPTION 'You do not own this pet';
  END IF;

  -- Read or create upgrade row
  SELECT level INTO _current_level FROM public.pet_upgrades
  WHERE user_id = _user_id AND pet_id = _pet_id;

  IF _current_level IS NULL THEN
    _current_level := 1;
  END IF;

  IF _current_level >= 10 THEN
    RAISE EXCEPTION 'Pet already max level';
  END IF;

  _next_level := _current_level + 1;
  _cost := 200 * _current_level;  -- cost to go from L→L+1

  -- Check + deduct coins
  SELECT coins INTO _coins FROM public.player_currencies WHERE user_id = _user_id;
  IF _coins IS NULL THEN
    INSERT INTO public.player_currencies (user_id, coins, gems, gold) VALUES (_user_id, 0, 0, 0);
    _coins := 0;
  END IF;

  IF _coins < _cost THEN
    RAISE EXCEPTION 'Not enough coins (need %)', _cost;
  END IF;

  UPDATE public.player_currencies
  SET coins = coins - _cost, updated_at = now()
  WHERE user_id = _user_id;

  -- Upsert level
  INSERT INTO public.pet_upgrades (user_id, pet_id, level)
  VALUES (_user_id, _pet_id, _next_level)
  ON CONFLICT (user_id, pet_id)
  DO UPDATE SET level = EXCLUDED.level, updated_at = now();

  RETURN _next_level;
END;
$$;