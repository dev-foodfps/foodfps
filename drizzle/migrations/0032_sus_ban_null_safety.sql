CREATE OR REPLACE FUNCTION public.sus_apply_ban(_evidence_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE e public.sus_evidence; BEGIN
SELECT * INTO e FROM public.sus_evidence WHERE id=_evidence_id FOR UPDATE;
IF e.id IS NULL OR e.source IS DISTINCT FROM 'server_verified' OR e.status IS DISTINCT FROM 'reviewed' OR e.verdict IS DISTINCT FROM 'cheating' OR coalesce(e.confidence,0) < 99 OR length(coalesce(e.reasoning,'')) < 30 OR jsonb_array_length(e.flags)=0 THEN RETURN false; END IF;
IF public.has_role(e.user_id,'owner') THEN RETURN false; END IF;
INSERT INTO public.bans(user_id,banned_by,reason,hours,expires_at) VALUES(e.user_id,NULL,'Sus: macros/autoclicker — ' || left(e.reasoning,1200),336,now()+interval '14 days') ON CONFLICT(user_id) DO UPDATE SET hours=CASE WHEN bans.expires_at IS NULL THEN bans.hours ELSE greatest(bans.hours,excluded.hours) END,reason=excluded.reason,expires_at=CASE WHEN bans.expires_at IS NULL THEN NULL ELSE greatest(bans.expires_at,excluded.expires_at) END,banned_at=now();
UPDATE public.sus_evidence SET status='banned',banned_at=now() WHERE id=e.id;
RETURN true; END; $$;
REVOKE ALL ON FUNCTION public.sus_apply_ban(uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sus_apply_ban(uuid) TO service_role;