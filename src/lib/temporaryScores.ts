import { z } from 'zod';
export const TEMP_SCORE_KEY = 'foodfps_temporary_matches_v1';
export const TEMP_NAME_KEY = 'foodfps_temporary_name_v1';
export const TEMP_MODES = ['solo', 'survival', 'zombie', 'arena', 'ctf'] as const;
export const temporaryMatchSchema = z.object({
  id: z.string().uuid(), username: z.string().trim().min(1).max(32),
  mode: z.enum(TEMP_MODES), score: z.number().int().min(0).max(100000),
  kills: z.number().int().min(0).max(10000), deaths: z.number().int().min(0).max(10000),
  started_at: z.string().datetime(), finished_at: z.string().datetime(),
}).strict().refine(m => Date.parse(m.finished_at) >= Date.parse(m.started_at), 'Invalid match dates');
export type TemporaryMatch = z.infer<typeof temporaryMatchSchema>;
export function readTemporaryMatches(storage: Pick<Storage, 'getItem'> = localStorage): TemporaryMatch[] {
  try { return z.array(temporaryMatchSchema).max(500).parse(JSON.parse(storage.getItem(TEMP_SCORE_KEY) || '[]')); }
  catch { return []; }
}
export function saveTemporaryMatch(match: TemporaryMatch, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const parsed = temporaryMatchSchema.parse(match);
  const matches = readTemporaryMatches(storage);
  const previous = matches.find(m => m.id === parsed.id);
  if (previous && (previous.username !== parsed.username || previous.mode !== parsed.mode || previous.started_at !== parsed.started_at)) throw new Error('Match identity changed');
  if (!previous && matches.length >= 500) throw new Error('Temporary score storage is full. Sign in and sync before playing more.');
  const next = previous ? { ...parsed, score: Math.max(previous.score, parsed.score), kills: Math.max(previous.kills, parsed.kills), deaths: Math.max(previous.deaths, parsed.deaths) } : parsed;
  storage.setItem(TEMP_SCORE_KEY, JSON.stringify([...matches.filter(m => m.id !== parsed.id), next]));
}
export function removeSyncedMatches(ids: string[], storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  storage.setItem(TEMP_SCORE_KEY, JSON.stringify(readTemporaryMatches(storage).filter(m => !ids.includes(m.id))));
}