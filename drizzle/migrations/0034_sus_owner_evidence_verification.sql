ALTER TABLE public.sus_evidence ADD COLUMN IF NOT EXISTS verified_by uuid, ADD COLUMN IF NOT EXISTS verified_at timestamptz, ADD COLUMN IF NOT EXISTS verification_notes text, ADD COLUMN IF NOT EXISTS supporting_review_id uuid REFERENCES public.recording_reviews(id);
CREATE OR REPLACE FUNCTION public.sus_apply_ban(_evidence_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE e public.sus_evidence; BEGIN
SELECT * INTO e FROM public.sus_evidence WHERE id=_evidence_id FOR UPDATE;
IF e.id IS NULL THEN RETURN false; END IF;
IF e.status='banned' THEN RETURN true; END IF;
IF e.source IS DISTINCT FROM 'server_verified' OR e.status IS DISTINCT FROM 'reviewed' OR e.verified_by IS NULL OR e.verified_at IS NULL OR length(trim(coalesce(e.verification_notes,''))) < 30 OR jsonb_typeof(e.flags) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
IF jsonb_array_length(e.flags)=0 OR NOT public.has_role(e.verified_by,'owner') OR public.has_role(e.user_id,'owner') THEN RETURN false; END IF;
IF NOT EXISTS (SELECT 1 FROM public.recording_reviews r WHERE r.id=e.supporting_review_id AND r.user_id=e.user_id AND r.game_mode=e.game_mode AND r.status='reviewed') THEN RETURN false; END IF;
INSERT INTO public.bans(user_id,banned_by,reason,hours,expires_at) VALUES(e.user_id,e.verified_by,'Sus: verified macros/autoclicker — ' || left(e.verification_notes,1200),336,now()+interval '14 days') ON CONFLICT(user_id) DO UPDATE SET hours=CASE WHEN bans.expires_at IS NULL THEN bans.hours ELSE greatest(bans.hours,excluded.hours) END,reason=excluded.reason,expires_at=CASE WHEN bans.expires_at IS NULL THEN NULL ELSE greatest(bans.expires_at,excluded.expires_at) END,banned_at=now();
UPDATE public.sus_evidence SET status='banned',banned_at=now() WHERE id=e.id;
RETURN true; END; $$;
REVOKE ALL ON FUNCTION public.sus_apply_ban(uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sus_apply_ban(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.sus_verify_evidence(_evidence_id uuid,_review_id uuid,_notes text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE e public.sus_evidence; BEGIN
IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'owner') THEN RAISE EXCEPTION 'Owner required'; END IF;
IF length(trim(coalesce(_notes,''))) < 30 OR length(_notes)>2000 THEN RAISE EXCEPTION 'Verification notes must be 30–2000 characters'; END IF;
SELECT * INTO e FROM public.sus_evidence WHERE id=_evidence_id FOR UPDATE;
IF e.id IS NULL THEN RAISE EXCEPTION 'Evidence not found'; END IF;
IF public.has_role(e.user_id,'owner') THEN RAISE EXCEPTION 'Owners are protected'; END IF;
IF e.status='banned' THEN RETURN true; END IF;
IF e.status IS DISTINCT FROM 'reviewed' OR jsonb_typeof(e.flags) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Reviewed flagged evidence required'; END IF;
IF jsonb_array_length(e.flags)=0 THEN RAISE EXCEPTION 'Reviewed flagged evidence required'; END IF;
IF NOT EXISTS (SELECT 1 FROM public.recording_reviews WHERE id=_review_id AND user_id=e.user_id AND game_mode=e.game_mode AND status='reviewed') THEN RAISE EXCEPTION 'Supporting review must belong to this player and mode'; END IF;
UPDATE public.sus_evidence SET source='server_verified',verified_by=auth.uid(),verified_at=now(),verification_notes=trim(_notes),supporting_review_id=_review_id WHERE id=e.id;
IF NOT public.sus_apply_ban(e.id) THEN RAISE EXCEPTION 'Ban verification failed'; END IF;
RETURN true; END; $$;
REVOKE ALL ON FUNCTION public.sus_verify_evidence(uuid,uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.sus_verify_evidence(uuid,uuid,text) TO authenticated;
COMMENT ON FUNCTION public.sus_verify_evidence(uuid,uuid,text) IS 'Trusted owner attestation with saved same-player review; client telemetry and AI inference alone never authorize punishment.';