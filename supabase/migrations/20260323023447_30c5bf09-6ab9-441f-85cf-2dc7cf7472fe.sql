
CREATE TABLE public.feature_locks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key text NOT NULL UNIQUE,
  min_role text NOT NULL DEFAULT 'user',
  label text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.feature_locks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view feature locks"
  ON public.feature_locks FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Owners can manage feature locks"
  ON public.feature_locks FOR ALL
  TO public
  USING (public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'owner'));
