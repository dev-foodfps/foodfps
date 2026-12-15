import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isDebugPassword } from './debugPassword.ts';

const current = /^VITE_DEBUG_PANEL_PASSWORD="?([^"\n]*)"?$/m.exec(readFileSync(new URL('../../.env', import.meta.url), 'utf8'))?.[1];

test('the existing debug password still unlocks the panel', { skip: !current }, async () => {
  assert.equal(await isDebugPassword(current), true);
});

test('wrong, empty and oversized entries are refused', async () => {
  assert.equal(await isDebugPassword('wrong-password'), false);
  assert.equal(await isDebugPassword(''), false);
  assert.equal(await isDebugPassword('a'.repeat(201)), false);
  if (current) assert.equal(await isDebugPassword(current + ' '), false);
});

test('no panel reads a password from the browser build settings', () => {
  for (const file of ['../components/game/DebugPanel.tsx', '../components/game/ServicePanel.tsx', './debugPassword.ts', '../vite-env.d.ts']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.equal(/VITE_(DEBUG|SERVICE)_PANEL_PASSWORD/.test(source), false, file);
    if (current) assert.equal(source.includes(current), false, file);
  }
});
