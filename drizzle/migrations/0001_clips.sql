ALTER TABLE public.game_recordings ADD COLUMN IF NOT EXISTS is_clip boolean NOT NULL DEFAULT false;
ALTER TABLE public.game_recordings ADD COLUMN IF NOT EXISTS clip_start_seconds real NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS game_recordings_clip_idx ON public.game_recordings (is_clip, created_at DESC);

CREATE POLICY "Users upload own clips" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'clips' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users view own clips, admins view all" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'clips' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role])));