-- Point the owner-rank protection at the real admin auth account (the earlier id was an orphaned profile)
CREATE OR REPLACE FUNCTION public.protect_admin_owner_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.user_id = '346251a6-f2b0-4f1d-b239-b5af383a0af9' AND OLD.role = 'owner'::app_role THEN
    RAISE EXCEPTION 'The ADMIN account owner rank cannot be removed';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.user_id = '346251a6-f2b0-4f1d-b239-b5af383a0af9' AND OLD.role = 'owner'::app_role AND NEW.role <> 'owner'::app_role THEN
    RAISE EXCEPTION 'The ADMIN account owner rank cannot be changed';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;