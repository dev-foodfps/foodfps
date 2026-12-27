CREATE TABLE public.live_event_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id text NOT NULL,
  actor_id uuid,
  activated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX live_event_audit_cooldown_idx
ON public.live_event_audit (event_id, activated_at DESC);

ALTER TABLE public.live_event_audit ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners and admins can view live event audit"
ON public.live_event_audit
FOR SELECT
USING (
  public.has_role(auth.uid(), 'owner'::app_role)
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

CREATE OR REPLACE FUNCTION public.validate_live_event_activation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  event_start timestamptz;
  event_end timestamptz;
  activating boolean;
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

  activating := NEW.enabled AND (TG_OP = 'INSERT' OR NOT OLD.enabled);
  IF NOT NEW.enabled THEN
    RETURN NEW;
  END IF;

  event_start := COALESCE(NEW.starts_at, now());
  event_end := COALESCE(NEW.ends_at, 'infinity'::timestamptz);
  IF event_end < event_start + interval '5 minutes' THEN
    RAISE EXCEPTION 'Live events must run for at least five minutes';
  END IF;

  IF NOT activating THEN
    RETURN NEW;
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

CREATE TRIGGER validate_live_event_activation
BEFORE INSERT OR UPDATE ON public.live_events
FOR EACH ROW
EXECUTE FUNCTION public.validate_live_event_activation();

CREATE OR REPLACE FUNCTION public.validate_owner_abuse_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  activating boolean;
BEGIN
  IF NEW.event_type NOT IN ('ultimate', 'birthday', 'godmode_all', 'double_coins', 'score_100x') THEN
    RETURN NEW;
  END IF;

  activating := NEW.is_active AND (TG_OP = 'INSERT' OR NOT OLD.is_active);
  IF activating THEN
    PERFORM pg_advisory_xact_lock(hashtext('admin_abuse:' || NEW.event_type));
    NEW.created_at := now();
    IF auth.uid() IS NOT NULL THEN
      IF NEW.created_by <> auth.uid() THEN
        RAISE EXCEPTION 'Event creator must be the authenticated account';
      END IF;
    END IF;
    IF NEW.expires_at < now() + interval '5 minutes'
      OR NEW.expires_at > now() + interval '24 hours' THEN
      RAISE EXCEPTION 'Owner events must run between five minutes and 24 hours';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.admin_abuse_events
      WHERE event_type = NEW.event_type
        AND is_active
        AND expires_at > now()
    ) THEN
      RAISE EXCEPTION 'This owner event is already active';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.admin_abuse_events
      WHERE event_type = NEW.event_type
        AND created_at > now() - interval '5 minutes'
    ) THEN
      RAISE EXCEPTION 'Owner event activation is cooling down';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER validate_owner_abuse_event
BEFORE INSERT OR UPDATE ON public.admin_abuse_events
FOR EACH ROW
EXECUTE FUNCTION public.validate_owner_abuse_event();
