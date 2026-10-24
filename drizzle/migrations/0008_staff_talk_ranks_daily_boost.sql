CREATE TABLE public.staff_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  username text NOT NULL,
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.staff_messages TO authenticated;
GRANT ALL ON public.staff_messages TO service_role;
ALTER TABLE public.staff_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read staff talk" ON public.staff_messages FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['moderator','teacher','admin','owner']::public.app_role[]));
CREATE POLICY "Staff post staff talk" ON public.staff_messages FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.has_any_role(auth.uid(), ARRAY['moderator','teacher','admin','owner']::public.app_role[]));
ALTER PUBLICATION supabase_realtime ADD TABLE public.staff_messages;

-- Highest display rank per user (owner > admin > teacher > moderator > creator > beta_tester); users omitted.
CREATE OR REPLACE FUNCTION public.get_display_ranks(_user_ids uuid[])
RETURNS TABLE(user_id uuid, rank text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH r AS (
    SELECT ur.user_id, ur.role::text AS rank,
      CASE ur.role::text WHEN 'owner' THEN 6 WHEN 'admin' THEN 5 WHEN 'teacher' THEN 4 WHEN 'moderator' THEN 3 WHEN 'creator' THEN 2 ELSE 0 END AS lvl
    FROM public.user_roles ur WHERE ur.user_id = ANY(_user_ids)
    UNION ALL
    SELECT bt.user_id, 'beta_tester', 1 FROM public.beta_testers bt WHERE bt.user_id = ANY(_user_ids)
  )
  SELECT DISTINCT ON (r.user_id) r.user_id, r.rank FROM r WHERE r.lvl > 0 ORDER BY r.user_id, r.lvl DESC
$$;
GRANT EXECUTE ON FUNCTION public.get_display_ranks(uuid[]) TO authenticated, anon;

-- Daily reward boosts: 'upgrade' = 300 coins (doubles today's reward), 'skip' = 25 gems (claim next day now).
CREATE OR REPLACE FUNCTION public.buy_daily_reward_boost(_kind text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _rows int;
BEGIN
  IF _uid IS NULL THEN RETURN false; END IF;
  IF _kind = 'upgrade' THEN
    UPDATE public.player_currencies SET coins = coins - 300 WHERE user_id = _uid AND coins >= 300;
  ELSIF _kind = 'skip' THEN
    UPDATE public.player_currencies SET gems = gems - 25 WHERE user_id = _uid AND gems >= 25;
  ELSE
    RETURN false;
  END IF;
  GET DIAGNOSTICS _rows = ROW_COUNT;
  RETURN _rows > 0;
END $$;
GRANT EXECUTE ON FUNCTION public.buy_daily_reward_boost(text) TO authenticated;