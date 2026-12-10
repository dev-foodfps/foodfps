import { z } from 'zod';

export const TEMP_SCORE_KEY = 'foodfps_temporary_matches_v1';
export const TEMP_NAME_KEY = 'foodfps_temporary_name_v1';
export const TEMP_MODES = [
  'solo', 'boss', 'ranked', 'payload', 'sniper', 'tag', 'bounty', 'demolition', 'medic',
  'youvsme', 'school', 'survival', 'zombie', 'arena', 'infection', 'ctf', 'koth', 'gungame',
  'vip', 'lms', 'dodgeball', 'basketball', 'blitz', 'juggernaut', 'stealth', 'mirror',
  'lowgrav', 'chaos', 'headhunter', 'vampire', 'frostbite', 'titan', 'quickplay', 'freezetag',
  'battleroyale', 'openworld', 'tournament', 'survivalnight', 'potions', 'shooter1',
] as const;

export const temporaryMatchSchema = z.object({
  id: z.string().uuid(),
  username: z.string().trim().min(1).max(32),
  mode: z.enum(TEMP_MODES),
  score: z.number().int().min(0).max(100000),
  kills: z.number().int().min(0).max(10000),
  deaths: z.number().int().min(0).max(10000),
  started_at: z.string().datetime(),
  finished_at: z.string().datetime(),
  reported_at: z.string().datetime().optional(),
  report_ready: z.boolean().optional(),
}).strict().refine(m => Date.parse(m.finished_at) >= Date.parse(m.started_at), 'Invalid match dates');

export type TemporaryMatch = z.infer<typeof temporaryMatchSchema>;
export type TemporaryMode = TemporaryMatch['mode'];

export function readTemporaryMatches(storage: Pick<Storage, 'getItem'> = localStorage): TemporaryMatch[] {
  try {
    return z.array(temporaryMatchSchema).max(500).parse(JSON.parse(storage.getItem(TEMP_SCORE_KEY) || '[]'));
  } catch {
    return [];
  }
}

export function saveTemporaryMatch(match: TemporaryMatch, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const parsed = temporaryMatchSchema.parse(match);
  const matches = readTemporaryMatches(storage);
  const previous = matches.find(m => m.id === parsed.id);
  if (previous && (previous.username !== parsed.username || previous.mode !== parsed.mode || previous.started_at !== parsed.started_at)) {
    throw new Error('Match identity changed');
  }
  if (previous?.reported_at && (previous.score !== parsed.score || previous.kills !== parsed.kills || previous.deaths !== parsed.deaths)) {
    throw new Error('A match already reported to Slack cannot be changed');
  }
  if (!previous && matches.length >= 500) throw new Error('Temporary score storage is full. Send pending reports before playing more.');
  const next = previous ? {
    ...parsed,
    score: Math.max(previous.score, parsed.score),
    kills: Math.max(previous.kills, parsed.kills),
    deaths: Math.max(previous.deaths, parsed.deaths),
    reported_at: parsed.reported_at ?? previous.reported_at,
    report_ready: parsed.report_ready ?? previous.report_ready,
  } : parsed;
  storage.setItem(TEMP_SCORE_KEY, JSON.stringify([...matches.filter(m => m.id !== parsed.id), next]));
}

export function markTemporaryMatchReported(id: string, reportedAt = new Date().toISOString(), storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const matches = readTemporaryMatches(storage);
  const match = matches.find(m => m.id === id);
  if (!match) throw new Error('Temporary match not found');
  saveTemporaryMatch({ ...match, reported_at: reportedAt }, storage);
}

export function pendingTemporaryMatches(storage: Pick<Storage, 'getItem'> = localStorage) {
  return readTemporaryMatches(storage).filter(match => !match.reported_at && match.report_ready !== false);
}

export function removeSyncedMatches(ids: string[], storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  storage.setItem(TEMP_SCORE_KEY, JSON.stringify(readTemporaryMatches(storage).filter(m => !ids.includes(m.id))));
}
