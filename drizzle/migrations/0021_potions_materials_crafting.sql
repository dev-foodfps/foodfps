CREATE TABLE public.potion_inventory (user_id uuid PRIMARY KEY, materials jsonb NOT NULL DEFAULT '{"herb":0,"crystal":0,"ember":0}'::jsonb, potions jsonb NOT NULL DEFAULT '{"invisibility":0,"strength":0,"regeneration":0}'::jsonb, next_collect_at timestamptz NOT NULL DEFAULT (now()+interval '20 seconds'), next_material text NOT NULL DEFAULT 'herb');
GRANT SELECT ON public.potion_inventory TO authenticated;
GRANT ALL ON public.potion_inventory TO service_role;
ALTER TABLE public.potion_inventory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own potion inventory" ON public.potion_inventory FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE OR REPLACE FUNCTION public.can_try_potions() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT auth.uid() IS NOT NULL AND (public.has_any_role(auth.uid(), ARRAY['moderator','teacher','admin','owner']::public.app_role[]) OR EXISTS(SELECT 1 FROM public.beta_testers WHERE user_id=auth.uid())); $$;
REVOKE ALL ON FUNCTION public.can_try_potions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_try_potions() TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.potion_action(_action text, _item text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); inv public.potion_inventory%ROWTYPE; cost int; recipe jsonb; k text; qty int; wallet public.player_currencies%ROWTYPE;
BEGIN
IF NOT public.can_try_potions() THEN RAISE EXCEPTION 'Potions requires Beta Tester or higher'; END IF;
INSERT INTO public.potion_inventory(user_id) VALUES(uid) ON CONFLICT(user_id) DO NOTHING;
SELECT * INTO inv FROM public.potion_inventory WHERE user_id=uid FOR UPDATE;
IF _action='collect' THEN
IF NOT EXISTS(SELECT 1 FROM public.active_players WHERE user_id=uid AND mode NOT IN ('lobby','offline') AND last_seen>now()-interval '30 seconds') THEN RAISE EXCEPTION 'Join an online gamemode to gather materials'; END IF;
IF now()<inv.next_collect_at THEN RAISE EXCEPTION 'Material not ready'; END IF;
inv.materials:=jsonb_set(inv.materials,ARRAY[inv.next_material],to_jsonb((inv.materials->>inv.next_material)::int+1));
inv.next_collect_at:=now()+interval '20 seconds';
inv.next_material:=(ARRAY['herb','crystal','ember'])[1+floor(random()*3)::int];
ELSIF _action='buy' THEN
cost:=CASE _item WHEN 'herb' THEN 40 WHEN 'crystal' THEN 60 WHEN 'ember' THEN 80 ELSE NULL END;
IF cost IS NULL THEN RAISE EXCEPTION 'Unknown material'; END IF;
INSERT INTO public.player_currencies(user_id) VALUES(uid) ON CONFLICT(user_id) DO NOTHING;
SELECT * INTO wallet FROM public.player_currencies WHERE user_id=uid FOR UPDATE;
IF wallet.coins<cost THEN RAISE EXCEPTION 'Not enough coins'; END IF;
UPDATE public.player_currencies SET coins=coins-cost,updated_at=now() WHERE user_id=uid;
inv.materials:=jsonb_set(inv.materials,ARRAY[_item],to_jsonb((inv.materials->>_item)::int+1));
ELSIF _action='craft' THEN
recipe:=CASE _item WHEN 'invisibility' THEN '{"herb":2,"crystal":1}'::jsonb WHEN 'strength' THEN '{"ember":2,"crystal":1}'::jsonb WHEN 'regeneration' THEN '{"herb":3,"ember":1}'::jsonb ELSE NULL END;
IF recipe IS NULL THEN RAISE EXCEPTION 'Unknown potion'; END IF;
FOR k,qty IN SELECT key,value::int FROM jsonb_each_text(recipe) LOOP
IF (inv.materials->>k)::int<qty THEN RAISE EXCEPTION 'Not enough materials'; END IF;
inv.materials:=jsonb_set(inv.materials,ARRAY[k],to_jsonb((inv.materials->>k)::int-qty));
END LOOP;
inv.potions:=jsonb_set(inv.potions,ARRAY[_item],to_jsonb((inv.potions->>_item)::int+1));
ELSIF _action='consume' THEN
IF _item NOT IN ('invisibility','strength','regeneration') OR _item IS NULL THEN RAISE EXCEPTION 'Unknown potion'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.active_players WHERE user_id=uid AND mode='potions' AND last_seen>now()-interval '30 seconds') THEN RAISE EXCEPTION 'Join Potions mode to drink a potion'; END IF;
IF (inv.potions->>_item)::int<1 THEN RAISE EXCEPTION 'You do not own this potion'; END IF;
inv.potions:=jsonb_set(inv.potions,ARRAY[_item],to_jsonb((inv.potions->>_item)::int-1));
ELSIF _action<>'status' THEN RAISE EXCEPTION 'Unknown action'; END IF;
UPDATE public.potion_inventory SET materials=inv.materials,potions=inv.potions,next_collect_at=inv.next_collect_at,next_material=inv.next_material WHERE user_id=uid;
RETURN jsonb_build_object('materials',inv.materials,'potions',inv.potions,'next_collect_at',inv.next_collect_at,'next_material',inv.next_material,'server_now',now());
END; $$;
REVOKE ALL ON FUNCTION public.potion_action(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.potion_action(text,text) TO authenticated, service_role;