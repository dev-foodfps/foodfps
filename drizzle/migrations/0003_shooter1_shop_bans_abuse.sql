CREATE TABLE public.shooter1_owned_guns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  gun_id text NOT NULL,
  purchased_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, gun_id)
);
GRANT SELECT ON public.shooter1_owned_guns TO authenticated;
GRANT ALL ON public.shooter1_owned_guns TO service_role;
ALTER TABLE public.shooter1_owned_guns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own shooter1 guns readable" ON public.shooter1_owned_guns FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['admin','owner']::app_role[]));

CREATE TABLE public.shooter1_bans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  username text NOT NULL,
  reason text NOT NULL,
  expires_at timestamptz,
  banned_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  lifted_at timestamptz
);
GRANT SELECT, INSERT, UPDATE ON public.shooter1_bans TO authenticated;
GRANT ALL ON public.shooter1_bans TO service_role;
ALTER TABLE public.shooter1_bans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Shooter1 bans readable by self or staff" ON public.shooter1_bans FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['admin','owner']::app_role[]));
CREATE POLICY "Staff create shooter1 bans" ON public.shooter1_bans FOR INSERT TO authenticated
  WITH CHECK (banned_by = auth.uid() AND public.has_any_role(auth.uid(), ARRAY['admin','owner']::app_role[]));
CREATE POLICY "Staff update shooter1 bans" ON public.shooter1_bans FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','owner']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','owner']::app_role[]));

CREATE TABLE public.shooter1_abuse_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'admin_abuse',
  started_by uuid NOT NULL,
  started_by_name text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);
GRANT SELECT, INSERT, UPDATE ON public.shooter1_abuse_events TO authenticated;
GRANT ALL ON public.shooter1_abuse_events TO service_role;
ALTER TABLE public.shooter1_abuse_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in read shooter1 abuse" ON public.shooter1_abuse_events FOR SELECT TO authenticated USING (true);
CREATE POLICY "Owners start shooter1 abuse" ON public.shooter1_abuse_events FOR INSERT TO authenticated
  WITH CHECK (started_by = auth.uid() AND public.is_owner(auth.uid()));
CREATE POLICY "Owners end shooter1 abuse" ON public.shooter1_abuse_events FOR UPDATE TO authenticated
  USING (public.is_owner(auth.uid())) WITH CHECK (public.is_owner(auth.uid()));
ALTER PUBLICATION supabase_realtime ADD TABLE public.shooter1_abuse_events;

CREATE OR REPLACE FUNCTION public.is_shooter1_banned(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.shooter1_bans WHERE user_id = _user_id AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at > now()))
$$;

CREATE OR REPLACE FUNCTION public.buy_shooter1_gun(_gun_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _rarity text;
  _currency text;
  _price integer;
  _row public.player_currencies%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'not_signed_in'); END IF;
  SELECT r INTO _rarity FROM (VALUES
('pistol_basic','common'),('smg_starter','common'),('rifle_basic','common'),('shotgun_basic','common'),('revolver_basic','common'),('carbine_basic','common'),('mp5_basic','common'),('pistol_tactical','uncommon'),('smg_rapid','uncommon'),('rifle_marksman','uncommon'),('lmg_support','uncommon'),('shotgun_pump','uncommon'),('smg_compact','uncommon'),('uzi','uncommon'),('pistol_deagle','rare'),('smg_vector','rare'),('rifle_assault','rare'),('shotgun_auto','rare'),('sniper_hunting','rare'),('lmg_heavy','rare'),('aug_tactical','rare'),('famas','rare'),('pistol_revolver','epic'),('smg_elite','epic'),('rifle_scar','epic'),('sniper_bolt','epic'),('shotgun_double','epic'),('rifle_burst','epic'),('groza','epic'),('p90','epic'),('pistol_plasma','legendary'),('smg_thunder','legendary'),('rifle_laser','legendary'),('minigun','legendary'),('sniper_antimaterial','legendary'),('shotgun_dragon','legendary'),('lmg_destroyer','legendary'),('rifle_rail','legendary'),('kriss_vector_gold','legendary'),('smg_phantom','mythic'),('rifle_void','mythic'),('shotgun_inferno','mythic'),('cannon_dark','mythic'),('sniper_eclipse','exotic'),('lmg_tempest','exotic'),('blade_energy','exotic'),('rifle_divine','godly'),('pistol_celestial','godly'),('hammer_zeus','godly')
  ) AS t(id, r) WHERE id = _gun_id;
  IF _rarity IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'not_for_sale'); END IF;
  SELECT c, p INTO _currency, _price FROM (VALUES
    ('common','coins',150),('uncommon','coins',400),('rare','gems',60),('epic','gems',150),
    ('legendary','gold',25),('mythic','gold',60),('exotic','gold',120),('godly','gold',250)
  ) AS t(rr, c, p) WHERE rr = _rarity;
  IF EXISTS (SELECT 1 FROM public.shooter1_owned_guns WHERE user_id = _uid AND gun_id = _gun_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_owned');
  END IF;
  SELECT * INTO _row FROM public.player_currencies WHERE user_id = _uid FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'not_enough'); END IF;
  IF (_currency = 'coins' AND _row.coins < _price) OR (_currency = 'gems' AND _row.gems < _price) OR (_currency = 'gold' AND _row.gold < _price) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_enough');
  END IF;
  UPDATE public.player_currencies SET
    coins = coins - CASE WHEN _currency = 'coins' THEN _price ELSE 0 END,
    gems = gems - CASE WHEN _currency = 'gems' THEN _price ELSE 0 END,
    gold = gold - CASE WHEN _currency = 'gold' THEN _price ELSE 0 END,
    updated_at = now()
  WHERE user_id = _uid;
  INSERT INTO public.shooter1_owned_guns (user_id, gun_id) VALUES (_uid, _gun_id);
  RETURN jsonb_build_object('ok', true, 'currency', _currency, 'price', _price);
END $$;
REVOKE EXECUTE ON FUNCTION public.buy_shooter1_gun(text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.buy_shooter1_gun(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_shooter1_banned(uuid) TO authenticated;