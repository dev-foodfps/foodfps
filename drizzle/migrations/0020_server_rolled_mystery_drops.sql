CREATE OR REPLACE FUNCTION public.open_mystery_drop(_tier text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); cost int; weights int[]; roll int; rarity text; idx int; val int; typ text; reward jsonb;
BEGIN IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
CASE _tier WHEN 'basic' THEN cost:=500; weights:=ARRAY[50,80,94,99]; WHEN 'rare' THEN cost:=1500; weights:=ARRAY[30,60,84,96]; WHEN 'epic' THEN cost:=3000; weights:=ARRAY[15,40,70,90]; WHEN 'legendary' THEN cost:=5000; weights:=ARRAY[5,20,50,78]; WHEN 'chaos' THEN cost:=10000; weights:=ARRAY[0,5,25,60]; ELSE RAISE EXCEPTION 'Invalid drop'; END CASE;
UPDATE public.player_currencies SET coins=coins-cost,gems=gems-cost,gold=gold-cost,updated_at=now() WHERE user_id=uid AND coins>=cost AND gems>=cost AND gold>=cost;
IF NOT FOUND THEN RAISE EXCEPTION 'Not enough currency'; END IF;
roll:=floor(random()*100); idx:=CASE WHEN roll<weights[1] THEN 1 WHEN roll<weights[2] THEN 2 WHEN roll<weights[3] THEN 3 WHEN roll<weights[4] THEN 4 ELSE 5 END;
rarity:=(ARRAY['common','uncommon','rare','epic','legendary'])[idx]; typ:=(ARRAY['coins','gems','gold'])[floor(random()*3)::int+1];
IF typ='coins' THEN val:=(ARRAY[50,200,600,2500,12000])[idx]; ELSIF typ='gems' THEN val:=(ARRAY[25,100,350,1200,6000])[idx]; ELSE val:=(ARRAY[10,50,200,600,3000])[idx]; END IF;
PERFORM public.credit_validated_currency(uid,CASE WHEN typ='coins' THEN val ELSE 0 END,CASE WHEN typ='gems' THEN val ELSE 0 END,CASE WHEN typ='gold' THEN val ELSE 0 END);
RETURN jsonb_build_object('type',typ,'amount',val,'name',val||' '||initcap(typ),'rarity',rarity); END $$;
REVOKE ALL ON FUNCTION public.open_mystery_drop(text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.open_mystery_drop(text) TO authenticated;