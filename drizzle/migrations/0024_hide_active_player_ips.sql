REVOKE SELECT ON public.active_players FROM anon, authenticated;
GRANT SELECT (id, user_id, username, mode, room_code, last_seen, created_at) ON public.active_players TO authenticated;

CREATE OR REPLACE FUNCTION public.find_same_ip_players(_ip text)
RETURNS TABLE(user_id uuid, username text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT ap.user_id, ap.username::text
  FROM public.active_players ap
  WHERE auth.uid() IS NOT NULL
    AND _ip IS NOT NULL
    AND ap.ip_address::text = _ip
    AND ap.user_id <> auth.uid()
    AND EXISTS (SELECT 1 FROM public.active_players me WHERE me.user_id = auth.uid() AND me.ip_address::text = _ip)
  LIMIT 10
$$;
REVOKE ALL ON FUNCTION public.find_same_ip_players(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_same_ip_players(text) TO authenticated;