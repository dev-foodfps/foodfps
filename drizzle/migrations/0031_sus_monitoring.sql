CREATE TABLE public.sus_watches (user_id uuid PRIMARY KEY REFERENCES public.profiles(user_id), watched_by uuid NOT NULL, enabled boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.sus_watches TO authenticated;
GRANT ALL ON public.sus_watches TO service_role;
ALTER TABLE public.sus_watches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read Sus watches" ON public.sus_watches FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'owner')));
CREATE TABLE public.sus_evidence (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(user_id), batch_id uuid NOT NULL UNIQUE, game_mode text NOT NULL, source text NOT NULL DEFAULT 'client_report' CHECK (source IN ('client_report','server_verified')), events jsonb NOT NULL DEFAULT '[]', flags jsonb NOT NULL DEFAULT '[]', status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewed','failed','banned')), verdict text, confidence integer CHECK (confidence BETWEEN 0 AND 100), reasoning text, error text, banned_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.sus_evidence TO authenticated;
GRANT ALL ON public.sus_evidence TO service_role;
ALTER TABLE public.sus_evidence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read Sus evidence" ON public.sus_evidence FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'owner')));
CREATE INDEX sus_evidence_user_time_idx ON public.sus_evidence(user_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.sus_set_watch(_user_id uuid, _enabled boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.has_role(auth.uid(),'owner') THEN RAISE EXCEPTION 'Owner required'; END IF;
INSERT INTO public.sus_watches(user_id,watched_by,enabled) VALUES (_user_id,auth.uid(),_enabled) ON CONFLICT(user_id) DO UPDATE SET enabled=excluded.enabled, watched_by=excluded.watched_by;
END; $$;
REVOKE ALL ON FUNCTION public.sus_set_watch(uuid,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.sus_set_watch(uuid,boolean) TO authenticated;
CREATE OR REPLACE FUNCTION public.sus_status() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS (SELECT 1 FROM public.sus_watches WHERE user_id=auth.uid() AND enabled); $$;
REVOKE ALL ON FUNCTION public.sus_status() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.sus_status() TO authenticated;
CREATE OR REPLACE FUNCTION public.sus_apply_ban(_evidence_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE e public.sus_evidence; BEGIN
SELECT * INTO e FROM public.sus_evidence WHERE id=_evidence_id FOR UPDATE;
IF e.id IS NULL OR e.source <> 'server_verified' OR e.status <> 'reviewed' OR e.verdict <> 'cheating' OR e.confidence < 99 OR length(coalesce(e.reasoning,'')) < 30 OR jsonb_array_length(e.flags)=0 THEN RETURN false; END IF;
IF public.has_role(e.user_id,'owner') THEN RETURN false; END IF;
INSERT INTO public.bans(user_id,banned_by,reason,hours,expires_at) VALUES(e.user_id,NULL,'Sus: macros/autoclicker — ' || left(e.reasoning,1200),336,now()+interval '14 days') ON CONFLICT(user_id) DO UPDATE SET hours=greatest(bans.hours,excluded.hours),reason=excluded.reason,expires_at=greatest(bans.expires_at,excluded.expires_at),banned_at=now();
UPDATE public.sus_evidence SET status='banned',banned_at=now() WHERE id=e.id;
RETURN true; END; $$;
REVOKE ALL ON FUNCTION public.sus_apply_ban(uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sus_apply_ban(uuid) TO service_role;