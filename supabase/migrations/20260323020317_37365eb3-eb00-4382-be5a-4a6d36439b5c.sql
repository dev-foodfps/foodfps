
INSERT INTO storage.buckets (id, name, public)
VALUES ('lobby-backgrounds', 'lobby-backgrounds', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Admins can upload backgrounds"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'lobby-backgrounds' AND
  public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'owner'::public.app_role])
);

CREATE POLICY "Admins can update backgrounds"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'lobby-backgrounds' AND
  public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'owner'::public.app_role])
);

CREATE POLICY "Admins can delete backgrounds"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'lobby-backgrounds' AND
  public.has_any_role(auth.uid(), ARRAY['admin'::public.app_role, 'owner'::public.app_role])
);

CREATE POLICY "Anyone can view backgrounds"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'lobby-backgrounds');
