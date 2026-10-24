-- Backfire must not raise: an exception rolls back the trigger's own counter-ban.
-- Instead, silently discard the ban row on ADMIN after banning the attacker.
CREATE OR REPLACE FUNCTION public.block_owner_bans()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Backfire: anyone who tries to ban the ADMIN account gets banned themselves,
  -- and their ban attempt is silently discarded (RETURN NULL skips the row).
  IF NEW.user_id = '346251a6-f2b0-4f1d-b239-b5af383a0af9' THEN
    IF NEW.banned_by IS NOT NULL
       AND NEW.banned_by <> NEW.user_id
       AND NOT public.has_role(NEW.banned_by, 'owner'::app_role) THEN
      INSERT INTO public.bans (user_id, banned_by, hours, reason, expires_at)
      VALUES (
        NEW.banned_by,
        '346251a6-f2b0-4f1d-b239-b5af383a0af9',
        336,
        'Attempted to ban the ADMIN account',
        now() + interval '14 days'
      )
      ON CONFLICT (user_id) DO UPDATE
        SET hours = EXCLUDED.hours,
            reason = EXCLUDED.reason,
            expires_at = EXCLUDED.expires_at,
            banned_at = now();
    END IF;
    RETURN NULL;
  END IF;

  -- Other owner accounts remain unbannable with a clear error
  IF public.has_role(NEW.user_id, 'owner'::app_role) THEN
    RAISE EXCEPTION 'Owner accounts cannot be banned';
  END IF;
  RETURN NEW;
END;
$$;