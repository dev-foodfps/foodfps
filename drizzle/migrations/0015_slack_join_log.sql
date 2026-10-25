-- Tracks when we last posted a "joined the game" Slack message per user,
-- so the channel is not spammed (one post per user per 10 minutes).
CREATE TABLE public.slack_join_log (
  user_id uuid PRIMARY KEY,
  last_sent_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.slack_join_log TO service_role;

ALTER TABLE public.slack_join_log ENABLE ROW LEVEL SECURITY;
-- No client policies: only edge functions (service role) read/write this table.