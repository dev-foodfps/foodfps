-- Rarity enum
CREATE TYPE public.pet_rarity AS ENUM ('common', 'rare', 'epic', 'legendary', 'dragon');

-- Egg tier enum
CREATE TYPE public.egg_tier AS ENUM ('wood', 'bronze', 'silver', 'gold', 'diamond');

-- Pets catalog (the 21 pets)
CREATE TABLE public.pets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_key text NOT NULL UNIQUE,
  name text NOT NULL,
  rarity public.pet_rarity NOT NULL,
  description text,
  color text NOT NULL DEFAULT '#FFFFFF',
  emoji text NOT NULL DEFAULT '🐾',
  damage integer NOT NULL DEFAULT 10,
  fire_rate real NOT NULL DEFAULT 1.0,
  attack_range real NOT NULL DEFAULT 200,
  move_speed real NOT NULL DEFAULT 1.0,
  move_type text NOT NULL DEFAULT 'shoot',
  move_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.pets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active pets"
ON public.pets FOR SELECT
USING (is_active = true);

CREATE POLICY "Owners and admins can manage pets"
ON public.pets FOR ALL
USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]))
WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

-- Player-owned pets
CREATE TABLE public.player_pets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  pet_id uuid NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  obtained_at timestamp with time zone NOT NULL DEFAULT now(),
  obtained_via text NOT NULL DEFAULT 'egg',
  UNIQUE (user_id, pet_id)
);

ALTER TABLE public.player_pets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own pets"
ON public.player_pets FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins view all player pets"
ON public.player_pets FOR SELECT
USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

CREATE POLICY "System inserts player pets"
ON public.player_pets FOR INSERT
WITH CHECK (auth.uid() = user_id OR public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

CREATE POLICY "Admins manage player pets"
ON public.player_pets FOR ALL
USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

-- Equipped pet (1 per player)
CREATE TABLE public.equipped_pet (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  pet_id uuid REFERENCES public.pets(id) ON DELETE SET NULL,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.equipped_pet ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own equipped pet"
ON public.equipped_pet FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Dragon global cap tracker
CREATE TABLE public.dragon_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  username text NOT NULL,
  claimed_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.dragon_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view dragon claims"
ON public.dragon_claims FOR SELECT
USING (true);

CREATE POLICY "Admins manage dragon claims"
ON public.dragon_claims FOR ALL
USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

-- Atomic dragon claim function
CREATE OR REPLACE FUNCTION public.try_claim_dragon()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id uuid := auth.uid();
  _username text;
  _count integer;
BEGIN
  IF _user_id IS NULL THEN
    RETURN false;
  END IF;

  -- Lock the table so concurrent hatches can't both succeed
  LOCK TABLE public.dragon_claims IN EXCLUSIVE MODE;

  SELECT COUNT(*) INTO _count FROM public.dragon_claims;
  IF _count >= 5 THEN
    RETURN false;
  END IF;

  -- Already has a dragon? still success (idempotent)
  IF EXISTS (SELECT 1 FROM public.dragon_claims WHERE user_id = _user_id) THEN
    RETURN true;
  END IF;

  SELECT username INTO _username FROM public.profiles WHERE user_id = _user_id;
  IF _username IS NULL THEN
    _username := 'unknown';
  END IF;

  INSERT INTO public.dragon_claims (user_id, username) VALUES (_user_id, _username);
  RETURN true;
END;
$$;

-- Hatch egg server-side: deducts currency, rolls pet, grants ownership
-- Returns the pet_key granted (or null on failure)
CREATE OR REPLACE FUNCTION public.hatch_egg(_egg_tier public.egg_tier)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id uuid := auth.uid();
  _cost_coins integer := 0;
  _cost_gems integer := 0;
  _cost_gold integer := 0;
  _cur_coins integer;
  _cur_gems integer;
  _cur_gold integer;
  _roll real;
  _rarity public.pet_rarity;
  _pet_id uuid;
  _pet_key text;
  _dragon_ok boolean;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Pricing per egg tier
  CASE _egg_tier
    WHEN 'wood'    THEN _cost_coins := 200;
    WHEN 'bronze'  THEN _cost_coins := 1000;
    WHEN 'silver'  THEN _cost_gems := 50;
    WHEN 'gold'    THEN _cost_gems := 200;
    WHEN 'diamond' THEN _cost_gold := 25;
  END CASE;

  -- Currency check + deduct
  SELECT coins, gems, gold INTO _cur_coins, _cur_gems, _cur_gold
  FROM public.player_currencies WHERE user_id = _user_id;

  IF _cur_coins IS NULL THEN
    INSERT INTO public.player_currencies (user_id, coins, gems, gold) VALUES (_user_id, 0, 0, 0);
    _cur_coins := 0; _cur_gems := 0; _cur_gold := 0;
  END IF;

  IF _cur_coins < _cost_coins OR _cur_gems < _cost_gems OR _cur_gold < _cost_gold THEN
    RAISE EXCEPTION 'Insufficient currency';
  END IF;

  UPDATE public.player_currencies
  SET coins = coins - _cost_coins,
      gems = gems - _cost_gems,
      gold = gold - _cost_gold,
      updated_at = now()
  WHERE user_id = _user_id;

  -- Roll rarity per egg tier (all <10% dragon, scaling with price)
  _roll := random();

  CASE _egg_tier
    WHEN 'wood' THEN
      -- Common 70 / Rare 25 / Epic 4 / Legendary 0.9 / Dragon 0.1
      IF _roll < 0.001 THEN _rarity := 'dragon';
      ELSIF _roll < 0.01 THEN _rarity := 'legendary';
      ELSIF _roll < 0.05 THEN _rarity := 'epic';
      ELSIF _roll < 0.30 THEN _rarity := 'rare';
      ELSE _rarity := 'common';
      END IF;
    WHEN 'bronze' THEN
      -- Common 40 / Rare 40 / Epic 15 / Legendary 4 / Dragon 1
      IF _roll < 0.01 THEN _rarity := 'dragon';
      ELSIF _roll < 0.05 THEN _rarity := 'legendary';
      ELSIF _roll < 0.20 THEN _rarity := 'epic';
      ELSIF _roll < 0.60 THEN _rarity := 'rare';
      ELSE _rarity := 'common';
      END IF;
    WHEN 'silver' THEN
      -- Common 15 / Rare 35 / Epic 35 / Legendary 12 / Dragon 3
      IF _roll < 0.03 THEN _rarity := 'dragon';
      ELSIF _roll < 0.15 THEN _rarity := 'legendary';
      ELSIF _roll < 0.50 THEN _rarity := 'epic';
      ELSIF _roll < 0.85 THEN _rarity := 'rare';
      ELSE _rarity := 'common';
      END IF;
    WHEN 'gold' THEN
      -- Rare 10 / Epic 35 / Legendary 47 / Dragon 8
      IF _roll < 0.08 THEN _rarity := 'dragon';
      ELSIF _roll < 0.55 THEN _rarity := 'legendary';
      ELSIF _roll < 0.90 THEN _rarity := 'epic';
      ELSE _rarity := 'rare';
      END IF;
    WHEN 'diamond' THEN
      -- Epic 20 / Legendary 71 / Dragon 9
      IF _roll < 0.09 THEN _rarity := 'dragon';
      ELSIF _roll < 0.80 THEN _rarity := 'legendary';
      ELSE _rarity := 'epic';
      END IF;
  END CASE;

  -- Dragon cap check
  IF _rarity = 'dragon' THEN
    SELECT public.try_claim_dragon() INTO _dragon_ok;
    IF NOT _dragon_ok THEN
      -- Fallback to legendary
      _rarity := 'legendary';
    END IF;
  END IF;

  -- Pick a random pet of that rarity
  SELECT id, pet_key INTO _pet_id, _pet_key
  FROM public.pets
  WHERE rarity = _rarity AND is_active = true
  ORDER BY random()
  LIMIT 1;

  IF _pet_id IS NULL THEN
    RAISE EXCEPTION 'No pets available for rarity %', _rarity;
  END IF;

  -- Grant ownership (idempotent on duplicate)
  INSERT INTO public.player_pets (user_id, pet_id, obtained_via)
  VALUES (_user_id, _pet_id, 'egg_' || _egg_tier::text)
  ON CONFLICT (user_id, pet_id) DO NOTHING;

  RETURN _pet_key;
END;
$$;