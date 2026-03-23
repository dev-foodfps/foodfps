
-- Update bans RLS to allow moderators
DROP POLICY IF EXISTS "Admins and owners can manage bans" ON public.bans;
CREATE POLICY "Admins owners and mods can manage bans"
ON public.bans FOR ALL
TO authenticated
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role, 'moderator'::app_role]))
WITH CHECK (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role, 'moderator'::app_role]));

-- Update beta_testers RLS to allow moderators
DROP POLICY IF EXISTS "Admins and owners can manage beta testers" ON public.beta_testers;
CREATE POLICY "Admins owners and mods can manage beta testers"
ON public.beta_testers FOR ALL
TO authenticated
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role, 'moderator'::app_role]))
WITH CHECK (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role, 'moderator'::app_role]));

-- Update gift_currency function to allow moderators
CREATE OR REPLACE FUNCTION public.gift_currency(_target_username text, _coins integer DEFAULT 0, _gems integer DEFAULT 0, _gold integer DEFAULT 0)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _target_user_id UUID;
  _current_coins INTEGER;
  _current_gems INTEGER;
  _current_gold INTEGER;
BEGIN
  IF NOT has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role, 'moderator'::app_role]) THEN
    RETURN FALSE;
  END IF;

  SELECT user_id INTO _target_user_id
  FROM profiles
  WHERE LOWER(username) = LOWER(_target_username)
  LIMIT 1;

  IF _target_user_id IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT coins, gems, gold INTO _current_coins, _current_gems, _current_gold
  FROM player_currencies
  WHERE user_id = _target_user_id;

  IF _current_coins IS NULL THEN
    INSERT INTO player_currencies (user_id, coins, gems, gold)
    VALUES (_target_user_id, _coins, _gems, _gold);
  ELSE
    UPDATE player_currencies
    SET coins = _current_coins + _coins,
        gems = _current_gems + _gems,
        gold = _current_gold + _gold,
        updated_at = now()
    WHERE user_id = _target_user_id;
  END IF;

  RETURN TRUE;
END;
$$;
