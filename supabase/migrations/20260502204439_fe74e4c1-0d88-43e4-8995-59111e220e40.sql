-- Tournaments
CREATE TABLE IF NOT EXISTS public.tournaments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'Weekly Tournament',
  status text NOT NULL DEFAULT 'open', -- open | running | finished
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  max_players integer NOT NULL DEFAULT 50,
  winner_user_id uuid,
  winner_username text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tournaments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view tournaments" ON public.tournaments FOR SELECT USING (true);
CREATE POLICY "Owners can manage tournaments" ON public.tournaments FOR ALL
  USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]));

CREATE TABLE IF NOT EXISTS public.tournament_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  username text NOT NULL,
  is_bot boolean NOT NULL DEFAULT false,
  kills integer NOT NULL DEFAULT 0,
  placement integer,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tournament_id, user_id)
);
ALTER TABLE public.tournament_participants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view participants" ON public.tournament_participants FOR SELECT USING (true);
CREATE POLICY "Users can join tournaments" ON public.tournament_participants FOR INSERT
  WITH CHECK (auth.uid() = user_id OR public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]));
CREATE POLICY "Users can update own participation" ON public.tournament_participants FOR UPDATE
  USING (auth.uid() = user_id OR public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]));
CREATE POLICY "Owners can delete participants" ON public.tournament_participants FOR DELETE
  USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]));

CREATE TABLE IF NOT EXISTS public.tournament_wishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid REFERENCES public.tournaments(id) ON DELETE SET NULL,
  user_id uuid NOT NULL,
  username text NOT NULL,
  wish text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tournament_wishes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners can view all wishes" ON public.tournament_wishes FOR SELECT
  USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]));
CREATE POLICY "Users can view own wishes" ON public.tournament_wishes FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY "Winner can submit wish" ON public.tournament_wishes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Bot accounts registry
CREATE TABLE IF NOT EXISTS public.bot_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  username text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  last_action_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.bot_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view bots" ON public.bot_accounts FOR SELECT USING (true);
CREATE POLICY "Owners can manage bots" ON public.bot_accounts FOR ALL
  USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]));

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.tournaments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.tournament_participants;