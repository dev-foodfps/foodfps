import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('./adminPanelAccess.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ES2022 } });
const { adminPanelAccess, ownerPanelAccess, simulateAdminAction } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
test('Fake Owner opens imitation owner panel but grants no real admin access', () => {
  assert.equal(ownerPanelAccess(['user', 'fake_owner']), 'fake');
  assert.equal(adminPanelAccess(['fake_owner']), 'none');
  assert.equal(ownerPanelAccess(['admin']), 'none');
  assert.equal(ownerPanelAccess(['owner', 'fake_owner']), 'real');
});
test('Fake Admin opens only the imitation panel', () => {
  assert.equal(adminPanelAccess(['user', 'fake_admin']), 'fake');
});
test('Fake Admin never supplies real admin access', () => {
  for (const roles of [[], ['user'], ['moderator'], ['fake_admin']]) {
    assert.notEqual(adminPanelAccess(roles), 'real');
  }
  assert.equal(adminPanelAccess(['admin']), 'real');
  assert.equal(adminPanelAccess(['owner', 'fake_admin']), 'real');
});
test('Imitation actions only return local success history', () => {
  const history = Object.freeze(['Previous action']);
  assert.deepEqual(simulateAdminAction(history, 'Ban player'), ['Previous action', 'Ban player completed successfully.']);
  assert.deepEqual(history, ['Previous action']);
});
test('Imitation panel has no network, storage, or real admin components', () => {
  const panel = readFileSync(new URL('../components/game/FakeAdminPanel.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(panel, /supabase|fetch\s*\(|localStorage|sessionStorage|functions\.invoke|<AdminPanel|<StaffTalk/);
});