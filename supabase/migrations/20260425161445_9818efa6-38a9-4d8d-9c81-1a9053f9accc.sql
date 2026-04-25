-- Supabase Realtime: restrict topic broadcasts on the public.messages
-- table so that change events are only delivered to the sender or the
-- recipient of each row. Without this, any authenticated user who
-- subscribes to the messages channel would receive every private message.
--
-- We use a policy on realtime.messages keyed off the topic name pattern
-- "messages:<user_uuid>". Clients should subscribe to a per-user topic
-- (e.g. "messages:<auth.uid()>") to receive their own messages.

-- Make sure RLS is enabled on the realtime.messages table (it is by default).
ALTER TABLE IF EXISTS realtime.messages ENABLE ROW LEVEL SECURITY;

-- Drop any prior version of this policy so re-runs are idempotent.
DROP POLICY IF EXISTS "Authenticated users only own messages topic"
  ON realtime.messages;

-- Only authenticated users may join, and only on their own per-user topic.
CREATE POLICY "Authenticated users only own messages topic"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  -- Allow non-messages topics through (other tables / channels keep
  -- working under their own policies).
  (realtime.topic() IS NULL)
  OR (realtime.topic() NOT LIKE 'messages:%')
  OR (realtime.topic() = 'messages:' || auth.uid()::text)
);