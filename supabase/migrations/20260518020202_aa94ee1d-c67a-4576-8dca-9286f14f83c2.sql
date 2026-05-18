CREATE TABLE public.offends (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  offender_id UUID NOT NULL,
  offended_by UUID NOT NULL,
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_offends_offender ON public.offends(offender_id);

ALTER TABLE public.offends ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Mods+ can insert offends"
ON public.offends FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = offended_by
  AND public.has_any_role(auth.uid(), ARRAY['moderator'::app_role,'admin'::app_role,'owner'::app_role])
);

CREATE POLICY "Staff or target can view offends"
ON public.offends FOR SELECT
TO authenticated
USING (
  auth.uid() = offender_id
  OR auth.uid() = offended_by
  OR public.has_any_role(auth.uid(), ARRAY['moderator'::app_role,'admin'::app_role,'owner'::app_role])
);

CREATE POLICY "Admins+ can delete offends"
ON public.offends FOR DELETE
TO authenticated
USING (public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'owner'::app_role]));