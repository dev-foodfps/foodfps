import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const module = { exports: {} };
new Function('exports', ts.transpile(readFileSync(new URL('./redeemCode.ts', import.meta.url), 'utf8'), { module: ts.ModuleKind.CommonJS }))(module.exports);
const { generateRedeemCode } = module.exports;

test('reward codes keep eight characters and reject biased random bytes', () => {
  const random = { getRandomValues: bytes => { bytes.set([252, 253, 254, 255, 0, 25, 26, 35, 36, 71, 1, 27, 0, 0, 0, 0]); return bytes; } };
  assert.equal(generateRedeemCode(random), 'AZ09A9B1');
});

test('reward codes use the secure generator, never Math.random', () => {
  const original = Math.random;
  Math.random = () => { throw new Error('Math.random must not be used'); };
  try { assert.match(generateRedeemCode(globalThis.crypto), /^[A-Z0-9]{8}$/); } finally { Math.random = original; }
  assert.equal(readFileSync(new URL('../components/game/RedeemCodesPanel.tsx', import.meta.url), 'utf8').includes('Math.random'), false);
});
