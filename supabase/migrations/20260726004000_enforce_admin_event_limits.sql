CREATE OR REPLACE FUNCTION public.validate_owner_abuse_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  activating boolean;
BEGIN
  IF NEW.event_type NOT IN (
    'ultimate', 'birthday', 'godmode_all', 'double_coins', 'score_100x', 'nuke',
    'godmode', 'all_weapons', 'slow_motion', 'double_xp', 'speed_boost',
    'weather_rain', 'weather_snow', 'weather_storm', 'weather_clear', 'weather_fog', 'weather_fire'
  ) THEN
    RETURN NEW;
  END IF;

  activating := NEW.is_active;
  IF NOT activating THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('admin_abuse:' || NEW.event_type));
  NEW.created_at := now();
  IF auth.uid() IS NOT NULL AND NEW.created_by <> auth.uid() THEN
    RAISE EXCEPTION 'Event creator must be the authenticated account';
  END IF;
  IF NEW.expires_at < now() + interval '5 minutes'
    OR NEW.expires_at > now() + interval '24 hours' THEN
    RAISE EXCEPTION 'Admin events must run between five minutes and 24 hours';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.admin_abuse_events
    WHERE event_type = NEW.event_type
      AND is_active
      AND expires_at > now()
  ) THEN
    RAISE EXCEPTION 'This admin event is already active';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.admin_abuse_events
    WHERE event_type = NEW.event_type
      AND created_at > now() - interval '5 minutes'
  ) THEN
    RAISE EXCEPTION 'Admin event activation is cooling down';
  END IF;
  RETURN NEW;
END;
$$;
