import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const source = ts.transpile(
  readFileSync(new URL('./temporaryCsv.ts', import.meta.url), 'utf8'),
  { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
);
const moduleUnderTest = { exports: {} };
new Function('require', 'exports', 'module', source)(require, moduleUnderTest.exports, moduleUnderTest);
const {
  buildTemporaryCsvFiles,
  getTemporaryCsvFile,
  parseTemporaryCsvPath,
  readTemporaryCsvFiles,
  saveTemporaryCsvFiles,
  temporaryCsvPath,
  temporaryMatchesCsv,
  temporaryPlayerCsvFilename,
  temporaryCsvIndex,
  isTemporaryCsvPath,
} = moduleUnderTest.exports;

const storage = () => {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
};
const finished = {
  id: '7c70f1b0-6a3a-4ad0-9de0-6c0c416c5a11',
  username: 'TestPlayer',
  mode: 'solo',
  score: 25,
  kills: 2,
  deaths: 1,
  started_at: '2026-12-11T01:00:00.000Z',
  finished_at: '2026-12-11T01:05:00.000Z',
  report_ready: true,
};

test('per-player filenames and direct paths use date-tempmode-username.csv', () => {
  assert.equal(temporaryPlayerCsvFilename('2026-12-11', 'TestPlayer'), '2026-12-11-tempmode-TestPlayer.csv');
  assert.equal(temporaryCsvPath('2026-12-11', 'Other Player'), '/2026-12-11-tempmode-Other%20Player.csv');
  assert.deepEqual(parseTemporaryCsvPath('/2026-12-11-tempmode-Other%20Player.csv'), { date: '2026-12-11', username: 'Other Player' });
  assert.equal(parseTemporaryCsvPath('/2026-12-11-tempmode.csv'), null);
  assert.throws(() => temporaryPlayerCsvFilename('12/11/2026', 'TestPlayer'), /Invalid CSV date/);
});

test('saved CSV files separate players and UTC days and exclude active matches', () => {
  const otherPlayer = { ...finished, id: '9c70f1b0-6a3a-4ad0-9de0-6c0c416c5a22', username: 'OtherPlayer', score: 40 };
  const earlier = { ...finished, id: 'ac70f1b0-6a3a-4ad0-9de0-6c0c416c5a33', finished_at: '2026-12-10T23:59:59.000Z' };
  const active = { ...finished, id: 'bc70f1b0-6a3a-4ad0-9de0-6c0c416c5a44', report_ready: false };
  const files = buildTemporaryCsvFiles([finished, otherPlayer, earlier, active], new Date('2026-12-12T08:00:00.000Z'));

  assert.deepEqual(files.map(file => [file.filename, file.match_count, file.total_score]), [
    ['2026-12-11-tempmode-OtherPlayer.csv', 1, 40],
    ['2026-12-11-tempmode-TestPlayer.csv', 1, 25],
    ['2026-12-10-tempmode-TestPlayer.csv', 1, 25],
  ]);
});

test('CSV files persist on device and any saved player can be read by date and name', () => {
  const local = storage();
  const otherPlayer = { ...finished, id: '9c70f1b0-6a3a-4ad0-9de0-6c0c416c5a22', username: 'OtherPlayer', score: 40 };
  saveTemporaryCsvFiles([finished, otherPlayer], local, new Date('2026-12-11T02:00:00.000Z'));

  assert.equal(readTemporaryCsvFiles(local).length, 2);
  assert.equal(getTemporaryCsvFile('2026-12-11', 'OtherPlayer', local).total_score, 40);
  assert.ok(getTemporaryCsvFile('2026-12-11', 'TestPlayer', local).csv.includes('"25","2","1"'));
  assert.equal(getTemporaryCsvFile('2026-12-11', 'UnknownPlayer', local), null);
});

test('CSV contains every result needed for manual review and excludes active matches', () => {
  const csv = temporaryMatchesCsv([finished, { ...finished, report_ready: false }]);
  const lines = csv.trimEnd().split('\r\n');
  assert.equal(lines.length, 2);
  assert.equal(lines[0], '"match_id","username","mode","score","kills","deaths","started_at","finished_at","review_status"');
  assert.ok(lines[1].includes('"TestPlayer","solo","25","2","1"'));
  assert.ok(lines[1].endsWith('"unverified_manual_review"'));
});

test('CSV quotes multiline names and neutralizes spreadsheet formulas', () => {
  const csv = temporaryMatchesCsv([{ ...finished, username: '=HYPERLINK("bad")\r\nNext, "Player"' }]);
  assert.ok(csv.includes('"\'=HYPERLINK(""bad"")\r\nNext, ""Player"""'));
  assert.ok(!csv.includes('"=HYPERLINK'));
});

test('/tempmode.csv indexes every saved player with location, UTC dates, times and totals', () => {
  const files = buildTemporaryCsvFiles([finished, { ...finished, username: 'Other Player', score: 40 }], new Date('2026-12-12T06:41:00.000Z'));
  const csv = temporaryCsvIndex(files);
  assert.equal(isTemporaryCsvPath('/tempmode.csv'), true);
  assert.equal(csv.trimEnd().split('\r\n').length, 3);
  assert.ok(csv.includes('"https://foodfps.com/2026-12-11-tempmode-Other%20Player.csv"'));
  assert.ok(csv.includes('"2026-12-11","2026-12-11T01:00:00.000Z","2026-12-11T01:05:00.000Z","2026-12-12T06:41:00.000Z","1","40"'));
  assert.ok(csv.includes('"unverified_manual_review","this_browser_only"'));
  assert.equal(temporaryCsvIndex([]).trimEnd().split('\r\n').length, 1);
});

test('viewing reports preserves their last update time until match data changes', () => {
  const local = storage();
  saveTemporaryCsvFiles([finished], local, new Date('2026-12-11T02:00:00.000Z'));
  const unchanged = saveTemporaryCsvFiles([finished], local, new Date('2026-12-12T06:41:00.000Z'));
  assert.equal(unchanged[0].updated_at, '2026-12-11T02:00:00.000Z');
  const changed = saveTemporaryCsvFiles([{ ...finished, score: 30 }], local, new Date('2026-12-12T06:42:00.000Z'));
  assert.equal(changed[0].updated_at, '2026-12-12T06:42:00.000Z');
});
