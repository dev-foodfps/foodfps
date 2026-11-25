CREATE OR REPLACE FUNCTION public.is_shooter1_banned(_user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT CASE WHEN auth.uid() IS NULL THEN false
    WHEN _user_id <> auth.uid()
      AND NOT public.has_any_role(auth.uid(), ARRAY['moderator','admin','owner']::public.app_role[])
      AND NOT EXISTS (SELECT 1 FROM public.active_players ap WHERE ap.user_id = _user_id AND ap.last_seen > now() - interval '2 minutes')
      THEN false
    ELSE EXISTS (SELECT 1 FROM public.shooter1_bans WHERE user_id = _user_id AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at > now())) END
$$;