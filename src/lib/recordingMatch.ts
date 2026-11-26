// Tracks which match the session recording currently belongs to, so each match's
// recording pieces can be reviewed together once the match ends.
export type RecordingMatch = { id: string; mode: string } | null;

let current: RecordingMatch = null;
const listeners = new Set<(prev: RecordingMatch, next: RecordingMatch) => void>();

export const currentRecordingMatch = (): RecordingMatch => current;

export function setRecordingMatch(mode: string | null): void {
  if ((current?.mode ?? null) === mode) return;
  const prev = current;
  current = mode ? { id: crypto.randomUUID(), mode } : null;
  listeners.forEach(l => l(prev, current));
}

export function onRecordingMatchChange(l: (prev: RecordingMatch, next: RecordingMatch) => void): () => void {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
