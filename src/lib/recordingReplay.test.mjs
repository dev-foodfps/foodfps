import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { recordingReplayOptions, recordingWebGLContextOptions } = createRequire(import.meta.url)('./recordingReplay.ts');

test('canvas gameplay playback is enabled on the real replay DOM', () => {
  assert.equal(recordingReplayOptions.UNSAFE_replayCanvas, true);
  assert.equal(recordingReplayOptions.useVirtualDom, false);
});

test('WebGL game frames survive between rendering and recording capture', () => {
  assert.equal(recordingWebGLContextOptions.preserveDrawingBuffer, true);
});