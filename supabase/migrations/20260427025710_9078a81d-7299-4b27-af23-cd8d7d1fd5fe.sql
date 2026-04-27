-- Quest catalog
CREATE TABLE IF NOT EXISTS public.quests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  quest_type text NOT NULL CHECK (quest_type IN ('daily','story','challenge','exploration')),
  objective_type text NOT NULL,
  objective_value integer NOT NULL DEFAULT 1,
  map text,
  reward_xp integer NOT NULL DEFAULT 0,
  reward_coins integer NOT NULL DEFAULT 0,
  reward_gems integer NOT NULL DEFAULT 0,
  reward_gold integer NOT NULL DEFAULT 0,
  chain_id uuid,
  chain_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by uuid
);

-- Per-player progress
CREATE TABLE IF NOT EXISTS public.player_quests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  quest_id uuid NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  progress integer NOT NULL DEFAULT 0,
  completed boolean NOT NULL DEFAULT false,
  claimed boolean NOT NULL DEFAULT false,
  started_at timestamp with time zone NOT NULL DEFAULT now(),
  completed_at timestamp with time zone,
  expires_at timestamp with time zone,
  UNIQUE(user_id, quest_id, started_at)
);

CREATE INDEX IF NOT EXISTS idx_player_quests_user ON public.player_quests(user_id);
CREATE INDEX IF NOT EXISTS idx_player_quests_user_active ON public.player_quests(user_id, completed, claimed);
CREATE INDEX IF NOT EXISTS idx_quests_type_active ON public.quests(quest_type, active);

-- Quest chains
CREATE TABLE IF NOT EXISTS public.quest_chains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quest_chains ENABLE ROW LEVEL SECURITY;

-- quests RLS
CREATE POLICY "Anyone can view active quests"
ON public.quests FOR SELECT USING (active = true);

CREATE POLICY "Admins manage quests"
ON public.quests FOR ALL
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]))
WITH CHECK (has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]));

-- quest_chains RLS
CREATE POLICY "Anyone can view active quest chains"
ON public.quest_chains FOR SELECT USING (active = true);

CREATE POLICY "Admins manage quest chains"
ON public.quest_chains FOR ALL
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]))
WITH CHECK (has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]));

-- player_quests RLS
CREATE POLICY "Users view own quests"
ON public.player_quests FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users insert own quests"
ON public.player_quests FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own quests"
ON public.player_quests FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Admins view all player quests"
ON public.player_quests FOR SELECT
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]));

-- ── RPC: assign 3 random daily quests if needed ──
CREATE OR REPLACE FUNCTION public.assign_daily_quests()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _active_count integer;
  _inserted integer := 0;
  _quest record;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Count unexpired, unclaimed daily quests
  SELECT COUNT(*) INTO _active_count
  FROM public.player_quests pq
  JOIN public.quests q ON q.id = pq.quest_id
  WHERE pq.user_id = _uid
    AND q.quest_type = 'daily'
    AND (pq.expires_at IS NULL OR pq.expires_at > now())
    AND pq.claimed = false;

  IF _active_count >= 3 THEN
    RETURN 0;
  END IF;

  FOR _quest IN
    SELECT id FROM public.quests
    WHERE quest_type = 'daily' AND active = true
      AND id NOT IN (
        SELECT quest_id FROM public.player_quests
        WHERE user_id = _uid AND (expires_at IS NULL OR expires_at > now())
      )
    ORDER BY random()
    LIMIT (3 - _active_count)
  LOOP
    INSERT INTO public.player_quests (user_id, quest_id, expires_at)
    VALUES (_uid, _quest.id, now() + interval '24 hours')
    ON CONFLICT DO NOTHING;
    _inserted := _inserted + 1;
  END LOOP;

  RETURN _inserted;
END;
$$;

-- ── RPC: increment progress for a given objective type ──
CREATE OR REPLACE FUNCTION public.increment_quest_progress(_objective_type text, _amount integer DEFAULT 1)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _updated integer := 0;
BEGIN
  IF _uid IS NULL THEN
    RETURN 0;
  END IF;

  IF _amount <= 0 THEN
    RETURN 0;
  END IF;

  -- Cap any single increment to prevent abuse
  IF _amount > 1000 THEN
    _amount := 1000;
  END IF;

  WITH upd AS (
    UPDATE public.player_quests pq
    SET progress = LEAST(pq.progress + _amount, q.objective_value),
        completed = (pq.progress + _amount) >= q.objective_value,
        completed_at = CASE
          WHEN pq.completed = false AND (pq.progress + _amount) >= q.objective_value
          THEN now() ELSE pq.completed_at
        END
    FROM public.quests q
    WHERE pq.quest_id = q.id
      AND pq.user_id = _uid
      AND pq.completed = false
      AND (pq.expires_at IS NULL OR pq.expires_at > now())
      AND q.objective_type = _objective_type
      AND q.active = true
    RETURNING 1
  )
  SELECT COUNT(*) INTO _updated FROM upd;

  RETURN _updated;
END;
$$;

-- ── RPC: set progress (for "max value" objectives like no_damage_time, accuracy) ──
CREATE OR REPLACE FUNCTION public.set_quest_progress_max(_objective_type text, _value integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _updated integer := 0;
BEGIN
  IF _uid IS NULL THEN
    RETURN 0;
  END IF;
  IF _value < 0 THEN _value := 0; END IF;
  IF _value > 100000 THEN _value := 100000; END IF;

  WITH upd AS (
    UPDATE public.player_quests pq
    SET progress = GREATEST(pq.progress, LEAST(_value, q.objective_value)),
        completed = _value >= q.objective_value,
        completed_at = CASE
          WHEN pq.completed = false AND _value >= q.objective_value
          THEN now() ELSE pq.completed_at
        END
    FROM public.quests q
    WHERE pq.quest_id = q.id
      AND pq.user_id = _uid
      AND pq.completed = false
      AND (pq.expires_at IS NULL OR pq.expires_at > now())
      AND q.objective_type = _objective_type
      AND q.active = true
    RETURNING 1
  )
  SELECT COUNT(*) INTO _updated FROM upd;

  RETURN _updated;
END;
$$;

-- ── RPC: claim reward for a completed quest ──
CREATE OR REPLACE FUNCTION public.claim_quest_reward(_player_quest_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _pq record;
  _q record;
  _next_quest_id uuid;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO _pq FROM public.player_quests
  WHERE id = _player_quest_id AND user_id = _uid;

  IF _pq IS NULL THEN RAISE EXCEPTION 'Quest not found'; END IF;
  IF NOT _pq.completed THEN RAISE EXCEPTION 'Quest not completed'; END IF;
  IF _pq.claimed THEN RAISE EXCEPTION 'Already claimed'; END IF;

  SELECT * INTO _q FROM public.quests WHERE id = _pq.quest_id;

  -- Mark claimed
  UPDATE public.player_quests SET claimed = true WHERE id = _player_quest_id;

  -- Grant currencies
  IF _q.reward_coins > 0 OR _q.reward_gems > 0 OR _q.reward_gold > 0 THEN
    PERFORM public.add_player_currency(_uid, _q.reward_coins, _q.reward_gems, _q.reward_gold);
  END IF;

  -- Grant XP -> total_score
  IF _q.reward_xp > 0 THEN
    UPDATE public.profiles
    SET total_score = total_score + _q.reward_xp,
        updated_at = now()
    WHERE user_id = _uid;
  END IF;

  -- Story chain unlock: assign next quest in chain
  IF _q.chain_id IS NOT NULL THEN
    SELECT id INTO _next_quest_id
    FROM public.quests
    WHERE chain_id = _q.chain_id
      AND chain_order > _q.chain_order
      AND active = true
    ORDER BY chain_order ASC
    LIMIT 1;

    IF _next_quest_id IS NOT NULL THEN
      INSERT INTO public.player_quests (user_id, quest_id)
      VALUES (_uid, _next_quest_id)
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'reward_xp', _q.reward_xp,
    'reward_coins', _q.reward_coins,
    'reward_gems', _q.reward_gems,
    'reward_gold', _q.reward_gold,
    'next_quest_id', _next_quest_id
  );
END;
$$;

-- ── Seed Phase 1+2+3 quests ──
INSERT INTO public.quests (name, description, quest_type, objective_type, objective_value, reward_xp, reward_coins, reward_gems, active) VALUES
-- Daily
('Target Practice', 'Defeat 25 enemies', 'daily', 'bots_killed', 25, 300, 100, 0, true),
('Survivor', 'Survive 5 minutes in any mode', 'daily', 'time_survived', 300, 400, 150, 0, true),
('Wave Rider', 'Survive 5 waves', 'daily', 'waves_survived', 5, 500, 200, 0, true),
('Headhunter', 'Score 500 damage to enemies', 'daily', 'damage_to_bots', 500, 350, 120, 0, true),
('Sharpshooter', 'Get 10 headshots', 'daily', 'headshots_on_bots', 10, 400, 150, 1, true),
-- Challenge
('Untouchable', 'Survive 60s without taking damage', 'challenge', 'no_damage_time', 60, 800, 250, 2, true),
('Accuracy King', 'Achieve 80% accuracy in a session', 'challenge', 'accuracy_percentage', 80, 700, 200, 2, true),
('Killing Spree', 'Get 15 kills without missing a shot', 'challenge', 'kills_without_miss', 15, 900, 300, 3, true),
('Speed Demon', 'Complete a wave under 30 seconds', 'challenge', 'speed_run_time', 30, 750, 250, 2, true),
-- Exploration
('Explorer', 'Visit 5 different locations', 'exploration', 'locations_visited', 5, 400, 150, 0, true),
('Collector', 'Collect 10 items', 'exploration', 'items_collected', 10, 350, 130, 0, true),
('Secret Hunter', 'Find 3 hidden secrets', 'exploration', 'secrets_found', 3, 600, 200, 1, true);

-- Seed a sample story chain
DO $$
DECLARE
  _chain_id uuid;
BEGIN
  INSERT INTO public.quest_chains (name, description) 
  VALUES ('Path of the Warrior', 'Prove yourself in combat')
  RETURNING id INTO _chain_id;

  INSERT INTO public.quests (name, description, quest_type, objective_type, objective_value, reward_xp, reward_coins, chain_id, chain_order, active) VALUES
  ('Warrior I: First Blood', 'Defeat 20 enemies', 'story', 'bots_killed', 20, 500, 200, _chain_id, 1, true),
  ('Warrior II: Battle Tested', 'Survive 3 waves', 'story', 'waves_survived', 3, 700, 300, _chain_id, 2, true),
  ('Warrior III: Champion', 'Defeat 50 enemies', 'story', 'bots_killed', 50, 1500, 500, _chain_id, 3, true);
END $$;