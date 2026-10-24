CREATE TABLE public.infinite_currency_backup (
  user_id uuid PRIMARY KEY,
  coins integer NOT NULL, gems integer NOT NULL, gold integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.infinite_currency_backup TO service_role;
ALTER TABLE public.infinite_currency_backup ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.infinite_currency_active() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.live_events e WHERE e.id = 'infinite_currency' AND e.enabled
    AND (e.starts_at IS NULL OR now() >= e.starts_at) AND (e.ends_at IS NULL OR now() < e.ends_at))
$$;

-- While active: balances never go down (spending is free). After it ends: any update first restores the saved balance.
CREATE OR REPLACE FUNCTION public.infinite_currency_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE b public.infinite_currency_backup%ROWTYPE;
BEGIN
  SELECT * INTO b FROM public.infinite_currency_backup WHERE user_id = NEW.user_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF public.infinite_currency_active() THEN
    NEW.coins := GREATEST(NEW.coins, OLD.coins);
    NEW.gems := GREATEST(NEW.gems, OLD.gems);
    NEW.gold := GREATEST(NEW.gold, OLD.gold);
  ELSE
    DELETE FROM public.infinite_currency_backup WHERE user_id = NEW.user_id;
    NEW.coins := b.coins; NEW.gems := b.gems; NEW.gold := b.gold;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER infinite_currency_guard BEFORE UPDATE ON public.player_currencies
  FOR EACH ROW EXECUTE FUNCTION public.infinite_currency_guard();

-- Called by the client: tops the player up to 1,000,000 when the event is on, restores the saved balance when it is off.
CREATE OR REPLACE FUNCTION public.sync_infinite_currency() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE uid uuid := auth.uid(); b public.infinite_currency_backup%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RETURN false; END IF;
  IF public.infinite_currency_active() THEN
    IF NOT EXISTS (SELECT 1 FROM public.infinite_currency_backup WHERE user_id = uid) THEN
      INSERT INTO public.infinite_currency_backup (user_id, coins, gems, gold)
        SELECT user_id, coins, gems, gold FROM public.player_currencies WHERE user_id = uid;
      IF NOT FOUND THEN RETURN false; END IF;
    END IF;
    UPDATE public.player_currencies SET coins = 1000000, gems = 1000000, gold = 1000000 WHERE user_id = uid;
    RETURN true;
  END IF;
  DELETE FROM public.infinite_currency_backup WHERE user_id = uid RETURNING * INTO b;
  IF FOUND THEN
    UPDATE public.player_currencies SET coins = b.coins, gems = b.gems, gold = b.gold WHERE user_id = uid;
  END IF;
  RETURN false;
END $$;
REVOKE EXECUTE ON FUNCTION public.sync_infinite_currency() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.sync_infinite_currency() TO authenticated;