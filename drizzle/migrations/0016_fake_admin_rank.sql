ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'fake_admin';
CREATE OR REPLACE FUNCTION public.get_display_ranks(_user_ids uuid[])
RETURNS TABLE(user_id uuid, rank text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH r AS (
    SELECT ur.user_id, ur.role::text AS rank,
      CASE ur.role::text WHEN 'owner' THEN 60 WHEN 'admin' THEN 50 WHEN 'teacher' THEN 40 WHEN 'moderator' THEN 30 WHEN 'creator' THEN 20 WHEN 'fake_admin' THEN 5 ELSE 0 END AS lvl
    FROM public.user_roles ur WHERE ur.user_id = ANY(_user_ids)
    UNION ALL
    SELECT bt.user_id, 'beta_tester', 10 FROM public.beta_testers bt WHERE bt.user_id = ANY(_user_ids)
  )
  SELECT DISTINCT ON (r.user_id) r.user_id, r.rank FROM r WHERE r.lvl > 0 ORDER BY r.user_id, r.lvl DESC
$$;
GRANT EXECUTE ON FUNCTION public.get_display_ranks(uuid[]) TO authenticated, anon;