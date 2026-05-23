-- Add a dedicated offend/ban reason for profile bio abuse.
-- Requested behavior: 14 hour ban duration.
INSERT INTO public.ban_reason_durations (reason_key, hours, label)
VALUES ('bio_change', 14, '14 hours — offensive bio changes')
ON CONFLICT (reason_key)
DO UPDATE SET
  hours = EXCLUDED.hours,
  label = EXCLUDED.label,
  updated_at = now();
