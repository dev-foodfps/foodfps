import type { TemporaryMatch, TemporaryMode } from './temporaryScores';

export const TEMP_FAVORITES_KEY = 'foodfps_temporary_favorites_v1';
const DAY_MS = 86_400_000;

const utcDay = (iso: string) => new Date(iso).toISOString().slice(0, 10);
/** Finished matches for one display name; names match exactly, like the CSV reports. */
const finishedFor = (matches: TemporaryMatch[], username: string) =>
  matches.filter(match => match.report_ready !== false && match.username === username);

export type TemporaryPlayerStats = { matches: number; score: number; kills: number; deaths: number; kd: number; bestScore: number; bestMode: TemporaryMode | null; modesPlayed: number };

export function temporaryPlayerStats(matches: TemporaryMatch[], username: string): TemporaryPlayerStats {
  const own = finishedFor(matches, username);
  const kills = own.reduce((sum, match) => sum + match.kills, 0);
  const deaths = own.reduce((sum, match) => sum + match.deaths, 0);
  const best = own.reduce<TemporaryMatch | null>((top, match) => !top || match.score > top.score ? match : top, null);
  return {
    matches: own.length,
    score: own.reduce((sum, match) => sum + match.score, 0),
    kills,
    deaths,
    kd: deaths === 0 ? kills : Math.round((kills / deaths) * 100) / 100,
    bestScore: best?.score ?? 0,
    bestMode: best ? best.mode : null,
    modesPlayed: new Set(own.map(match => match.mode)).size,
  };
}

/** Best finished score and number of finished matches per mode for one display name. */
export function temporaryModeBests(matches: TemporaryMatch[], username: string): Partial<Record<TemporaryMode, { best: number; plays: number }>> {
  const bests: Partial<Record<TemporaryMode, { best: number; plays: number }>> = {};
  for (const match of finishedFor(matches, username)) {
    const current = bests[match.mode];
    bests[match.mode] = { best: Math.max(current?.best ?? 0, match.score), plays: (current?.plays ?? 0) + 1 };
  }
  return bests;
}

export type TemporaryLeaderboardRow = { username: string; score: number; matches: number; kills: number };

/** Total finished score per display name saved in this browser, highest first. */
export function temporaryLeaderboard(matches: TemporaryMatch[], limit = 5): TemporaryLeaderboardRow[] {
  const rows = new Map<string, TemporaryLeaderboardRow>();
  for (const match of matches) {
    if (match.report_ready === false) continue;
    const row = rows.get(match.username) ?? { username: match.username, score: 0, matches: 0, kills: 0 };
    rows.set(match.username, { username: match.username, score: row.score + match.score, matches: row.matches + 1, kills: row.kills + match.kills });
  }
  return [...rows.values()].sort((left, right) => right.score - left.score || left.username.localeCompare(right.username)).slice(0, Math.max(0, limit));
}

export function temporaryRecentMatches(matches: TemporaryMatch[], username: string, limit = 5): TemporaryMatch[] {
  return finishedFor(matches, username)
    .sort((left, right) => right.finished_at.localeCompare(left.finished_at) || right.id.localeCompare(left.id))
    .slice(0, Math.max(0, limit));
}

/** The same mode for everyone on a given UTC day, chosen without any server. */
export function temporaryDailyMode<Mode extends string>(date: Date, modes: readonly Mode[]): Mode {
  const day = Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / DAY_MS);
  return modes[((day % modes.length) + modes.length) % modes.length]!;
}

/** UTC days on which this display name finished that day's daily mode. */
function dailyDays(matches: TemporaryMatch[], username: string, modes: readonly TemporaryMode[]): Set<string> {
  const days = new Set<string>();
  for (const match of finishedFor(matches, username)) {
    const day = utcDay(match.finished_at);
    if (match.mode === temporaryDailyMode(new Date(`${day}T00:00:00.000Z`), modes)) days.add(day);
  }
  return days;
}

export function temporaryDailyStatus(matches: TemporaryMatch[], username: string, modes: readonly TemporaryMode[], now = new Date()): { mode: TemporaryMode; done: boolean; streak: number } {
  const days = dailyDays(matches, username, modes);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const key = (time: number) => new Date(time).toISOString().slice(0, 10);
  const done = days.has(key(today));
  // A streak stays alive through today until the day ends, so start from yesterday when today is still open.
  let cursor = done ? today : today - DAY_MS;
  let streak = 0;
  while (days.has(key(cursor))) { streak += 1; cursor -= DAY_MS; }
  return { mode: temporaryDailyMode(now, modes), done, streak };
}

export function readTemporaryFavorites<Mode extends string>(modes: readonly Mode[], storage: Pick<Storage, 'getItem'> = localStorage): Mode[] {
  try {
    const saved: unknown = JSON.parse(storage.getItem(TEMP_FAVORITES_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    return modes.filter(mode => saved.includes(mode));
  } catch {
    return [];
  }
}

/** Adds or removes one favorite and returns the saved list in menu order. */
export function toggleTemporaryFavorite<Mode extends string>(mode: Mode, modes: readonly Mode[], storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): Mode[] {
  if (!modes.includes(mode)) throw new Error('Unknown Temporary mode');
  const current = readTemporaryFavorites(modes, storage);
  const next = current.includes(mode) ? current.filter(item => item !== mode) : modes.filter(item => item === mode || current.includes(item));
  storage.setItem(TEMP_FAVORITES_KEY, JSON.stringify(next));
  return next;
}
