
-- Add voice_terms_accepted to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS voice_terms_accepted boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS voice_terms_accepted_at timestamp with time zone;

-- Voice channels table
CREATE TABLE public.voice_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  creator_id uuid NOT NULL,
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.voice_channels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view public channels" ON public.voice_channels
  FOR SELECT USING (is_public = true);

CREATE POLICY "Users can view channels they created" ON public.voice_channels
  FOR SELECT USING (auth.uid() = creator_id);

CREATE POLICY "Authenticated can create channels" ON public.voice_channels
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = creator_id);

CREATE POLICY "Creators can update own channels" ON public.voice_channels
  FOR UPDATE USING (auth.uid() = creator_id);

CREATE POLICY "Creators can delete own channels" ON public.voice_channels
  FOR DELETE USING (auth.uid() = creator_id);

-- Voice channel members (invited users for private channels)
CREATE TABLE public.voice_channel_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES public.voice_channels(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  username text NOT NULL,
  invited_by uuid NOT NULL,
  joined_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(channel_id, user_id)
);

ALTER TABLE public.voice_channel_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view own memberships" ON public.voice_channel_members
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Channel creators can view members" ON public.voice_channel_members
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.voice_channels WHERE id = channel_id AND creator_id = auth.uid())
  );

CREATE POLICY "Channel creators can invite" ON public.voice_channel_members
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM public.voice_channels WHERE id = channel_id AND creator_id = auth.uid())
  );

CREATE POLICY "Channel creators can remove members" ON public.voice_channel_members
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.voice_channels WHERE id = channel_id AND creator_id = auth.uid())
  );

CREATE POLICY "Members can leave" ON public.voice_channel_members
  FOR DELETE USING (auth.uid() = user_id);

-- Voice reports table
CREATE TABLE public.voice_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL,
  reported_user_id uuid NOT NULL,
  reported_username text NOT NULL,
  channel_id uuid REFERENCES public.voice_channels(id) ON DELETE SET NULL,
  reason text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  reviewed boolean NOT NULL DEFAULT false
);

ALTER TABLE public.voice_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can submit reports" ON public.voice_reports
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Admins can view reports" ON public.voice_reports
  FOR SELECT USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role, 'moderator'::app_role]));

CREATE POLICY "Admins can update reports" ON public.voice_reports
  FOR UPDATE USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role, 'moderator'::app_role]));
