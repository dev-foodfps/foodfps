CREATE OR REPLACE FUNCTION public.validate_live_event_activation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  event_start timestamptz;
  event_end timestamptz;
BEGIN
  IF NEW.id NOT IN (
    'anniversary', 'birthday_bash', 'confetti_party', 'sugar_rush',
    'wacky_sizes', 'giant_enemies', 'tiny_enemies', 'double_score',
    'coin_frenzy', 'infinite_currency', 'weapon_buff', 'triple_score',
    'infinite_ammo', 'health_regen', 'slow_enemies', 'extra_pickups',
    'godmode_party', 'all_weapons_weekend', 'thanksgiving'
  ) THEN
    RAISE EXCEPTION 'Unsupported live event type';
  END IF;

  IF NOT NEW.enabled THEN
    RETURN NEW;
  END IF;

  event_start := COALESCE(NEW.starts_at, now());
  event_end := NEW.ends_at;
  IF event_end IS NULL THEN
    RAISE EXCEPTION 'Enabled live events must have an end time';
  END IF;
  IF event_end < event_start + interval '5 minutes'
    OR event_end > event_start + interval '7 days'
    OR event_end <= now() THEN
    RAISE EXCEPTION 'Live events must run between five minutes and seven days';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('live_event_activation'));

  IF EXISTS (
    SELECT 1 FROM public.live_event_audit
    WHERE event_id = NEW.id AND activated_at > now() - interval '5 minutes'
  ) THEN
    RAISE EXCEPTION 'Live event activation is cooling down';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.live_events active
    WHERE active.id <> NEW.id
      AND active.enabled
      AND COALESCE(active.starts_at, now()) < event_end
      AND event_start < COALESCE(active.ends_at, 'infinity'::timestamptz)
      AND (
        (NEW.id = 'anniversary' AND active.id IN ('godmode_party', 'all_weapons_weekend'))
        OR (active.id = 'anniversary' AND NEW.id IN ('godmode_party', 'all_weapons_weekend'))
        OR (NEW.id = 'double_score' AND active.id = 'triple_score')
        OR (NEW.id = 'triple_score' AND active.id = 'double_score')
      )
  ) THEN
    RAISE EXCEPTION 'Conflicting live event is already scheduled or active';
  END IF;

  INSERT INTO public.live_event_audit (event_id, actor_id)
  VALUES (NEW.id, auth.uid());
  RETURN NEW;
END;
$$;
