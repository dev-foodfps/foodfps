import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync } from 'node:fs';

const source = ts.transpile(readFileSync(new URL('../../supabase/functions/_shared/temporarySlack.ts', import.meta.url), 'utf8'), { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 });
const { temporarySlackMessage } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const message = temporarySlackMessage({ id: crypto.randomUUID(), username: '<!everyone> & <Player>', mode: 'solo', score: 42, kills: 4, deaths: 1, started_at: '2026-12-10T16:00:00.000Z', finished_at: '2026-12-10T16:05:00.000Z' });

test('Slack reports require manual review and never claim an account update', () => {
  assert.match(message, /UNVERIFIED, manual review required/);
  assert.match(message, /Score: 42 · Kills: 4 · Deaths: 1/);
  assert.match(message, /No account score was changed automatically/);
});

test('player names cannot inject Slack mentions or formatting', () => {
  assert.doesNotMatch(message, /<!everyone>/);
  assert.match(message, /&lt;!everyone&gt; &amp; &lt;Player&gt;/);
});
