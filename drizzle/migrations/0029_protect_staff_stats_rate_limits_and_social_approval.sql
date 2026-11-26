CREATE OR REPLACE FUNCTION public.admin_set_player_stats(_target_user_id uuid, _total_score integer, _ranked_rank text, _ranked_tier integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _valid_ranks text[] := ARRAY['rookie','iron','bronze','silver','gold','platinum','diamond','master','grandmaster','champion','pro','legend','mythic','immortal','titan','apex','transcendent'];
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
 IF NOT public.has_any_role(auth.uid(),ARRAY['moderator','admin','owner']::public.app_role[]) THEN RAISE EXCEPTION 'Only moderators and above can edit player stats'; END IF;
 IF _target_user_id = auth.uid() AND NOT public.has_any_role(auth.uid(),ARRAY['admin','owner']::public.app_role[]) THEN RAISE EXCEPTION 'Moderators cannot edit their own stats' USING ERRCODE='42501'; END IF;
 IF _total_score IS NULL OR _total_score < 0 THEN RAISE EXCEPTION 'Score must be 0 or greater'; END IF;
 IF _ranked_rank IS NOT NULL AND NOT (_ranked_rank = ANY(_valid_ranks)) THEN RAISE EXCEPTION 'Invalid rank'; END IF;
 IF _ranked_rank IS NOT NULL AND (_ranked_tier IS NULL OR _ranked_tier < 1 OR _ranked_tier > 10) THEN RAISE EXCEPTION 'Tier must be between 1 and 10'; END IF;
 UPDATE public.profiles SET total_score=_total_score,ranked_rank=_ranked_rank,ranked_tier=CASE WHEN _ranked_rank IS NULL THEN NULL ELSE _ranked_tier END WHERE user_id=_target_user_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
 RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_set_player_stats(uuid,integer,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_set_player_stats(uuid,integer,text,integer) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.check_rate_limit_and_ban(_user_id uuid, _action_type text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE request_count integer;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' AND (auth.uid() IS NULL OR _user_id IS DISTINCT FROM auth.uid()) THEN RAISE EXCEPTION 'Only your own request counter may be updated' USING ERRCODE='42501'; END IF;
 IF _user_id IS NULL THEN RAISE EXCEPTION 'Account required'; END IF;
 INSERT INTO public.rate_limit_log(user_id,action_type) VALUES(_user_id,_action_type);
 SELECT COUNT(*) INTO request_count FROM public.rate_limit_log WHERE user_id=_user_id AND created_at>now()-interval '10 seconds';
 IF request_count >= 100 THEN
 INSERT INTO public.bans(user_id,banned_by,hours,reason,expires_at) VALUES(_user_id,_user_id,999999,'Auto-banned: Rate limit exceeded (100+ requests in 10 seconds)',now()+interval '999999 hours') ON CONFLICT DO NOTHING;
 RETURN false;
 END IF;
 RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.check_rate_limit_and_ban(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.check_rate_limit_and_ban(uuid,text) TO authenticated,service_role;

ALTER POLICY "Users can create posts" ON public.social_posts TO authenticated WITH CHECK (auth.uid()=user_id AND is_approved=false AND is_pending=true AND approved_at IS NULL);
