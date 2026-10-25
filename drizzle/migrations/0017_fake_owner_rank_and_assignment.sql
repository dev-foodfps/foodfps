ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'fake_owner';
CREATE OR REPLACE FUNCTION public.get_display_ranks(_user_ids uuid[])
RETURNS TABLE(user_id uuid, rank text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 WITH r AS (
 SELECT ur.user_id, ur.role::text AS rank,
 CASE ur.role::text WHEN 'owner' THEN 60 WHEN 'admin' THEN 50 WHEN 'teacher' THEN 40 WHEN 'moderator' THEN 30 WHEN 'creator' THEN 20 WHEN 'fake_owner' THEN 6 WHEN 'fake_admin' THEN 5 ELSE 0 END AS lvl
 FROM public.user_roles ur WHERE ur.user_id = ANY(_user_ids)
 UNION ALL SELECT bt.user_id, 'beta_tester', 10 FROM public.beta_testers bt WHERE bt.user_id = ANY(_user_ids))
 SELECT DISTINCT ON (r.user_id) r.user_id, r.rank FROM r WHERE r.lvl > 0 ORDER BY r.user_id, r.lvl DESC
$$;
GRANT EXECUTE ON FUNCTION public.get_display_ranks(uuid[]) TO authenticated, anon;
CREATE OR REPLACE FUNCTION public.assign_fake_rank(_target_user_id uuid, _rank text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'owner') THEN
 RAISE EXCEPTION 'Owner rank required' USING ERRCODE = '42501'; END IF;
 IF _rank NOT IN ('fake_admin','fake_owner','none') OR _rank IS NULL THEN RAISE EXCEPTION 'Invalid fake rank'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = _target_user_id) THEN RAISE EXCEPTION 'Player not found'; END IF;
 DELETE FROM public.user_roles WHERE user_id = _target_user_id AND role::text IN ('fake_admin','fake_owner');
 IF _rank <> 'none' THEN INSERT INTO public.user_roles(user_id, role) VALUES (_target_user_id, _rank::public.app_role) ON CONFLICT (user_id,role) DO NOTHING; END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.assign_fake_rank(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_fake_rank(uuid,text) TO authenticated, service_role;