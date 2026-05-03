-- Add Cyborg pet (Epic, tech-themed with lasers / chain shock)
INSERT INTO public.pets (
  pet_key, name, rarity, description, color, emoji,
  damage, fire_rate, attack_range, move_speed, move_type, move_data, is_active
) VALUES (
  'cyborg',
  'Cyborg',
  'epic',
  'A high-tech battle drone that fires twin chain lightning lasers, arcing tech-shock between enemies.',
  '#00FFE0',
  '🤖',
  34,
  0.55,
  320,
  3,
  'chain',
  '{"color":"#00FFE0","projectile":"laser","chain_count":4,"chain_radius":160}'::jsonb,
  true
)
ON CONFLICT (pet_key) DO UPDATE SET
  name = EXCLUDED.name,
  rarity = EXCLUDED.rarity,
  description = EXCLUDED.description,
  color = EXCLUDED.color,
  emoji = EXCLUDED.emoji,
  damage = EXCLUDED.damage,
  fire_rate = EXCLUDED.fire_rate,
  attack_range = EXCLUDED.attack_range,
  move_speed = EXCLUDED.move_speed,
  move_type = EXCLUDED.move_type,
  move_data = EXCLUDED.move_data,
  is_active = true;

-- Lower dragon odds dramatically across every egg tier in hatch_egg().
CREATE OR REPLACE FUNCTION public.hatch_egg(_egg_tier egg_tier)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

  CASE _egg_tier
    WHEN 'wood'    THEN _cost_coins := 200;
    WHEN 'bronze'  THEN _cost_coins := 1000;
    WHEN 'silver'  THEN _cost_gems := 50;
    WHEN 'gold'    THEN _cost_gems := 200;
    WHEN 'diamond' THEN _cost_gold := 25;
  END CASE;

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

  _roll := random();

  -- Dragon chances drastically reduced (~1/20th of previous values).
  CASE _egg_tier
    WHEN 'wood' THEN
      -- Dragon 0.005% / Legendary ~1% / Epic ~4% / Rare ~25% / Common rest
      IF _roll < 0.00005 THEN _rarity := 'dragon';
      ELSIF _roll < 0.01 THEN _rarity := 'legendary';
      ELSIF _roll < 0.05 THEN _rarity := 'epic';
      ELSIF _roll < 0.30 THEN _rarity := 'rare';
      ELSE _rarity := 'common';
      END IF;
    WHEN 'bronze' THEN
      -- Dragon 0.05%
      IF _roll < 0.0005 THEN _rarity := 'dragon';
      ELSIF _roll < 0.05 THEN _rarity := 'legendary';
      ELSIF _roll < 0.20 THEN _rarity := 'epic';
      ELSIF _roll < 0.60 THEN _rarity := 'rare';
      ELSE _rarity := 'common';
      END IF;
    WHEN 'silver' THEN
      -- Dragon 0.15%
      IF _roll < 0.0015 THEN _rarity := 'dragon';
      ELSIF _roll < 0.15 THEN _rarity := 'legendary';
      ELSIF _roll < 0.50 THEN _rarity := 'epic';
      ELSIF _roll < 0.85 THEN _rarity := 'rare';
      ELSE _rarity := 'common';
      END IF;
    WHEN 'gold' THEN
      -- Dragon 0.4%
      IF _roll < 0.004 THEN _rarity := 'dragon';
      ELSIF _roll < 0.55 THEN _rarity := 'legendary';
      ELSIF _roll < 0.90 THEN _rarity := 'epic';
      ELSE _rarity := 'rare';
      END IF;
    WHEN 'diamond' THEN
      -- Dragon 0.5% (was 9%)
      IF _roll < 0.005 THEN _rarity := 'dragon';
      ELSIF _roll < 0.80 THEN _rarity := 'legendary';
      ELSE _rarity := 'epic';
      END IF;
  END CASE;

  IF _rarity = 'dragon' THEN
    SELECT public.try_claim_dragon() INTO _dragon_ok;
    IF NOT _dragon_ok THEN
      _rarity := 'legendary';
    END IF;
  END IF;

  SELECT id, pet_key INTO _pet_id, _pet_key
  FROM public.pets
  WHERE rarity = _rarity AND is_active = true
  ORDER BY random()
  LIMIT 1;

  IF _pet_id IS NULL THEN
    RAISE EXCEPTION 'No pets available for rarity %', _rarity;
  END IF;

  INSERT INTO public.player_pets (user_id, pet_id, obtained_via)
  VALUES (_user_id, _pet_id, 'egg_' || _egg_tier::text)
  ON CONFLICT (user_id, pet_id) DO NOTHING;

  RETURN _pet_key;
END;
$function$;