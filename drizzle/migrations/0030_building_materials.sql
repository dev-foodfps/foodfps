CREATE TABLE public.building_materials (
  user_id uuid PRIMARY KEY,
  wood integer NOT NULL DEFAULT 0 CHECK (wood >= 0),
  stone integer NOT NULL DEFAULT 0 CHECK (stone >= 0),
  metal integer NOT NULL DEFAULT 0 CHECK (metal >= 0),
  window_start timestamptz NOT NULL DEFAULT now(),
  window_kills integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.building_materials TO authenticated;
GRANT ALL ON public.building_materials TO service_role;
ALTER TABLE public.building_materials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players view own building materials" ON public.building_materials
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

-- Award materials for kills: ~10 per kill, wood 50% / stone 35% / metal 15% per unit.
-- Max 5 kills per call and 60 kills per minute so clients cannot farm.
CREATE OR REPLACE FUNCTION public.award_kill_materials(_kills integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  row_ public.building_materials;
  n integer;
  allowed integer;
  w integer := 0; s integer := 0; m integer := 0;
  r double precision;
  i integer;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  n := LEAST(GREATEST(COALESCE(_kills, 0), 0), 5);
  INSERT INTO public.building_materials(user_id) VALUES (uid) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO row_ FROM public.building_materials WHERE user_id = uid FOR UPDATE;
  IF row_.window_start < now() - interval '60 seconds' THEN
    row_.window_start := now(); row_.window_kills := 0;
  END IF;
  allowed := LEAST(n, GREATEST(0, 60 - row_.window_kills));
  FOR i IN 1..(allowed * 10) LOOP
    r := random();
    IF r < 0.5 THEN w := w + 1; ELSIF r < 0.85 THEN s := s + 1; ELSE m := m + 1; END IF;
  END LOOP;
  UPDATE public.building_materials SET
    wood = wood + w, stone = stone + s, metal = metal + m,
    window_start = row_.window_start, window_kills = row_.window_kills + allowed,
    updated_at = now()
  WHERE user_id = uid
  RETURNING * INTO row_;
  RETURN jsonb_build_object('wood', row_.wood, 'stone', row_.stone, 'metal', row_.metal, 'awarded', allowed);
END $$;

-- Spend 3 of one material for a wall. Returns ok=false when not enough.
CREATE OR REPLACE FUNCTION public.spend_wall_material(_kind text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  row_ public.building_materials;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  IF _kind NOT IN ('wood','stone','metal') THEN RAISE EXCEPTION 'bad material'; END IF;
  UPDATE public.building_materials SET
    wood = wood - CASE WHEN _kind = 'wood' THEN 3 ELSE 0 END,
    stone = stone - CASE WHEN _kind = 'stone' THEN 3 ELSE 0 END,
    metal = metal - CASE WHEN _kind = 'metal' THEN 3 ELSE 0 END,
    updated_at = now()
  WHERE user_id = uid
    AND CASE _kind WHEN 'wood' THEN wood WHEN 'stone' THEN stone ELSE metal END >= 3
  RETURNING * INTO row_;
  IF NOT FOUND THEN
    SELECT * INTO row_ FROM public.building_materials WHERE user_id = uid;
    RETURN jsonb_build_object('ok', false, 'wood', COALESCE(row_.wood,0), 'stone', COALESCE(row_.stone,0), 'metal', COALESCE(row_.metal,0));
  END IF;
  RETURN jsonb_build_object('ok', true, 'wood', row_.wood, 'stone', row_.stone, 'metal', row_.metal);
END $$;

REVOKE EXECUTE ON FUNCTION public.award_kill_materials(integer) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.spend_wall_material(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.award_kill_materials(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.spend_wall_material(text) TO authenticated;