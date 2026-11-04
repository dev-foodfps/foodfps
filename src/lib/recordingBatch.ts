export function takeRecordingBatch<T>(events: T[]): T[] {
  // Checkpoints and canvas frames form one timeline; never cap by event count
  // or prepend a snapshot that was captured after the events being replayed.
  return events.splice(0);
}