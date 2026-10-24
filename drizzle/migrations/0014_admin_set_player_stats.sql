CREATE OR REPLACE FUNCTION public.admin_set_player_stats(
  _target_user_id uuid,
  _total_score integer,
  _ranked_rank text,
  _ranked_tier integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _valid_ranks text[] := ARRAY[
    'rookie','iron','bronze','silver','gold','platinum','diamond',
    'master','grandmaster','champion','pro','legend','mythic',
    'immortal','titan','apex','transcendent'
  ];
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT public.has_any_role(auth.uid(), ARRAY['moderator','admin','owner']::app_role[]) THEN
    RAISE EXCEPTION 'Only moderators and above can edit player stats';
  END IF;

  IF _total_score IS NULL OR _total_score < 0 THEN
    RAISE EXCEPTION 'Score must be 0 or greater';
  END IF;

  IF _ranked_rank IS NOT NULL AND NOT (_ranked_rank = ANY(_valid_ranks)) THEN
    RAISE EXCEPTION 'Invalid rank';
  END IF;

  IF _ranked_rank IS NOT NULL AND (_ranked_tier IS NULL OR _ranked_tier < 1 OR _ranked_tier > 10) THEN
    RAISE EXCEPTION 'Tier must be between 1 and 10';
  END IF;

  UPDATE public.profiles
  SET total_score = _total_score,
      ranked_rank = _ranked_rank,
      ranked_tier = CASE WHEN _ranked_rank IS NULL THEN NULL ELSE _ranked_tier END
  WHERE user_id = _target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Player not found';
  END IF;

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_set_player_stats(uuid, integer, text, integer) TO authenticated;