CREATE TABLE IF NOT EXISTS public.ip_access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_address text NOT NULL UNIQUE,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 1,
  last_user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ip_access_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners can view IP access logs" ON public.ip_access_logs;
CREATE POLICY "Owners can view IP access logs"
ON public.ip_access_logs
FOR SELECT
USING (has_role(auth.uid(), 'owner'::app_role));

DROP POLICY IF EXISTS "Owners can manage IP access logs" ON public.ip_access_logs;
CREATE POLICY "Owners can manage IP access logs"
ON public.ip_access_logs
FOR ALL
USING (has_role(auth.uid(), 'owner'::app_role))
WITH CHECK (has_role(auth.uid(), 'owner'::app_role));
