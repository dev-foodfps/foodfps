import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const load = path => {
  const output = ts.transpile(readFileSync(new URL(path, import.meta.url), 'utf8'), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
  const module = { exports: {} };
  new Function('require', 'exports', 'module', output)(require, module.exports, module);
  return module.exports;
};
const stats = load('./temporaryStats.ts');
const { TEMP_MODES, TEMP_MODE_DETAILS, temporaryMatchSchema } = load('./temporaryScores.ts');
const storage = () => {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
};
let counter = 0;
const match = (overrides = {}) => ({
  id: `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`, username: 'Alpha', mode: 'solo', score: 100, kills: 10, deaths: 2,
  started_at: '2026-12-14T01:00:00.000Z', finished_at: '2026-12-14T01:05:00.000Z', report_ready: true, ...overrides,
});

test('the seven new Temporary modes are in the catalog and every mode has a label', () => {
  for (const mode of ['swarm', 'hyperspeed', 'giants', 'blackout', 'bloodmoon', 'onslaught', 'topsyturvy']) {
    assert.ok(TEMP_MODES.includes(mode));
    assert.equal(temporaryMatchSchema.parse(match({ mode })).mode, mode);
  }
  assert.equal(new Set(TEMP_MODES).size, TEMP_MODES.length);
  for (const mode of TEMP_MODES) assert.ok(TEMP_MODE_DETAILS[mode].label && TEMP_MODE_DETAILS[mode].description);
});

test('player stats count only that player\'s finished matches', () => {
  const matches = [match(), match({ mode: 'boss', score: 250, kills: 5, deaths: 3 }), match({ score: 999, report_ready: false }), match({ username: 'Beta', score: 5000 })];
  assert.deepEqual(stats.temporaryPlayerStats(matches, 'Alpha'), { matches: 2, score: 350, kills: 15, deaths: 5, kd: 3, bestScore: 250, bestMode: 'boss', modesPlayed: 2 });
  assert.deepEqual(stats.temporaryPlayerStats(matches, 'Nobody'), { matches: 0, score: 0, kills: 0, deaths: 0, kd: 0, bestScore: 0, bestMode: null, modesPlayed: 0 });
  assert.equal(stats.temporaryPlayerStats([match({ kills: 7, deaths: 0 })], 'Alpha').kd, 7);
});

test('mode bests keep the highest finished score and play count per mode', () => {
  const matches = [match({ score: 40 }), match({ score: 90 }), match({ score: 500, report_ready: false }), match({ mode: 'swarm', score: 12 }), match({ username: 'Beta', score: 700 })];
  assert.deepEqual(stats.temporaryModeBests(matches, 'Alpha'), { solo: { best: 90, plays: 2 }, swarm: { best: 12, plays: 1 } });
});

test('the device leaderboard totals each player and breaks ties by name', () => {
  const matches = [match({ username: 'Zed', score: 50 }), match({ username: 'Amy', score: 50 }), match({ score: 30 }), match({ score: 40 }), match({ username: 'Zed', score: 900, report_ready: false })];
  assert.deepEqual(stats.temporaryLeaderboard(matches, 2), [{ username: 'Alpha', score: 70, matches: 2, kills: 20 }, { username: 'Amy', score: 50, matches: 1, kills: 10 }]);
  assert.equal(stats.temporaryLeaderboard(matches).length, 3);
});

test('recent matches are newest first and limited', () => {
  const matches = [match({ finished_at: '2026-12-14T02:00:00.000Z', score: 1 }), match({ finished_at: '2026-12-14T04:00:00.000Z', score: 2 }), match({ finished_at: '2026-12-14T03:00:00.000Z', score: 3 })];
  assert.deepEqual(stats.temporaryRecentMatches(matches, 'Alpha', 2).map(item => item.score), [2, 3]);
});

test('the daily mode is fixed for a UTC day and changes the next day', () => {
  const modes = ['a', 'b', 'c'];
  const first = stats.temporaryDailyMode(new Date('2026-12-14T00:00:00.000Z'), modes);
  assert.equal(stats.temporaryDailyMode(new Date('2026-12-14T23:59:59.999Z'), modes), first);
  assert.equal(stats.temporaryDailyMode(new Date('2026-12-15T00:00:00.000Z'), modes), modes[(modes.indexOf(first) + 1) % 3]);
  assert.ok(TEMP_MODES.includes(stats.temporaryDailyMode(new Date(), TEMP_MODES)));
});

test('the daily streak counts consecutive UTC days and survives until today ends', () => {
  const modes = ['solo', 'boss'];
  const day = date => stats.temporaryDailyMode(new Date(`${date}T00:00:00.000Z`), modes);
  const played = date => match({ mode: day(date), started_at: `${date}T10:00:00.000Z`, finished_at: `${date}T10:05:00.000Z` });
  const now = new Date('2026-12-14T12:00:00.000Z');
  assert.deepEqual(stats.temporaryDailyStatus([], 'Alpha', modes, now), { mode: day('2026-12-14'), done: false, streak: 0 });
  const history = [played('2026-12-12'), played('2026-12-13'), played('2026-12-10')];
  assert.deepEqual(stats.temporaryDailyStatus(history, 'Alpha', modes, now), { mode: day('2026-12-14'), done: false, streak: 2 });
  assert.deepEqual(stats.temporaryDailyStatus([...history, played('2026-12-14')], 'Alpha', modes, now), { mode: day('2026-12-14'), done: true, streak: 3 });
  const wrongMode = match({ mode: day('2026-12-14') === 'solo' ? 'boss' : 'solo' });
  assert.equal(stats.temporaryDailyStatus([wrongMode], 'Alpha', modes, now).done, false);
  assert.equal(stats.temporaryDailyStatus([{ ...played('2026-12-14'), report_ready: false }], 'Alpha', modes, now).done, false);
  assert.equal(stats.temporaryDailyStatus([played('2026-12-14')], 'Beta', modes, now).done, false);
});

test('favorites persist in menu order and ignore unknown or damaged data', () => {
  const modes = ['solo', 'boss', 'swarm'];
  const local = storage();
  assert.deepEqual(stats.readTemporaryFavorites(modes, local), []);
  assert.deepEqual(stats.toggleTemporaryFavorite('swarm', modes, local), ['swarm']);
  assert.deepEqual(stats.toggleTemporaryFavorite('solo', modes, local), ['solo', 'swarm']);
  assert.deepEqual(stats.readTemporaryFavorites(modes, local), ['solo', 'swarm']);
  assert.deepEqual(stats.toggleTemporaryFavorite('swarm', modes, local), ['solo']);
  assert.throws(() => stats.toggleTemporaryFavorite('pvp', modes, local));
  local.setItem(stats.TEMP_FAVORITES_KEY, '{"bad":');
  assert.deepEqual(stats.readTemporaryFavorites(modes, local), []);
  local.setItem(stats.TEMP_FAVORITES_KEY, JSON.stringify(['pvp', 'boss', 5]));
  assert.deepEqual(stats.readTemporaryFavorites(modes, local), ['boss']);
});
