-- Make owner accounts unbannable: block any ban row for a user with the owner role
CREATE OR REPLACE FUNCTION public.block_owner_bans()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF public.has_role(NEW.user_id, 'owner'::app_role) THEN
    RAISE EXCEPTION 'Owner accounts cannot be banned';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS block_owner_bans_trigger ON public.bans;
CREATE TRIGGER block_owner_bans_trigger
  BEFORE INSERT OR UPDATE ON public.bans
  FOR EACH ROW EXECUTE FUNCTION public.block_owner_bans();

-- is_user_banned always returns false for owners
CREATE OR REPLACE FUNCTION public.is_user_banned(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN public.has_role(_user_id, 'owner'::app_role) THEN false
    ELSE EXISTS (
      SELECT 1 FROM public.bans
      WHERE user_id = _user_id AND expires_at > now()
    )
  END
$$;

-- The ADMIN account's owner rank can never be removed or downgraded
CREATE OR REPLACE FUNCTION public.protect_admin_owner_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.user_id = '24f01543-56fe-4bc2-94b8-1430210331a6' AND OLD.role = 'owner'::app_role THEN
    RAISE EXCEPTION 'The ADMIN account owner rank cannot be removed';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.user_id = '24f01543-56fe-4bc2-94b8-1430210331a6' AND OLD.role = 'owner'::app_role AND NEW.role <> 'owner'::app_role THEN
    RAISE EXCEPTION 'The ADMIN account owner rank cannot be changed';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS protect_admin_owner_role_trigger ON public.user_roles;
CREATE TRIGGER protect_admin_owner_role_trigger
  BEFORE DELETE OR UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.protect_admin_owner_role();