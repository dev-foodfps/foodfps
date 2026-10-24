// Global "100x Score" event. Activated from the Owner Panel like the other
// abuse events (stored in admin_abuse_events with event_type "score_100x").
// While active, every mode multiplies the score it saves by SCORE_100X_MULTIPLIER.
export const SCORE_100X_EVENT = "score_100x";
export const SCORE_100X_MULTIPLIER = 100;

export interface ScoreEventLike {
  event_type: string;
  expires_at: string;
}

export const getScoreMultiplier = (
  events: ScoreEventLike[] | undefined,
  now: number = Date.now(),
): number => {
  if (!events) return 1;
  const live = (t: string) => events.some((e) => e.event_type === t && new Date(e.expires_at).getTime() > now);
  // "score_2x" comes from the Double Score live event; multipliers stack.
  return (live(SCORE_100X_EVENT) ? SCORE_100X_MULTIPLIER : 1) * (live("score_2x") ? 2 : 1) * (live("score_3x") ? 3 : 1);
};

/** Score to persist for a finished match, with the event multiplier applied. */
export const applyScoreEvent = (
  score: number,
  events: ScoreEventLike[] | undefined,
  now: number = Date.now(),
): number => score * getScoreMultiplier(events, now);
