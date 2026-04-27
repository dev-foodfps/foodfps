-- 1) Owners bypass the 5-dragon worldwide cap and don't consume a slot.
CREATE OR REPLACE FUNCTION public.try_claim_dragon()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _user_id uuid := auth.uid();
  _username text;
  _count integer;
BEGIN
  IF _user_id IS NULL THEN
    RETURN false;
  END IF;

  -- Owners always succeed AND are NOT inserted into dragon_claims
  -- (so they never consume one of the 5 worldwide slots).
  IF public.has_role(_user_id, 'owner'::app_role) THEN
    RETURN true;
  END IF;

  LOCK TABLE public.dragon_claims IN EXCLUSIVE MODE;

  SELECT COUNT(*) INTO _count FROM public.dragon_claims;
  IF _count >= 5 THEN
    RETURN false;
  END IF;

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
$function$;

-- 2) Grant the calling owner every active pet (idempotent). Returns count granted.
CREATE OR REPLACE FUNCTION public.grant_all_pets_to_owner()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _user_id uuid := auth.uid();
  _granted integer := 0;
BEGIN
  IF _user_id IS NULL THEN
    RETURN 0;
  END IF;

  IF NOT public.has_role(_user_id, 'owner'::app_role) THEN
    RETURN 0;
  END IF;

  WITH ins AS (
    INSERT INTO public.player_pets (user_id, pet_id, obtained_via)
    SELECT _user_id, p.id, 'owner_grant'
    FROM public.pets p
    WHERE p.is_active = true
    ON CONFLICT (user_id, pet_id) DO NOTHING
    RETURNING 1
  )
  SELECT COUNT(*) INTO _granted FROM ins;

  RETURN _granted;
END;
$function$;