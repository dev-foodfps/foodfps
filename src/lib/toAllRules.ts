// Pure rules for the "To All" voice channel (who hears it, TTS limits).
export const TTS_MAX_LENGTH = 200;
export const TTS_RATE_LIMIT = 5; // messages
export const TTS_RATE_WINDOW_MS = 10_000;

/** null = everyone. Otherwise a lowercase username list. */
export type Targets = string[] | null;

export const normalizeTargets = (input: string): Targets => {
  const names = input.split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  return names.length ? [...new Set(names)] : null;
};

export const isTargeted = (targets: Targets, username: string | null | undefined): boolean =>
  targets === null || (!!username && targets.includes(username.toLowerCase()));

/** Sliding-window limiter: returns true when a message may be sent at `now`. */
export const allowTts = (history: number[], now: number): boolean => {
  while (history.length && now - history[0]! >= TTS_RATE_WINDOW_MS) history.shift();
  if (history.length >= TTS_RATE_LIMIT) return false;
  history.push(now);
  return true;
};

