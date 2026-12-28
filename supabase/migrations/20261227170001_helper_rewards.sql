
ALTER TABLE public.player_skins ADD COLUMN IF NOT EXISTS image_data text;
INSERT INTO public.player_skins (name,color,price_gems,price_coins,price_gold,is_seasonal,season,image_data)
SELECT 'Discord','#5865F2',0,0,0,false,NULL,
'data:image/svg+xml;charset=UTF-8,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"%3E%3Crect width="128" height="128" rx="28" fill="%235865F2"/%3E%3Cpath fill="white" d="M91 38a72 72 0 0 0-18-5l-2 4a66 66 0 0 0-14 0l-2-4a72 72 0 0 0-18 5C26 55 23 72 25 89a72 72 0 0 0 22 11l5-8-8-4 2-2c15 7 31 7 46 0l2 2-8 4 5 8a72 72 0 0 0 22-11c3-20-4-37-22-51ZM50 77c-4 0-7-4-7-8s3-8 7-8 7 4 7 8-3 8-7 8Zm28 0c-4 0-7-4-7-8s3-8 7-8 7 4 7 8-3 8-7 8Z"/%3E%3C/svg%3E'
WHERE NOT EXISTS (SELECT 1 FROM public.player_skins WHERE name='Discord');

CREATE TABLE IF NOT EXISTS public.helper_reward_claims (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 discord_username text NOT NULL,
 linked_at timestamptz NOT NULL DEFAULT now(),
 last_weekly_reward_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.helper_reward_claims ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS helper_reward_claims_read_own ON public.helper_reward_claims;
CREATE POLICY helper_reward_claims_read_own ON public.helper_reward_claims FOR SELECT TO authenticated USING(user_id=auth.uid());
GRANT SELECT ON public.helper_reward_claims TO authenticated;

CREATE OR REPLACE FUNCTION public.complete_discord_link(_discord_username text,_foodfps_username text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); pending_username text; discord_skin_id uuid;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
 IF COALESCE(trim(_discord_username),'')='' OR COALESCE(trim(_foodfps_username),'')='' THEN RAISE EXCEPTION 'Invalid account details'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=uid AND lower(p.username)=lower(trim(_foodfps_username))) THEN RAISE EXCEPTION 'FoodFPS username does not match your signed-in account'; END IF;
 SELECT username INTO pending_username FROM public."link-account" WHERE lower(username)=lower(trim(_discord_username)) AND status='pending' LIMIT 1 FOR UPDATE;
 IF pending_username IS NULL THEN RAISE EXCEPTION 'No pending Discord link was found'; END IF;
 IF EXISTS(SELECT 1 FROM public.helper_reward_claims WHERE user_id=uid) THEN RAISE EXCEPTION 'This FoodFPS account has already linked Discord'; END IF;
 UPDATE public."link-account" SET foodfps_username=trim(_foodfps_username),status='completed' WHERE lower(username)=lower(pending_username) AND status='pending';
 IF NOT FOUND THEN RAISE EXCEPTION 'This Discord link was already used'; END IF;
 INSERT INTO public.helper_reward_claims(user_id,discord_username) VALUES(uid,lower(trim(_discord_username)));
 INSERT INTO public.user_roles(user_id,role) VALUES(uid,'helper'::public.app_role) ON CONFLICT(user_id,role) DO NOTHING;
 INSERT INTO public.player_currencies(user_id,coins,gems,gold) VALUES(uid,15000,15000,15000)
 ON CONFLICT(user_id) DO UPDATE SET coins=public.player_currencies.coins+15000,gems=public.player_currencies.gems+15000,gold=public.player_currencies.gold+15000,updated_at=now();
 SELECT id INTO discord_skin_id FROM public.player_skins WHERE name='Discord' LIMIT 1;
 IF discord_skin_id IS NULL THEN RAISE EXCEPTION 'Helper skin is not configured'; END IF;
 INSERT INTO public.player_owned_skins(user_id,skin_id) VALUES(uid,discord_skin_id) ON CONFLICT(user_id,skin_id) DO NOTHING;
 RETURN jsonb_build_object('success',true,'role','helper','coins',15000,'gems',15000,'gold',15000,'skin','Discord');
END $$;
REVOKE ALL ON FUNCTION public.complete_discord_link(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.complete_discord_link(text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_helper_weekly_reward()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); claim public.helper_reward_claims%ROWTYPE; discord_skin_id uuid;
BEGIN
 IF uid IS NULL OR NOT public.has_role(uid,'helper'::public.app_role) THEN RAISE EXCEPTION 'Helper role required'; END IF;
 SELECT * INTO claim FROM public.helper_reward_claims WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Helper reward record not found'; END IF;
 IF claim.last_weekly_reward_at>now()-interval '7 days' THEN RETURN jsonb_build_object('claimed',false,'next_claim_at',claim.last_weekly_reward_at+interval '7 days'); END IF;
 UPDATE public.helper_reward_claims SET last_weekly_reward_at=now() WHERE user_id=uid;
 INSERT INTO public.player_currencies(user_id,coins,gems,gold) VALUES(uid,15000,15000,15000)
 ON CONFLICT(user_id) DO UPDATE SET coins=public.player_currencies.coins+15000,gems=public.player_currencies.gems+15000,gold=public.player_currencies.gold+15000,updated_at=now();
 SELECT id INTO discord_skin_id FROM public.player_skins s
   WHERE s.name <> 'Default' AND NOT EXISTS (SELECT 1 FROM public.player_owned_skins o WHERE o.user_id=uid AND o.skin_id=s.id)
   ORDER BY random() LIMIT 1;
 IF discord_skin_id IS NOT NULL THEN
   INSERT INTO public.player_owned_skins(user_id,skin_id) VALUES(uid,discord_skin_id) ON CONFLICT(user_id,skin_id) DO NOTHING;
 END IF;
 RETURN jsonb_build_object('claimed',true,'coins',15000,'gems',15000,'gold',15000,'skin_id',discord_skin_id);
END $$;
REVOKE ALL ON FUNCTION public.claim_helper_weekly_reward() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.claim_helper_weekly_reward() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_helper_users(_user_ids uuid[])
RETURNS TABLE(user_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT ur.user_id FROM public.user_roles ur WHERE ur.user_id=ANY(_user_ids) AND ur.role::text='helper'
$$;
GRANT EXECUTE ON FUNCTION public.get_helper_users(uuid[]) TO authenticated,anon;
