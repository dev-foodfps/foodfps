-- Allow creators to broadcast events
DROP POLICY IF EXISTS "Creators+ can manage broadcasts" ON public.broadcasts;
CREATE POLICY "Creators+ can manage broadcasts"
ON public.broadcasts
FOR ALL
TO authenticated
USING (public.has_any_role(auth.uid(), ARRAY['creator'::app_role, 'admin'::app_role, 'owner'::app_role]))
WITH CHECK (public.has_any_role(auth.uid(), ARRAY['creator'::app_role, 'admin'::app_role, 'owner'::app_role]));