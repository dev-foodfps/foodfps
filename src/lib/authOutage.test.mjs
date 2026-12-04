import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync } from 'node:fs';
const source = ts.transpile(readFileSync(new URL('../../supabase/functions/_shared/authOutageRules.ts', import.meta.url), 'utf8'), { module: ts.ModuleKind.ES2022 });
const { authServiceHealthy, canControlOutage, requiresTemporaryMode } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
test('successful health responses mean available, 503 does not', () => {
  assert.equal(authServiceHealthy(200), true);
  assert.equal(authServiceHealthy(503), false);
  assert.equal(authServiceHealthy(401), false);
});
test('an outage blocks normal sign-in without a manual toggle', () => {
  assert.equal(requiresTemporaryMode({ auth_down: true, forced_temporary: false }), true);
  assert.equal(requiresTemporaryMode({ auth_down: false, forced_temporary: false }), false);
});
test('manual temporary mode blocks sign-in while auth is healthy', () => {
  assert.equal(requiresTemporaryMode({ auth_down: false, forced_temporary: true }), true);
});
test('control needs a verified password or a real Owner', () => {
  assert.equal(canControlOutage(false, false), false);
  assert.equal(canControlOutage(true, false), true);
  assert.equal(canControlOutage(false, true), true);
});