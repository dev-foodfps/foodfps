import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync } from 'node:fs';

const source = ts.transpile(
  readFileSync(new URL('./temporaryCsv.ts', import.meta.url), 'utf8'),
  { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
);
const moduleUnderTest = { exports: {} };
new Function('exports', 'module', source)(moduleUnderTest.exports, moduleUnderTest);
const { dailyTemporaryReports, temporaryCsvFilename, temporaryMatchesCsv } = moduleUnderTest.exports;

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

test('daily filenames use the exact requested date-tempmode.csv format', () => {
  assert.equal(temporaryCsvFilename('2026-12-11'), '2026-12-11-tempmode.csv');
  assert.throws(() => temporaryCsvFilename('12/11/2026'), /Invalid CSV date/);
});

test('reports group finished matches by UTC day, exclude active play, and include today', () => {
  const earlier = {
    ...finished,
    id: '9c70f1b0-6a3a-4ad0-9de0-6c0c416c5a22',
    finished_at: '2026-12-10T23:59:59.000Z',
  };
  const active = { ...finished, id: 'ac70f1b0-6a3a-4ad0-9de0-6c0c416c5a33', report_ready: false };
  const reports = dailyTemporaryReports([finished, earlier, active], new Date('2026-12-12T08:00:00.000Z'));

  assert.deepEqual(reports.map(report => [report.filename, report.matches.length]), [
    ['2026-12-12-tempmode.csv', 0],
    ['2026-12-11-tempmode.csv', 1],
    ['2026-12-10-tempmode.csv', 1],
  ]);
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
