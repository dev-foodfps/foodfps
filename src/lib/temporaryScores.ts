import { z } from 'zod';

export const TEMP_SCORE_KEY = 'foodfps_temporary_matches_v1';
export const TEMP_NAME_KEY = 'foodfps_temporary_name_v1';
type TemporaryModeDetail = { label: string; description: string; isNew?: boolean };
/** One catalog for the Temporary menu and for saved-match validation. Keep every existing id: saved matches and CSV reports reference them. */
export const TEMP_MODE_DETAILS = {
  solo: { label: 'Solo', description: 'Endless waves' }, boss: { label: 'Boss', description: 'Fight bosses' },
  ranked: { label: 'Ranked', description: '7 waves, local results' }, payload: { label: 'Payload', description: 'Escort cargo' },
  sniper: { label: 'Sniper Elite', description: 'Sniper challenges' }, tag: { label: 'Tag', description: "Don't be IT" },
  bounty: { label: 'Bounty', description: 'Hunt targets' }, demolition: { label: 'Demolition', description: 'Plant bombs' },
  medic: { label: 'Medic', description: 'Save allies' }, youvsme: { label: 'You vs Me', description: '1v1 AI duel' },
  school: { label: 'School', description: 'Elemental powers' }, survival: { label: 'Survival', description: 'Wave-based' },
  zombie: { label: 'Zombie', description: 'Horde mode' }, arena: { label: 'Arena', description: '25-kill win' },
  infection: { label: 'Infection', description: 'Survive infected' }, ctf: { label: 'Capture the Flag', description: 'Capture 3 flags' },
  koth: { label: 'King of the Hill', description: 'Hold the zone' }, gungame: { label: 'Gun Game', description: 'Cycle weapons' },
  vip: { label: 'Protect the VIP', description: 'Guard the VIP' }, lms: { label: 'Last Man Standing', description: 'No respawns' },
  dodgeball: { label: 'Dodgeball', description: 'Dodge and throw' }, basketball: { label: 'Basketball', description: 'Shoot hoops' },
  blitz: { label: 'Blitz Rush', description: 'Fast short bursts' }, juggernaut: { label: 'Juggernaut', description: 'Tank survival' },
  stealth: { label: 'Stealth Ops', description: 'Hard hits, low profile' }, mirror: { label: 'Mirror Match', description: 'Mirrored controls' },
  lowgrav: { label: 'Low Gravity', description: 'Floaty movement' }, chaos: { label: 'Chaos Lab', description: 'Unpredictable waves' },
  headhunter: { label: 'Headhunter', description: 'Precision bonus' }, vampire: { label: 'Vampire', description: 'Drain health on kills' },
  frostbite: { label: 'Frostbite', description: 'Slow enemies' }, titan: { label: 'Titan Arena', description: 'Big units, big hits' },
  quickplay: { label: 'Quick Play', description: 'Team vs team bots' }, freezetag: { label: 'Freeze Tag', description: 'Freeze enemies' },
  battleroyale: { label: 'Battle Royale', description: 'Last one alive vs bots' }, openworld: { label: 'Open World', description: 'Explore and discover' },
  tournament: { label: 'Tournament', description: 'Local 50-player FFA bots' }, survivalnight: { label: 'Survival Night', description: 'Darkness and waves' },
  potions: { label: 'Potions', description: '3× score and potion effects' }, shooter1: { label: 'Shooter1', description: 'Solo 3D, Hazard, Spectator' },
  swarm: { label: 'Swarm', description: 'Tiny weak enemies, nonstop', isNew: true },
  hyperspeed: { label: 'Hyperspeed', description: 'Everything moves faster', isNew: true },
  giants: { label: 'Giants', description: 'Huge slow enemies, big points', isNew: true },
  blackout: { label: 'Blackout', description: 'Tiny light, rising waves', isNew: true },
  bloodmoon: { label: 'Blood Moon', description: 'Dark waves, heal on kills', isNew: true },
  onslaught: { label: 'Onslaught', description: 'Tougher wave every 15 seconds', isNew: true },
  topsyturvy: { label: 'Topsy Turvy', description: 'Reversed controls, slow enemy shots', isNew: true },
} as const satisfies Record<string, TemporaryModeDetail>;

type TemporaryModeId = keyof typeof TEMP_MODE_DETAILS;
export const TEMP_MODES = Object.keys(TEMP_MODE_DETAILS) as [TemporaryModeId, ...TemporaryModeId[]];
/** Modes that exist only in Temporary play; the normal game has no matching mode. */
export type TemporaryOnlyMode = 'swarm' | 'hyperspeed' | 'giants' | 'blackout' | 'bloodmoon' | 'onslaught' | 'topsyturvy';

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
