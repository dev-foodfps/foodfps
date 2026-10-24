CREATE OR REPLACE FUNCTION public.shooter1_can_use_gun(_user_id uuid, _gun_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _gun_id IN ('default_rifle','default_pistol','default_ak47')
    OR EXISTS (SELECT 1 FROM public.shooter1_owned_guns WHERE user_id = _user_id AND gun_id = _gun_id)
    OR public.has_role(_user_id, 'admin') OR public.has_role(_user_id, 'owner')
$$;
REVOKE ALL ON FUNCTION public.shooter1_can_use_gun(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.shooter1_can_use_gun(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_shooter1_banned(uuid) TO authenticated;