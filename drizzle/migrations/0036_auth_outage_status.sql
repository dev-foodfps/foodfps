CREATE TABLE public.auth_outage_status (
 id boolean PRIMARY KEY DEFAULT true CHECK (id),
 forced_temporary boolean NOT NULL DEFAULT false,
 auth_down boolean NOT NULL DEFAULT false,
 consecutive_failures integer NOT NULL DEFAULT 0,
 checked_at timestamptz,
 probe_started_at timestamptz,
 outage_started_at timestamptz,
 alert_sent boolean NOT NULL DEFAULT false,
 alert_claimed_at timestamptz
);
GRANT ALL ON public.auth_outage_status TO service_role;
ALTER TABLE public.auth_outage_status ENABLE ROW LEVEL SECURITY;
INSERT INTO public.auth_outage_status(id) VALUES(true);
CREATE FUNCTION public.claim_auth_health_probe() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 UPDATE public.auth_outage_status SET probe_started_at=now() WHERE id=true AND (probe_started_at IS NULL OR probe_started_at < now()-interval '60 seconds');
 RETURN FOUND;
END $$;
CREATE FUNCTION public.complete_auth_health_probe(_healthy boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 UPDATE public.auth_outage_status SET
 consecutive_failures=CASE WHEN _healthy THEN 0 ELSE consecutive_failures+1 END,
 auth_down=CASE WHEN _healthy THEN false ELSE consecutive_failures+1 >= 2 END,
 outage_started_at=CASE WHEN _healthy THEN NULL WHEN NOT auth_down AND consecutive_failures+1 >= 2 THEN now() ELSE outage_started_at END,
 alert_sent=CASE WHEN _healthy THEN false ELSE alert_sent END,
 alert_claimed_at=CASE WHEN _healthy THEN NULL ELSE alert_claimed_at END,
 checked_at=now() WHERE id=true;
END $$;
CREATE FUNCTION public.claim_auth_outage_alert() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 UPDATE public.auth_outage_status SET alert_claimed_at=now() WHERE id=true AND auth_down AND NOT alert_sent AND (alert_claimed_at IS NULL OR alert_claimed_at < now()-interval '5 minutes');
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.claim_auth_health_probe() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_auth_health_probe(boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_auth_outage_alert() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_auth_health_probe(), public.complete_auth_health_probe(boolean), public.claim_auth_outage_alert() TO service_role;