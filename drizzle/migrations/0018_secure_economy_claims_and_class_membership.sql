CREATE TABLE public.ranked_reward_claims (user_id uuid NOT NULL, rank text NOT NULL, claimed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,rank));
GRANT SELECT ON public.ranked_reward_claims TO authenticated; GRANT ALL ON public.ranked_reward_claims TO service_role;
ALTER TABLE public.ranked_reward_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_ranked_claims ON public.ranked_reward_claims FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE OR REPLACE FUNCTION public.food_pass_catalog() RETURNS TABLE(tier integer,score_required integer,reward_type text,reward_value integer,power_unlock text,skin_id uuid) LANGUAGE plpgsql STABLE SET search_path=public AS $$
DECLARE i int; r double precision; total double precision; base double precision; p int:=1; typ text; powers text[]:=ARRAY['super_speed','time_warp','chain_lightning','shield','double_damage','teleport','slow_motion','invisibility','magnet','freeze_aura','explosion','regeneration','vampire','gravity_well','mirror_shield','berserk','phase_shift','overcharge','venom','earthquake']; override public.food_pass_tiers%ROWTYPE;
BEGIN FOR i IN 1..600 LOOP
 tier:=i; score_required:=floor(500*power(i::double precision,1.5)+i*50); power_unlock:=NULL; skin_id:=NULL;
 IF i%10=0 AND i<=200 THEN typ:='power'; ELSIF i%25=0 THEN typ:='gold'; ELSE
 total:=0.85+0.02*floor(i/10.0); r:=sin((i+7777)*9301+49297)*49297; r:=(r-floor(r))*total;
 IF r<=0.35 THEN typ:='coins'; ELSIF r<=0.60 THEN typ:='gems'; ELSIF r<=0.80 THEN typ:='gold'; ELSE typ:='power'; END IF; END IF;
 base:=100*ln(i+1.0)+10*score_required/800.0; reward_type:=typ;
 reward_value:=CASE typ WHEN 'coins' THEN greatest(10,floor(base*1.2+0.5)::int) WHEN 'gems' THEN greatest(5,floor(base*0.6+0.5)::int) WHEN 'gold' THEN greatest(3,floor(base*0.3+0.5)::int) ELSE 1 END;
 IF typ='power' AND p<=20 THEN power_unlock:=powers[p]; p:=p+1; END IF;
 SELECT * INTO override FROM public.food_pass_tiers t WHERE t.tier=i;
 IF FOUND THEN score_required:=override.score_required; reward_type:=override.reward_type; reward_value:=override.reward_value; power_unlock:=override.power_unlock; skin_id:=override.skin_id; END IF;
 RETURN NEXT; END LOOP; END $$;
CREATE OR REPLACE FUNCTION public.claim_food_pass(_tier integer DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); score int; progress public.food_pass_progress%ROWTYPE; r record; claimed int[]; c int:=0; g int:=0; z int:=0; n int:=0;
BEGIN IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
SELECT total_score INTO score FROM public.profiles WHERE user_id=uid FOR UPDATE;
INSERT INTO public.food_pass_progress(user_id) VALUES(uid) ON CONFLICT(user_id) DO NOTHING;
SELECT * INTO progress FROM public.food_pass_progress WHERE user_id=uid FOR UPDATE; claimed:=coalesce(progress.claimed_tiers,'{}');
FOR r IN SELECT * FROM public.food_pass_catalog() f WHERE f.score_required<=score AND NOT(f.tier=ANY(claimed)) AND (_tier IS NULL OR f.tier=_tier) ORDER BY f.tier LOOP
 IF r.reward_value<0 THEN RAISE EXCEPTION 'Invalid reward'; END IF;
 IF r.reward_type='coins' THEN c:=c+r.reward_value; ELSIF r.reward_type='gems' THEN g:=g+r.reward_value; ELSIF r.reward_type='gold' THEN z:=z+r.reward_value; END IF;
 IF r.power_unlock IS NOT NULL THEN INSERT INTO public.player_inventory(user_id,item_type,item_id) VALUES(uid,'power',r.power_unlock) ON CONFLICT(user_id,item_type,item_id) DO NOTHING; END IF;
 IF r.skin_id IS NOT NULL THEN INSERT INTO public.player_owned_skins(user_id,skin_id) VALUES(uid,r.skin_id) ON CONFLICT DO NOTHING; END IF;
 claimed:=array_append(claimed,r.tier); n:=n+1; END LOOP;
INSERT INTO public.player_currencies(user_id,coins,gems,gold) VALUES(uid,c,g,z) ON CONFLICT(user_id) DO UPDATE SET coins=player_currencies.coins+excluded.coins,gems=player_currencies.gems+excluded.gems,gold=player_currencies.gold+excluded.gold,updated_at=now();
UPDATE public.food_pass_progress SET claimed_tiers=claimed,current_tier=coalesce((SELECT max(x) FROM unnest(claimed) x),0),updated_at=now() WHERE user_id=uid;
RETURN jsonb_build_object('claimed_tiers',claimed,'count',n,'coins',c,'gems',g,'gold',z); END $$;
REVOKE ALL ON FUNCTION public.claim_food_pass(integer) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.claim_food_pass(integer) TO authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.food_pass_progress FROM authenticated,anon;
REVOKE INSERT,UPDATE,DELETE ON public.player_currencies,public.player_owned_skins,public.player_custom_skins,public.player_inventory FROM authenticated,anon;
GRANT INSERT,UPDATE,DELETE ON public.player_currencies,public.player_owned_skins,public.player_custom_skins,public.player_inventory TO authenticated;
DROP POLICY IF EXISTS "Users can insert own currencies" ON public.player_currencies; DROP POLICY IF EXISTS "Users can update own currencies" ON public.player_currencies;
CREATE POLICY staff_manage_currency ON public.player_currencies FOR ALL TO authenticated USING(public.has_any_role(auth.uid(),ARRAY['admin','owner']::public.app_role[])) WITH CHECK(public.has_any_role(auth.uid(),ARRAY['admin','owner']::public.app_role[]));
DROP POLICY IF EXISTS "Users can purchase skins" ON public.player_owned_skins;
DROP POLICY IF EXISTS "Users can purchase custom skins" ON public.player_custom_skins;
DROP POLICY IF EXISTS "Users can insert own inventory" ON public.player_inventory; DROP POLICY IF EXISTS "Users can update own inventory" ON public.player_inventory; DROP POLICY IF EXISTS "Users can delete own inventory" ON public.player_inventory;
CREATE POLICY staff_manage_inventory ON public.player_inventory FOR ALL TO authenticated USING(public.has_any_role(auth.uid(),ARRAY['admin','owner']::public.app_role[])) WITH CHECK(public.has_any_role(auth.uid(),ARRAY['admin','owner']::public.app_role[]));
DROP POLICY IF EXISTS "System inserts player pets" ON public.player_pets;
CREATE OR REPLACE FUNCTION public.purchase_economy_item(_kind text,_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); c int:=0; g int:=0; z int:=0; item public.shop_items%ROWTYPE; s record; wallet public.player_currencies%ROWTYPE;
BEGIN IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
IF _kind='item' THEN SELECT * INTO item FROM public.shop_items WHERE id=_id AND is_active; IF NOT FOUND THEN RAISE EXCEPTION 'Item unavailable'; END IF;
c:=item.price_coins;g:=item.price_gems;z:=item.price_gold;
IF item.item_type<>'health_pack' AND EXISTS(SELECT 1 FROM public.player_inventory WHERE user_id=uid AND item_type=item.item_type AND item_id=item.item_id AND quantity>0) THEN RAISE EXCEPTION 'Already owned'; END IF;
ELSIF _kind='skin' THEN SELECT * INTO s FROM public.player_skins WHERE id=_id; IF NOT FOUND THEN RAISE EXCEPTION 'Skin unavailable'; END IF;
IF EXISTS(SELECT 1 FROM public.player_owned_skins WHERE user_id=uid AND skin_id=_id) THEN RAISE EXCEPTION 'Already owned'; END IF;
ELSIF _kind='custom_skin' THEN SELECT * INTO s FROM public.custom_skins WHERE id=_id AND is_active; IF NOT FOUND THEN RAISE EXCEPTION 'Skin unavailable'; END IF;
IF EXISTS(SELECT 1 FROM public.player_custom_skins WHERE user_id=uid AND skin_id=_id) THEN RAISE EXCEPTION 'Already owned'; END IF;
ELSE RAISE EXCEPTION 'Invalid purchase'; END IF;
IF _kind<>'item' THEN IF s.price_gems>0 THEN g:=s.price_gems; ELSIF s.price_coins>0 THEN c:=s.price_coins; ELSE z:=s.price_gold; END IF; END IF;
IF c<0 OR g<0 OR z<0 THEN RAISE EXCEPTION 'Invalid price'; END IF;
INSERT INTO public.player_currencies(user_id) VALUES(uid) ON CONFLICT(user_id) DO NOTHING;
SELECT * INTO wallet FROM public.player_currencies WHERE user_id=uid FOR UPDATE;
IF wallet.coins<c OR wallet.gems<g OR wallet.gold<z THEN RAISE EXCEPTION 'Not enough currency'; END IF;
UPDATE public.player_currencies SET coins=coins-c,gems=gems-g,gold=gold-z,updated_at=now() WHERE user_id=uid;
IF _kind='item' THEN INSERT INTO public.player_inventory(user_id,item_type,item_id,quantity) VALUES(uid,item.item_type,item.item_id,1) ON CONFLICT(user_id,item_type,item_id) DO UPDATE SET quantity=player_inventory.quantity+1;
ELSIF _kind='skin' THEN INSERT INTO public.player_owned_skins(user_id,skin_id) VALUES(uid,_id);
ELSE INSERT INTO public.player_custom_skins(user_id,skin_id) VALUES(uid,_id); END IF;
RETURN (SELECT jsonb_build_object('coins',coins,'gems',gems,'gold',gold) FROM public.player_currencies WHERE user_id=uid); END $$;
REVOKE ALL ON FUNCTION public.purchase_economy_item(text,uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.purchase_economy_item(text,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.consume_health_pack(_item_id text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF auth.uid() IS NULL THEN RETURN false; END IF;
UPDATE public.player_inventory SET quantity=quantity-1 WHERE user_id=auth.uid() AND item_type='health_pack' AND item_id=_item_id AND quantity>0; RETURN FOUND; END $$;
REVOKE ALL ON FUNCTION public.consume_health_pack(text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.consume_health_pack(text) TO authenticated;
DROP POLICY IF EXISTS "Anyone can view active class codes" ON public.class_codes;
DROP POLICY IF EXISTS "Users can insert their own membership" ON public.class_members; DROP POLICY IF EXISTS "Users can update own membership" ON public.class_members;
CREATE OR REPLACE FUNCTION public.join_class(_code text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cl public.class_codes%ROWTYPE; uid uuid:=auth.uid(); name text;
BEGIN IF uid IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
SELECT * INTO cl FROM public.class_codes WHERE code=upper(trim(_code)) AND is_active AND (expires_at IS NULL OR expires_at>now()) FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Invalid or expired class code'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.class_members WHERE class_code_id=cl.id AND user_id=uid) AND (SELECT count(*) FROM public.class_members WHERE class_code_id=cl.id)>=cl.max_students THEN RAISE EXCEPTION 'Class is full'; END IF;
SELECT username INTO name FROM public.profiles WHERE user_id=uid;
INSERT INTO public.class_members(class_code_id,user_id,username,session_ends_at) VALUES(cl.id,uid,name,cl.expires_at) ON CONFLICT(user_id,class_code_id) DO UPDATE SET session_ends_at=excluded.session_ends_at;
RETURN jsonb_build_object('name',cl.name); END $$;
REVOKE ALL ON FUNCTION public.join_class(text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.join_class(text) TO authenticated;
ALTER TABLE public.tournament_participants ADD COLUMN verified_kills integer NOT NULL DEFAULT 0;
COMMENT ON COLUMN public.tournament_participants.kills IS 'DEPRECATED: untrusted legacy score; winner selection uses server-only verified_kills';
DROP POLICY IF EXISTS "Users can update own participation" ON public.tournament_participants;
DROP POLICY IF EXISTS "Users can join tournaments" ON public.tournament_participants;
CREATE POLICY safe_tournament_join ON public.tournament_participants FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid() AND kills=0 AND verified_kills=0 AND placement IS NULL AND is_bot=false AND username=(SELECT p.username FROM public.profiles p WHERE p.user_id=auth.uid()) AND EXISTS(SELECT 1 FROM public.tournaments t WHERE t.id=tournament_id AND t.status='open' AND t.ends_at>now()));
REVOKE UPDATE ON public.tournament_participants FROM authenticated,anon;
GRANT ALL ON public.tournament_participants TO service_role;