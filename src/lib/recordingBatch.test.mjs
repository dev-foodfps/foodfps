import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { takeRecordingBatch } = createRequire(import.meta.url)('./recordingBatch.ts');

test('recording retains the full chronological canvas timeline across flushes', () => {
  const checkpoint = { type: 2, timestamp: 1 };
  const frames = Array.from({ length: 600 }, (_, i) => ({ type: 3, timestamp: i + 2 }));
  const buffer = [checkpoint, ...frames];
  const first = takeRecordingBatch(buffer);
  assert.equal(first.length, 601);
  assert.equal(first[0], checkpoint);
  assert.equal(first.at(-1).timestamp, 601);
  assert.equal(buffer.length, 0);
  buffer.push({ type: 2, timestamp: 602 }, { type: 3, timestamp: 603 });
  assert.deepEqual(takeRecordingBatch(buffer).map(e => e.timestamp), [602, 603]);
});