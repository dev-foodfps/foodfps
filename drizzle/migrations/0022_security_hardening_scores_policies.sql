ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_score_update_at timestamptz;

CREATE OR REPLACE FUNCTION public.guard_profile_score()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF current_user NOT IN ('authenticated','anon') THEN RETURN NEW; END IF;
  IF NEW.total_score IS NOT DISTINCT FROM OLD.total_score THEN RETURN NEW; END IF;
  IF public.has_any_role(auth.uid(), ARRAY['moderator','admin','owner']::public.app_role[]) THEN RETURN NEW; END IF;
  IF NEW.total_score < OLD.total_score THEN
    NEW.total_score := OLD.total_score; RETURN NEW;
  END IF;
  IF OLD.last_score_update_at IS NOT NULL AND OLD.last_score_update_at > now() - interval '10 seconds' THEN
    NEW.total_score := OLD.total_score; RETURN NEW;
  END IF;
  NEW.total_score := OLD.total_score + LEAST(NEW.total_score - OLD.total_score, 1000000);
  NEW.last_score_update_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_profile_score ON public.profiles;
CREATE TRIGGER guard_profile_score BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_profile_score();

CREATE OR REPLACE FUNCTION public.guard_unlocked_weapons()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE score int; allowed text[];
BEGIN
  IF current_user NOT IN ('authenticated','anon') THEN RETURN NEW; END IF;
  IF public.has_any_role(auth.uid(), ARRAY['admin','owner']::public.app_role[]) THEN RETURN NEW; END IF;
  SELECT coalesce(total_score,0) INTO score FROM public.profiles WHERE user_id = NEW.user_id;
  SELECT array_agg(w) INTO allowed FROM (VALUES ('pistol',0),('shotgun',100),('sword',200),('rifle',250),('sniper',300),('smg',350),('knife',400),('rpg',450),('axe',500),('flamethrower',550),('minigun',600),('railgun',700),('crossbow',750),('laser_pistol',800),('grenade_launcher',850),('katana',900),('dual_pistols',950),('plasma_rifle',1000),('boomerang',1050),('whip',1100),('freeze_ray',1150),('harpoon_gun',1200)) t(w,s) WHERE s <= coalesce(score,0);
  NEW.unlocked_weapons := ARRAY(SELECT DISTINCT x FROM unnest(coalesce(NEW.unlocked_weapons,'{}')) x
    WHERE x = ANY(coalesce(allowed,'{}')) OR x = ANY(coalesce(CASE WHEN TG_OP='UPDATE' THEN OLD.unlocked_weapons END,'{}')));
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_unlocked_weapons ON public.player_progress;
CREATE TRIGGER guard_unlocked_weapons BEFORE INSERT OR UPDATE OF unlocked_weapons ON public.player_progress FOR EACH ROW EXECUTE FUNCTION public.guard_unlocked_weapons();

DROP POLICY IF EXISTS "Users update own quests" ON public.player_quests;
DROP POLICY IF EXISTS "Users insert own quests" ON public.player_quests;
CREATE POLICY "Users insert own quests" ON public.player_quests FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND progress = 0 AND completed = false AND claimed = false AND completed_at IS NULL);

DROP POLICY IF EXISTS "Anyone can view feature locks" ON public.feature_locks;
CREATE POLICY "Signed-in can view feature locks" ON public.feature_locks FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Anyone can read ban reason durations" ON public.ban_reason_durations;
CREATE POLICY "Staff can read ban reason durations" ON public.ban_reason_durations FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['moderator','admin','owner']::public.app_role[]));
DROP POLICY IF EXISTS "Anyone can read math problems" ON public.class_math_problems;
CREATE POLICY "Class members and teachers read math problems" ON public.class_math_problems FOR SELECT TO authenticated USING (
  public.has_any_role(auth.uid(), ARRAY['teacher','owner']::public.app_role[])
  OR EXISTS (SELECT 1 FROM public.class_members cm WHERE cm.class_code_id = class_math_problems.class_code_id AND cm.user_id = auth.uid()));
DROP POLICY IF EXISTS "Anyone can view global chat" ON public.global_chat;
CREATE POLICY "Signed-in can view global chat" ON public.global_chat FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Anyone can view participants" ON public.tournament_participants;
CREATE POLICY "Signed-in can view participants" ON public.tournament_participants FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Anyone can view game settings" ON public.game_settings;
CREATE POLICY "Signed-in can view game settings" ON public.game_settings FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Anyone can view active players" ON public.active_players;
CREATE POLICY "Signed-in can view active players" ON public.active_players FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Anyone can read anti-cheat settings" ON public.anti_cheat_settings;
CREATE POLICY "Signed-in can read anti-cheat settings" ON public.anti_cheat_settings FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Anyone can view rooms" ON public.game_rooms;
CREATE POLICY "Signed-in can view rooms" ON public.game_rooms FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Anyone can view room players" ON public.room_players;
CREATE POLICY "Signed-in can view room players" ON public.room_players FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

CREATE OR REPLACE FUNCTION public.is_shooter1_banned(_user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT CASE WHEN auth.uid() IS NULL THEN false
    WHEN _user_id <> auth.uid() AND NOT public.has_any_role(auth.uid(), ARRAY['moderator','admin','owner']::public.app_role[]) THEN false
    ELSE EXISTS (SELECT 1 FROM public.shooter1_bans WHERE user_id = _user_id AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at > now())) END
$$;