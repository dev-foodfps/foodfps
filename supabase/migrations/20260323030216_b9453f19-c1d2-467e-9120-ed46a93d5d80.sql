
DROP POLICY IF EXISTS "Owners can manage non-owner roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins cannot delete owner roles" ON public.user_roles;
DROP POLICY IF EXISTS "Anyone can view roles" ON public.user_roles;

CREATE POLICY "Anyone can view roles"
ON public.user_roles FOR SELECT
USING (true);

CREATE POLICY "Admins and owners can insert roles"
ON public.user_roles FOR INSERT
TO authenticated
WITH CHECK (
  has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role])
);

CREATE POLICY "Admins and owners can delete roles"
ON public.user_roles FOR DELETE
TO authenticated
USING (
  has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role])
);

CREATE POLICY "Admins and owners can update roles"
ON public.user_roles FOR UPDATE
TO authenticated
USING (
  has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role])
);
