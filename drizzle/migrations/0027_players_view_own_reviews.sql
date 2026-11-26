CREATE POLICY "Players can view own recording reviews" ON public.recording_reviews FOR SELECT TO authenticated USING (auth.uid() = user_id);
GRANT SELECT ON public.recording_reviews TO authenticated;