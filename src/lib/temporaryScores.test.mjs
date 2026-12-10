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
const scores = load('./temporaryScores.ts');
const storage = () => {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
};
const match = mode => {
  const now = new Date().toISOString();
  return { id: crypto.randomUUID(), username: 'TestPlayer', mode, score: 25, kills: 2, deaths: 1, started_at: now, finished_at: now, report_ready: true };
};

test('every temporary menu mode validates, while multiplayer routes are excluded', () => {
  assert.equal(scores.TEMP_MODES.length, 40);
  for (const mode of scores.TEMP_MODES) assert.equal(scores.temporaryMatchSchema.parse(match(mode)).mode, mode);
  for (const mode of ['pvp', 'host', 'join', 'timed-host', 'timed-join']) assert.equal(scores.TEMP_MODES.includes(mode), false);
  assert.throws(() => scores.temporaryMatchSchema.parse(match('pvp')));
});

test('active matches stay local and only finished matches join the Slack queue', () => {
  const local = storage();
  const value = { ...match('solo'), report_ready: false };
  scores.saveTemporaryMatch(value, local);
  assert.equal(scores.pendingTemporaryMatches(local).length, 0);
  scores.saveTemporaryMatch({ ...value, report_ready: true }, local);
  assert.deepEqual(scores.pendingTemporaryMatches(local).map(item => item.id), [value.id]);
});

test('a Slack acknowledgement is durable and reported results cannot change', () => {
  const local = storage();
  const value = match('basketball');
  scores.saveTemporaryMatch(value, local);
  scores.markTemporaryMatchReported(value.id, new Date().toISOString(), local);
  assert.equal(scores.pendingTemporaryMatches(local).length, 0);
  assert.ok(scores.readTemporaryMatches(local)[0].reported_at);
  assert.throws(() => scores.saveTemporaryMatch({ ...value, score: 100000 }, local), /cannot be changed/);
});

test('checkpoints are monotonic and match identity cannot be reused', () => {
  const local = storage();
  const value = { ...match('survival'), report_ready: false };
  scores.saveTemporaryMatch(value, local);
  scores.saveTemporaryMatch({ ...value, score: 2, kills: 0, deaths: 0 }, local);
  assert.equal(scores.readTemporaryMatches(local)[0].score, 25);
  assert.throws(() => scores.saveTemporaryMatch({ ...value, username: 'SomeoneElse' }, local), /identity changed/);
});
