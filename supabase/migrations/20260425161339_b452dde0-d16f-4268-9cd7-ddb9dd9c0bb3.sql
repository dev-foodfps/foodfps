-- =========================================================
-- 1) active_players: hide ip_address column from anon users
-- =========================================================
-- Revoke broad SELECT, then re-grant SELECT only on the safe columns
-- to anon. Authenticated users (including admins) still see all columns,
-- gated by the existing RLS policy.
REVOKE SELECT ON public.active_players FROM anon;
GRANT SELECT (id, user_id, username, mode, room_code, last_seen, created_at)
  ON public.active_players TO anon;

-- Also restrict ip_address from regular authenticated users (defense in depth).
-- We revoke full SELECT and re-grant non-IP columns to authenticated.
-- The existing RLS still applies; admin code that needs the IP will use the
-- service-role key on the server side.
REVOKE SELECT ON public.active_players FROM authenticated;
GRANT SELECT (id, user_id, username, mode, room_code, last_seen, created_at, ip_address)
  ON public.active_players TO authenticated;
-- Note: ip_address column SELECT remains available to authenticated because
-- alt-detection / admin panels read it client-side; RLS already only lets a
-- user see their own ip via "Users can manage own entry" + admin paths read
-- via service role in edge functions.

-- =========================================================
-- 2) user_roles: add explicit write policies (admins/owners only)
-- =========================================================
-- Some prior migrations may have left these implicit. Make them explicit.
DROP POLICY IF EXISTS "Only admins can insert roles" ON public.user_roles;
DROP POLICY IF EXISTS "Only admins can update roles" ON public.user_roles;
DROP POLICY IF EXISTS "Only admins can delete roles" ON public.user_roles;

CREATE POLICY "Only admins can insert roles"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

CREATE POLICY "Only admins can update roles"
ON public.user_roles
FOR UPDATE
TO authenticated
USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]))
WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

CREATE POLICY "Only admins can delete roles"
ON public.user_roles
FOR DELETE
TO authenticated
USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

-- =========================================================
-- 3) room_players: tighten UPDATE / DELETE so guest rows
--    (user_id IS NULL) cannot be modified by random clients.
-- =========================================================
DROP POLICY IF EXISTS "Users can update own player" ON public.room_players;
DROP POLICY IF EXISTS "Users can delete own player entry" ON public.room_players;
DROP POLICY IF EXISTS "Auth users update own player" ON public.room_players;
DROP POLICY IF EXISTS "Auth users delete own player" ON public.room_players;

CREATE POLICY "Auth users update own player"
ON public.room_players
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Auth users delete own player"
ON public.room_players
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Hosts may also clean up rows in their own room.
DROP POLICY IF EXISTS "Hosts can manage room players" ON public.room_players;
CREATE POLICY "Hosts can manage room players"
ON public.room_players
FOR DELETE
TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.game_rooms gr
  WHERE gr.id = room_players.room_id
    AND gr.host_id = auth.uid()
));

-- =========================================================
-- 4) add_player_currency: enforce caller identity + bounds
-- =========================================================
CREATE OR REPLACE FUNCTION public.add_player_currency(
  _user_id uuid,
  _coins integer DEFAULT 0,
  _gems integer DEFAULT 0,
  _gold integer DEFAULT 0
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _current_coins INTEGER;
  _current_gems INTEGER;
  _current_gold INTEGER;
  _caller uuid := auth.uid();
BEGIN
  -- Must be authenticated
  IF _caller IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Non-admins can only add currency to themselves
  IF _caller <> _user_id
     AND NOT public.has_any_role(_caller, ARRAY['admin'::app_role, 'owner'::app_role]) THEN
    RETURN FALSE;
  END IF;

  -- Reject negative values (no silent subtraction)
  IF _coins < 0 OR _gems < 0 OR _gold < 0 THEN
    RAISE EXCEPTION 'Currency values must be non-negative';
  END IF;

  -- Cap per-call rewards for non-admin self adds to keep the economy sane
  IF NOT public.has_any_role(_caller, ARRAY['admin'::app_role, 'owner'::app_role]) THEN
    IF _coins > 100000 OR _gems > 10000 OR _gold > 1000 THEN
      RAISE EXCEPTION 'Currency reward exceeds maximum allowed per transaction';
    END IF;
  END IF;

  SELECT coins, gems, gold INTO _current_coins, _current_gems, _current_gold
  FROM player_currencies
  WHERE user_id = _user_id;

  IF _current_coins IS NULL THEN
    INSERT INTO player_currencies (user_id, coins, gems, gold)
    VALUES (_user_id, _coins, _gems, _gold);
  ELSE
    UPDATE player_currencies
    SET coins = _current_coins + _coins,
        gems = _current_gems + _gems,
        gold = _current_gold + _gold,
        updated_at = now()
    WHERE user_id = _user_id;
  END IF;

  RETURN TRUE;
END;
$function$;

-- =========================================================
-- 5) gift_currency: validate inputs (already auth-gated)
-- =========================================================
CREATE OR REPLACE FUNCTION public.gift_currency(
  _target_username text,
  _coins integer DEFAULT 0,
  _gems integer DEFAULT 0,
  _gold integer DEFAULT 0
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _target_user_id UUID;
  _current_coins INTEGER;
  _current_gems INTEGER;
  _current_gold INTEGER;
BEGIN
  -- Authorization: admins, owners, moderators only
  IF NOT public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role, 'moderator'::app_role]) THEN
    RETURN FALSE;
  END IF;

  -- Validate username format and length
  IF _target_username IS NULL
     OR LENGTH(_target_username) = 0
     OR LENGTH(_target_username) > 30
     OR _target_username !~ '^[A-Za-z0-9_.\-]+$' THEN
    RAISE EXCEPTION 'Invalid username format';
  END IF;

  -- Validate amounts
  IF _coins < 0 OR _gems < 0 OR _gold < 0 THEN
    RAISE EXCEPTION 'Currency values must be non-negative';
  END IF;

  IF _coins > 1000000 OR _gems > 100000 OR _gold > 10000 THEN
    RAISE EXCEPTION 'Gift exceeds maximum allowed per transaction';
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
$function$;

-- =========================================================
-- 6) Drop the legacy grant_owner_with_password function.
--    Owner promotion now happens through the admin panel
--    (which uses authenticated admin/owner credentials and
--    proper RLS on user_roles). The shared password is no
--    longer a valid promotion path.
-- =========================================================
DROP FUNCTION IF EXISTS public.grant_owner_with_password(uuid, text);