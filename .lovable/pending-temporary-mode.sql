-- Pending: user explicitly requested leaving Cloud paused. Apply through the migration tool after resuming.
CREATE TABLE public.temporary_matches (
 id uuid PRIMARY KEY, user_id uuid NOT NULL, username text NOT NULL, mode text NOT NULL,
 score integer NOT NULL, kills integer NOT NULL DEFAULT 0, deaths integer NOT NULL DEFAULT 0,
 started_at timestamptz NOT NULL, finished_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), status text NOT NULL DEFAULT 'pending',
 verified_by uuid, verification_note text, credited_at timestamptz
);
GRANT SELECT ON public.temporary_matches TO authenticated;
GRANT ALL ON public.temporary_matches TO service_role;
ALTER TABLE public.temporary_matches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players and owners read temporary matches" ON public.temporary_matches FOR SELECT TO authenticated
 USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'owner')));
CREATE INDEX temporary_matches_user_created_idx ON public.temporary_matches(user_id, created_at DESC);
CREATE INDEX temporary_matches_status_created_idx ON public.temporary_matches(status, created_at DESC);
CREATE INDEX temporary_matches_verifier_idx ON public.temporary_matches(verified_by);

CREATE FUNCTION public.verify_temporary_match(_id uuid, _approve boolean, _note text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m public.temporary_matches; current_score integer;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'owner') THEN RAISE EXCEPTION 'Owner required' USING ERRCODE='42501'; END IF;
 IF _approve IS NULL OR _note IS NULL OR length(trim(_note)) < 20 OR length(_note) > 2000 THEN RAISE EXCEPTION 'Verification reasoning required'; END IF;
 SELECT * INTO m FROM public.temporary_matches WHERE id = _id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Match not found'; END IF;
 IF m.status <> 'pending' THEN RETURN m.status; END IF;
 IF _approve THEN
   IF EXISTS (SELECT 1 FROM public.auth_outage_status WHERE auth_down OR forced_temporary) THEN RAISE EXCEPTION 'Wait until temporary mode ends'; END IF;
   IF EXISTS (SELECT 1 FROM public.bans WHERE user_id=m.user_id AND expires_at > now()) THEN RAISE EXCEPTION 'Banned accounts cannot receive score'; END IF;
   SELECT coalesce(total_score,0) INTO current_score FROM public.profiles WHERE user_id=m.user_id FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Account profile not found'; END IF;
   IF m.score < 0 OR m.score > 100000 OR current_score::bigint + m.score > 2147483647 THEN RAISE EXCEPTION 'Invalid score'; END IF;
   UPDATE public.profiles SET total_score=current_score+m.score WHERE user_id=m.user_id;
 END IF;
 UPDATE public.temporary_matches SET status=CASE WHEN _approve THEN 'credited' ELSE 'rejected' END,
   verified_by=auth.uid(), verification_note=trim(_note), credited_at=CASE WHEN _approve THEN now() ELSE NULL END WHERE id=_id;
 RETURN CASE WHEN _approve THEN 'credited' ELSE 'rejected' END;
END $$;
REVOKE ALL ON FUNCTION public.verify_temporary_match(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_temporary_match(uuid, boolean, text) TO authenticated, service_role;