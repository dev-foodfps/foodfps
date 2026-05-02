
CREATE TABLE public.bot_status (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  username text NOT NULL,
  current_mode text,
  current_action text,
  target text,
  last_message text,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.bot_status ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view bot status" ON public.bot_status FOR SELECT USING (true);
CREATE POLICY "Owners can manage bot status" ON public.bot_status FOR ALL
  USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

CREATE TABLE public.bot_instructions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_user_id uuid,
  instruction text NOT NULL,
  payload jsonb DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  created_by uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  consumed_at timestamp with time zone
);
ALTER TABLE public.bot_instructions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners can view bot instructions" ON public.bot_instructions FOR SELECT
  USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));
CREATE POLICY "Owners can insert bot instructions" ON public.bot_instructions FOR INSERT
  WITH CHECK (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]) AND created_by = auth.uid());
CREATE POLICY "Owners can update bot instructions" ON public.bot_instructions FOR UPDATE
  USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

ALTER PUBLICATION supabase_realtime ADD TABLE public.bot_status;
ALTER TABLE public.bot_status REPLICA IDENTITY FULL;
