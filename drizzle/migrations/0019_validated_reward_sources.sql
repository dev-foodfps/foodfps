CREATE OR REPLACE FUNCTION public.credit_validated_currency(_user_id uuid,_coins integer DEFAULT 0,_gems integer DEFAULT 0,_gold integer DEFAULT 0) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF _coins<0 OR _gems<0 OR _gold<0 THEN RAISE EXCEPTION 'Invalid currency'; END IF;
INSERT INTO public.player_currencies(user_id,coins,gems,gold) VALUES(_user_id,_coins,_gems,_gold) ON CONFLICT(user_id) DO UPDATE SET coins=player_currencies.coins+excluded.coins,gems=player_currencies.gems+excluded.gems,gold=player_currencies.gold+excluded.gold,updated_at=now(); RETURN true; END $$;
REVOKE ALL ON FUNCTION public.credit_validated_currency(uuid,integer,integer,integer) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.credit_validated_currency(uuid,integer,integer,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.add_player_currency(_user_id uuid,_coins integer DEFAULT 0,_gems integer DEFAULT 0,_gold integer DEFAULT 0) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF auth.uid() IS NULL OR NOT public.has_any_role(auth.uid(),ARRAY['admin','owner']::public.app_role[]) THEN RAISE EXCEPTION 'Currency requires a validated reward or purchase'; END IF;
RETURN public.credit_validated_currency(_user_id,_coins,_gems,_gold); END $$;
REVOKE ALL ON FUNCTION public.add_player_currency(uuid,integer,integer,integer) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.add_player_currency(uuid,integer,integer,integer) TO authenticated;
CREATE OR REPLACE FUNCTION public.claim_quest_reward(_player_quest_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); pq public.player_quests%ROWTYPE; q public.quests%ROWTYPE; next_id uuid;
BEGIN IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
SELECT * INTO pq FROM public.player_quests WHERE id=_player_quest_id AND user_id=uid FOR UPDATE;
IF NOT FOUND OR NOT pq.completed OR pq.claimed OR (pq.expires_at IS NOT NULL AND pq.expires_at<=now()) THEN RAISE EXCEPTION 'Quest not claimable'; END IF;
SELECT * INTO q FROM public.quests WHERE id=pq.quest_id;
UPDATE public.player_quests SET claimed=true WHERE id=pq.id;
PERFORM public.credit_validated_currency(uid,q.reward_coins,q.reward_gems,q.reward_gold);
UPDATE public.profiles SET total_score=total_score+q.reward_xp,updated_at=now() WHERE user_id=uid;
IF q.chain_id IS NOT NULL THEN SELECT id INTO next_id FROM public.quests WHERE chain_id=q.chain_id AND chain_order>q.chain_order AND active ORDER BY chain_order LIMIT 1;
IF next_id IS NOT NULL THEN INSERT INTO public.player_quests(user_id,quest_id) VALUES(uid,next_id) ON CONFLICT DO NOTHING; END IF; END IF;
RETURN jsonb_build_object('reward_xp',q.reward_xp,'reward_coins',q.reward_coins,'reward_gems',q.reward_gems,'reward_gold',q.reward_gold,'next_quest_id',next_id); END $$;
ALTER TABLE public.food_pass_progress ADD COLUMN daily_reward_day integer NOT NULL DEFAULT 0;
ALTER TABLE public.food_pass_progress ADD COLUMN daily_reward_date date;
ALTER TABLE public.food_pass_progress ADD COLUMN daily_reward_upgraded boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.daily_reward_status() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.food_pass_progress%ROWTYPE; today date:=(now() AT TIME ZONE 'UTC')::date;
BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
INSERT INTO public.food_pass_progress(user_id) VALUES(auth.uid()) ON CONFLICT(user_id) DO NOTHING;
SELECT * INTO p FROM public.food_pass_progress WHERE user_id=auth.uid();
RETURN jsonb_build_object('day',CASE WHEN p.daily_reward_date<today-1 THEN 0 ELSE p.daily_reward_day END,'can_claim',p.daily_reward_date IS NULL OR p.daily_reward_date<today,'upgraded',p.daily_reward_upgraded); END $$;
CREATE OR REPLACE FUNCTION public.claim_daily_reward(_skip boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); p public.food_pass_progress%ROWTYPE; d int; v int; typ text; today date:=(now() AT TIME ZONE 'UTC')::date;
BEGIN IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
INSERT INTO public.food_pass_progress(user_id) VALUES(uid) ON CONFLICT(user_id) DO NOTHING;
SELECT * INTO p FROM public.food_pass_progress WHERE user_id=uid FOR UPDATE;
IF p.daily_reward_date=today THEN IF NOT _skip THEN RAISE EXCEPTION 'Already claimed today'; END IF;
UPDATE public.player_currencies SET gems=gems-25 WHERE user_id=uid AND gems>=25; IF NOT FOUND THEN RAISE EXCEPTION 'You need 25 Gems to skip'; END IF;
ELSIF _skip THEN RAISE EXCEPTION 'Claim the available reward first'; END IF;
d:=CASE WHEN p.daily_reward_date<today-1 THEN 0 ELSE p.daily_reward_day END;
SELECT t,a INTO typ,v FROM (VALUES(0,'coins',100),(1,'gems',10),(2,'godmode',5),(3,'coins',250),(4,'all_guns',5),(5,'gems',25),(6,'gold',5)) x(day,t,a) WHERE day=d;
IF p.daily_reward_upgraded THEN v:=v*2; END IF;
IF typ IN('coins','gems','gold') THEN PERFORM public.credit_validated_currency(uid,CASE WHEN typ='coins' THEN v ELSE 0 END,CASE WHEN typ='gems' THEN v ELSE 0 END,CASE WHEN typ='gold' THEN v ELSE 0 END); END IF;
INSERT INTO public.daily_rewards(user_id,reward_type,reward_value) VALUES(uid,typ,v::text);
UPDATE public.food_pass_progress SET daily_reward_day=(d+1)%7,daily_reward_date=today,daily_reward_upgraded=false WHERE user_id=uid;
RETURN jsonb_build_object('type',typ,'value',v,'day',(d+1)%7); END $$;
CREATE OR REPLACE FUNCTION public.buy_daily_reward_boost(_kind text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.food_pass_progress%ROWTYPE;
BEGIN IF auth.uid() IS NULL OR _kind<>'upgrade' THEN RETURN false; END IF;
INSERT INTO public.food_pass_progress(user_id) VALUES(auth.uid()) ON CONFLICT(user_id) DO NOTHING;
SELECT * INTO p FROM public.food_pass_progress WHERE user_id=auth.uid() FOR UPDATE;
IF p.daily_reward_upgraded OR p.daily_reward_date=(now() AT TIME ZONE 'UTC')::date THEN RETURN false; END IF;
UPDATE public.player_currencies SET coins=coins-300 WHERE user_id=auth.uid() AND coins>=300; IF NOT FOUND THEN RETURN false; END IF;
UPDATE public.food_pass_progress SET daily_reward_upgraded=true WHERE user_id=auth.uid(); RETURN true; END $$;
REVOKE INSERT,UPDATE,DELETE ON public.daily_rewards,public.login_streaks,public.redeemed_codes FROM authenticated,anon;
REVOKE ALL ON FUNCTION public.daily_reward_status(),public.claim_daily_reward(boolean),public.buy_daily_reward_boost(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.daily_reward_status(),public.claim_daily_reward(boolean),public.buy_daily_reward_boost(text) TO authenticated;
CREATE OR REPLACE FUNCTION public.claim_ranked_reward(_rank text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE actual text; want int; have int; r record;
BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
SELECT lower(ranked_rank) INTO actual FROM public.profiles WHERE user_id=auth.uid() FOR UPDATE;
SELECT * INTO r FROM (VALUES('Rookie',0,50,5,0),('Iron',1,100,10,2),('Bronze',2,150,15,5),('Silver',3,200,20,8),('Gold',4,300,30,12),('Platinum',5,400,40,15),('Diamond',6,500,50,20),('Master',7,600,60,25),('Grandmaster',8,700,70,30),('Pro',9,800,75,35),('Legend',10,900,80,40),('Mythic',11,1000,90,45),('Immortal',12,1100,95,50),('Titan',13,1200,100,55),('Apex',14,1300,110,60),('Transcendent',15,1500,120,70)) x(rank,idx,c,g,z) WHERE lower(rank)=lower(_rank);
IF NOT FOUND THEN RAISE EXCEPTION 'Invalid rank'; END IF;
have:=array_position(ARRAY['rookie','iron','bronze','silver','gold','platinum','diamond','master','grandmaster','pro','legend','mythic','immortal','titan','apex','transcendent'],actual)-1;
IF have IS NULL OR have<r.idx THEN RAISE EXCEPTION 'Rank not reached'; END IF;
INSERT INTO public.ranked_reward_claims(user_id,rank) VALUES(auth.uid(),r.rank);
PERFORM public.credit_validated_currency(auth.uid(),r.c,r.g,r.z); RETURN true; END $$;
REVOKE ALL ON FUNCTION public.claim_ranked_reward(text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.claim_ranked_reward(text) TO authenticated;
CREATE OR REPLACE FUNCTION public.track_login_reward() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); p public.login_streaks%ROWTYPE; today date:=(now() AT TIME ZONE 'UTC')::date; n int; c int:=0; g int:=0; z int:=0; first_login boolean;
BEGIN IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
PERFORM 1 FROM public.profiles WHERE user_id=uid FOR UPDATE;
SELECT * INTO p FROM public.login_streaks WHERE user_id=uid FOR UPDATE;
first_login:=NOT FOUND;
IF p.last_login_date=today THEN RETURN to_jsonb(p)||jsonb_build_object('new_login',false,'coins',0,'gems',0,'gold',0); END IF;
n:=CASE WHEN p.last_login_date=today-1 THEN p.current_streak+1 ELSE 1 END;
IF n%7=0 THEN z:=5; ELSIF n%3=0 THEN g:=15; ELSIF n>1 THEN c:=50*n; END IF;
INSERT INTO public.login_streaks(user_id,current_streak,longest_streak,last_login_date,total_logins) VALUES(uid,n,greatest(n,coalesce(p.longest_streak,0)),today,coalesce(p.total_logins,0)+1) ON CONFLICT(user_id) DO UPDATE SET current_streak=excluded.current_streak,longest_streak=excluded.longest_streak,last_login_date=today,total_logins=excluded.total_logins,updated_at=now() RETURNING * INTO p;
PERFORM public.credit_validated_currency(uid,c,g,z);
RETURN to_jsonb(p)||jsonb_build_object('new_login',true,'first_login',first_login,'coins',c,'gems',g,'gold',z); END $$;
REVOKE ALL ON FUNCTION public.track_login_reward() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.track_login_reward() TO authenticated;
CREATE OR REPLACE FUNCTION public.redeem_reward_code(_code text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); r public.redeem_codes%ROWTYPE;
BEGIN IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
SELECT * INTO r FROM public.redeem_codes WHERE code=upper(trim(_code)) AND is_active FOR UPDATE;
IF NOT FOUND OR (r.expires_at IS NOT NULL AND r.expires_at<=now()) OR (r.max_uses IS NOT NULL AND r.current_uses>=r.max_uses) THEN RAISE EXCEPTION 'Invalid or expired code'; END IF;
INSERT INTO public.redeemed_codes(user_id,code_id) VALUES(uid,r.id);
IF r.reward_type='skin' AND r.skin_id IS NOT NULL THEN INSERT INTO public.player_custom_skins(user_id,skin_id) VALUES(uid,r.skin_id);
ELSIF r.reward_type IN('coins','gems','gold','all_currency') THEN PERFORM public.credit_validated_currency(uid,CASE WHEN r.reward_type IN('coins','all_currency') THEN r.reward_value ELSE 0 END,CASE WHEN r.reward_type IN('gems','all_currency') THEN r.reward_value ELSE 0 END,CASE WHEN r.reward_type IN('gold','all_currency') THEN r.reward_value ELSE 0 END);
ELSE RAISE EXCEPTION 'Invalid reward'; END IF;
UPDATE public.redeem_codes SET current_uses=current_uses+1 WHERE id=r.id;
RETURN jsonb_build_object('reward_type',r.reward_type,'reward_value',r.reward_value); END $$;
REVOKE ALL ON FUNCTION public.redeem_reward_code(text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.redeem_reward_code(text) TO authenticated;