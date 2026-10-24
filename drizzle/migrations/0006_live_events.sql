CREATE TABLE public.live_events (
  id text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  starts_at timestamptz,
  ends_at timestamptz,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.live_events TO anon, authenticated;
GRANT INSERT, UPDATE ON public.live_events TO authenticated;
GRANT ALL ON public.live_events TO service_role;
ALTER TABLE public.live_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read live events" ON public.live_events FOR SELECT USING (true);
CREATE POLICY "Admins insert live events" ON public.live_events FOR INSERT TO authenticated
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]));
CREATE POLICY "Admins update live events" ON public.live_events FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]));
INSERT INTO public.live_events (id, enabled, starts_at, ends_at) VALUES
  ('anniversary', true, timestamptz '2026-10-24 00:00:00-07', timestamptz '2026-11-06 00:00:00-08');
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_events;

CREATE OR REPLACE FUNCTION public.shooter1_can_use_gun(_user_id uuid, _gun_id text)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT _gun_id IN ('default_rifle','default_pistol','default_ak47')
    OR EXISTS (SELECT 1 FROM public.live_events e WHERE e.id = 'anniversary' AND e.enabled
               AND (e.starts_at IS NULL OR now() >= e.starts_at) AND (e.ends_at IS NULL OR now() < e.ends_at))
    OR EXISTS (SELECT 1 FROM public.shooter1_owned_guns WHERE user_id = _user_id AND gun_id = _gun_id)
    OR public.has_role(_user_id, 'admin') OR public.has_role(_user_id, 'owner')
$function$;

DROP POLICY "Signed-in read shooter1 abuse" ON public.shooter1_abuse_events;
CREATE POLICY "Players read active shooter1 abuse" ON public.shooter1_abuse_events FOR SELECT TO authenticated
  USING (ended_at IS NULL OR public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]));