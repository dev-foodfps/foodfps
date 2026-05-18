-- 1. Add 'creator' role
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'creator';

-- 2. Ban reason durations table
CREATE TABLE IF NOT EXISTS public.ban_reason_durations (
  reason_key text PRIMARY KEY,
  hours integer NOT NULL CHECK (hours > 0),
  label text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ban_reason_durations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read ban reason durations"
ON public.ban_reason_durations FOR SELECT
TO authenticated, anon
USING (true);

CREATE POLICY "Admins+ manage ban reason durations"
ON public.ban_reason_durations FOR ALL
TO authenticated
USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]))
WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

INSERT INTO public.ban_reason_durations (reason_key, hours, label) VALUES
  ('macros',   336,  '14 days — macros / automation'),
  ('alt',      168,  '7 days — alt account'),
  ('bugs',     336,  '14 days — bug exploit (small)'),
  ('bugs_big', 1440, '60 days — bug exploit (severe)'),
  ('cheating', 336,  '14 days — anti-cheat violation'),
  ('spam',     24,   '24 hours — spam'),
  ('toxicity', 72,   '72 hours — toxicity'),
  ('other',    336,  '14 days — other')
ON CONFLICT (reason_key) DO NOTHING;

-- 3. Helper: hours for a reason (case-insensitive substring match, default 336)
CREATE OR REPLACE FUNCTION public.get_ban_hours_for_reason(_reason text)
RETURNS integer
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _hours integer;
  _r text;
BEGIN
  _r := LOWER(COALESCE(_reason, ''));
  SELECT hours INTO _hours
  FROM public.ban_reason_durations
  WHERE _r LIKE '%' || reason_key || '%'
  ORDER BY LENGTH(reason_key) DESC
  LIMIT 1;
  RETURN COALESCE(_hours, 336);
END;
$$;

-- 4. RPC: record an anti-cheat offend; auto-ban at 2+ offends.
-- Called by the game client as the user themselves.
CREATE OR REPLACE FUNCTION public.record_anti_cheat_offend(_reason text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _count integer;
  _hours integer;
  _expires timestamptz;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Owners are exempt
  IF public.has_role(_uid, 'owner'::app_role) THEN
    RETURN jsonb_build_object('skipped', true, 'reason', 'owner_exempt');
  END IF;

  -- Insert the offend (system as offender_by = self for anti-cheat)
  INSERT INTO public.offends (offender_id, offended_by, reason)
  VALUES (_uid, _uid, 'anti-cheat: ' || COALESCE(_reason, 'unknown'));

  SELECT COUNT(*) INTO _count FROM public.offends WHERE offender_id = _uid;

  IF _count >= 2 THEN
    _hours := public.get_ban_hours_for_reason(COALESCE(_reason, 'cheating'));
    _expires := now() + (_hours || ' hours')::interval;

    INSERT INTO public.bans (user_id, banned_by, hours, reason, expires_at)
    VALUES (
      _uid, _uid, _hours,
      'Auto-ban (anti-cheat, ' || _count || ' offends): ' || COALESCE(_reason, 'cheating'),
      _expires
    )
    ON CONFLICT (user_id) DO UPDATE
      SET hours = EXCLUDED.hours,
          reason = EXCLUDED.reason,
          expires_at = EXCLUDED.expires_at,
          banned_at = now();

    RETURN jsonb_build_object('banned', true, 'offends', _count, 'hours', _hours);
  END IF;

  RETURN jsonb_build_object('banned', false, 'offends', _count);
END;
$$;

-- Allow the anti-cheat function to bypass the offends INSERT policy
-- since it is SECURITY DEFINER and acts on the user's own behalf.
DROP POLICY IF EXISTS "Users can insert anti-cheat self offends" ON public.offends;
CREATE POLICY "Users can insert anti-cheat self offends"
ON public.offends FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = offender_id
  AND auth.uid() = offended_by
  AND reason LIKE 'anti-cheat:%'
);