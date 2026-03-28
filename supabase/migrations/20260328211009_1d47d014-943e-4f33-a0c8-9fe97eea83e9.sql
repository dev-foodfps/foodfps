CREATE POLICY "Members can view invited channels"
ON public.voice_channels FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.voice_channel_members
    WHERE voice_channel_members.channel_id = voice_channels.id
      AND voice_channel_members.user_id = auth.uid()
  )
);