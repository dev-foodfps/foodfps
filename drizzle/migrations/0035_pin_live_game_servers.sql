CREATE TABLE public.live_game_routes (
 room_key text PRIMARY KEY CHECK (length(room_key) BETWEEN 3 AND 200),
 server_id text NOT NULL CHECK (server_id IN ('main','us1','us2')),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.live_game_routes TO authenticated;
GRANT ALL ON public.live_game_routes TO service_role;
ALTER TABLE public.live_game_routes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed in players read match routes" ON public.live_game_routes FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE OR REPLACE FUNCTION public.resolve_live_game_server(_room_key text, _preferred_server text DEFAULT 'main') RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE selected text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to join a match' USING ERRCODE='42501'; END IF;
 IF EXISTS (SELECT 1 FROM public.bans WHERE user_id=auth.uid() AND expires_at>now()) THEN RAISE EXCEPTION 'Account is banned' USING ERRCODE='42501'; END IF;
 IF _room_key IS NULL OR length(_room_key)>200 OR _room_key !~ '^(party|coop|arena|shooter1):[A-Za-z0-9_-]+$' THEN RAISE EXCEPTION 'Invalid match identifier'; END IF;
 IF _preferred_server IS NULL OR _preferred_server NOT IN ('main','us1','us2') THEN RAISE EXCEPTION 'Invalid game server'; END IF;
 INSERT INTO public.live_game_routes(room_key,server_id) VALUES (_room_key,_preferred_server) ON CONFLICT (room_key) DO NOTHING;
 SELECT server_id INTO selected FROM public.live_game_routes WHERE room_key=_room_key;
 RETURN selected;
END $$;
REVOKE ALL ON FUNCTION public.resolve_live_game_server(text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.resolve_live_game_server(text,text) TO authenticated,service_role;
COMMENT ON TABLE public.live_game_routes IS 'Transport routing only. No account data or game results; pinned routes must not be changed during active matches.';