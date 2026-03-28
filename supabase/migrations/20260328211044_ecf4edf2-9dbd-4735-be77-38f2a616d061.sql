DROP POLICY "Anyone can view released updates" ON public.game_updates;

CREATE POLICY "Anyone can view released or beta updates"
ON public.game_updates FOR SELECT
TO authenticated
USING (
  is_released = true
  OR has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role])
  OR (
    (is_beta = true OR is_released = false)
    AND EXISTS (
      SELECT 1 FROM public.beta_testers WHERE user_id = auth.uid()
    )
  )
  OR has_any_role(auth.uid(), ARRAY['moderator'::app_role])
);