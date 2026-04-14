-- First remove duplicate rows keeping only the most recent per user_id
DELETE FROM public.active_players a
USING public.active_players b
WHERE a.user_id = b.user_id
  AND a.last_seen < b.last_seen;

-- Now add unique constraint
ALTER TABLE public.active_players
  ADD CONSTRAINT active_players_user_id_key UNIQUE (user_id);