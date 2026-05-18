ALTER TABLE public.custom_weapons
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS bullets_per_shot integer NOT NULL DEFAULT 1;

UPDATE public.custom_weapons
SET bullets_per_shot = CASE WHEN weapon_key = 'shotgun' THEN 5 ELSE 1 END
WHERE bullets_per_shot IS NULL OR bullets_per_shot < 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'custom_weapons_bullets_per_shot_check'
  ) THEN
    ALTER TABLE public.custom_weapons
      ADD CONSTRAINT custom_weapons_bullets_per_shot_check
      CHECK (bullets_per_shot BETWEEN 1 AND 20);
  END IF;
END $$;
