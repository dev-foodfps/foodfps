
-- Fix beta_testers RLS to allow owners too
DROP POLICY IF EXISTS "Admins can manage beta testers" ON public.beta_testers;
CREATE POLICY "Admins and owners can manage beta testers"
  ON public.beta_testers FOR ALL
  TO public
  USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));
