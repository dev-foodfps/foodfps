import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const module = { exports: {} };
new Function('exports', ts.transpile(readFileSync(new URL('./classJoinCode.ts', import.meta.url), 'utf8'), { module: ts.ModuleKind.CommonJS }))(module.exports);
const { generateClassJoinCode } = module.exports;

test('class join codes keep six characters and reject biased random bytes', () => {
  const random = { getRandomValues: bytes => { bytes.set([252, 253, 254, 255, 0, 25, 26, 35, 36, 71, 0, 0, 0, 0, 0, 0]); return bytes; } };
  assert.equal(generateClassJoinCode(random), 'AZ09A9');
});

test('class join codes use cryptographically secure randomness', () => {
  const code = generateClassJoinCode(globalThis.crypto);
  assert.match(code, /^[A-Z0-9]{6}$/);
});