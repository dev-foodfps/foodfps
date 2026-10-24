CREATE TABLE public.friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL,
  addressee_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CHECK (requester_id <> addressee_id)
);
CREATE UNIQUE INDEX friendships_pair_uidx ON public.friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));
GRANT SELECT, DELETE ON public.friendships TO authenticated;
GRANT ALL ON public.friendships TO service_role;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Parties view friendships" ON public.friendships FOR SELECT TO authenticated USING (auth.uid() = requester_id OR auth.uid() = addressee_id);
CREATE POLICY "Parties remove friendships" ON public.friendships FOR DELETE TO authenticated USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

CREATE OR REPLACE FUNCTION public.are_friends(_a uuid, _b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.friendships
    WHERE status = 'accepted'
      AND ((requester_id = _a AND addressee_id = _b) OR (requester_id = _b AND addressee_id = _a)))
$$;

CREATE OR REPLACE FUNCTION public.send_friend_request(_username text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _me uuid := auth.uid(); _target uuid; _row public.friendships;
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT user_id INTO _target FROM public.profiles WHERE lower(username) = lower(trim(_username)) LIMIT 1;
  IF _target IS NULL THEN RAISE EXCEPTION 'No player with that username'; END IF;
  IF _target = _me THEN RAISE EXCEPTION 'You cannot friend yourself'; END IF;
  SELECT * INTO _row FROM public.friendships
    WHERE (requester_id = _me AND addressee_id = _target) OR (requester_id = _target AND addressee_id = _me);
  IF FOUND THEN
    IF _row.status = 'accepted' THEN RETURN 'already_friends'; END IF;
    IF _row.requester_id = _me THEN RETURN 'already_sent'; END IF;
    UPDATE public.friendships SET status = 'accepted', responded_at = now() WHERE id = _row.id;
    RETURN 'accepted';
  END IF;
  INSERT INTO public.friendships (requester_id, addressee_id) VALUES (_me, _target);
  RETURN 'sent';
END $$;

CREATE OR REPLACE FUNCTION public.respond_friend_request(_id uuid, _accept boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF _accept THEN
    UPDATE public.friendships SET status = 'accepted', responded_at = now()
      WHERE id = _id AND addressee_id = auth.uid() AND status = 'pending';
  ELSE
    DELETE FROM public.friendships WHERE id = _id AND addressee_id = auth.uid() AND status = 'pending';
  END IF;
  RETURN FOUND;
END $$;

REVOKE EXECUTE ON FUNCTION public.send_friend_request(text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.respond_friend_request(uuid, boolean) FROM anon;

CREATE TABLE public.friend_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL,
  recipient_id uuid NOT NULL,
  content text CHECK (content IS NULL OR char_length(content) BETWEEN 1 AND 2000),
  clip_id uuid REFERENCES public.game_recordings(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (content IS NOT NULL OR clip_id IS NOT NULL)
);
CREATE INDEX friend_messages_pair_idx ON public.friend_messages (sender_id, recipient_id, created_at);
CREATE INDEX friend_messages_recipient_idx ON public.friend_messages (recipient_id, created_at);
GRANT SELECT, INSERT ON public.friend_messages TO authenticated;
GRANT ALL ON public.friend_messages TO service_role;
ALTER TABLE public.friend_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Parties view DMs" ON public.friend_messages FOR SELECT TO authenticated USING (auth.uid() = sender_id OR auth.uid() = recipient_id);
CREATE POLICY "Friends send DMs" ON public.friend_messages FOR INSERT TO authenticated WITH CHECK (
  auth.uid() = sender_id
  AND public.are_friends(sender_id, recipient_id)
  AND (clip_id IS NULL OR EXISTS (SELECT 1 FROM public.game_recordings gr WHERE gr.id = clip_id AND gr.user_id = auth.uid() AND gr.is_clip))
);

CREATE OR REPLACE FUNCTION public.can_view_shared_clip(_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.game_recordings gr
    JOIN public.friend_messages fm ON fm.clip_id = gr.id
    WHERE gr.file_url = _path AND fm.recipient_id = auth.uid()
      AND public.are_friends(fm.sender_id, fm.recipient_id)
  )
$$;

CREATE POLICY "Friends view clips shared with them" ON public.game_recordings FOR SELECT TO authenticated USING (
  is_clip AND EXISTS (SELECT 1 FROM public.friend_messages fm WHERE fm.clip_id = game_recordings.id AND fm.recipient_id = auth.uid() AND public.are_friends(fm.sender_id, fm.recipient_id))
);
CREATE POLICY "Friends view shared clip files" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'clips' AND public.can_view_shared_clip(name)
);

CREATE TABLE public.friend_settings (
  user_id uuid PRIMARY KEY,
  allow_join_anytime boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.friend_settings TO authenticated;
GRANT ALL ON public.friend_settings TO service_role;
ALTER TABLE public.friend_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Self and friends view settings" ON public.friend_settings FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.are_friends(auth.uid(), user_id));
CREATE POLICY "Insert own settings" ON public.friend_settings FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Update own settings" ON public.friend_settings FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.game_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user_id uuid NOT NULL,
  to_user_id uuid NOT NULL,
  from_username text NOT NULL,
  mode text NOT NULL,
  room_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes')
);
CREATE INDEX game_invites_to_idx ON public.game_invites (to_user_id, created_at);
GRANT SELECT, INSERT, DELETE ON public.game_invites TO authenticated;
GRANT ALL ON public.game_invites TO service_role;
ALTER TABLE public.game_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Parties view invites" ON public.game_invites FOR SELECT TO authenticated USING (auth.uid() = from_user_id OR auth.uid() = to_user_id);
CREATE POLICY "Friends send invites" ON public.game_invites FOR INSERT TO authenticated WITH CHECK (auth.uid() = from_user_id AND public.are_friends(from_user_id, to_user_id));
CREATE POLICY "Parties delete invites" ON public.game_invites FOR DELETE TO authenticated USING (auth.uid() = from_user_id OR auth.uid() = to_user_id);

ALTER PUBLICATION supabase_realtime ADD TABLE public.friend_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_invites;
ALTER PUBLICATION supabase_realtime ADD TABLE public.friendships;