import { test } from "node:test";
import assert from "node:assert/strict";
import { PITCH_WORKLET_SOURCE, ttsPitchFor, clampPitch } from "./voiceChanger.ts";
import { normalizeTargets, isTargeted, allowTts } from "./toAllRules.ts";

const loadProcessor = () => {
  let Cls;
  const fn = new Function("AudioWorkletProcessor", "registerProcessor", PITCH_WORKLET_SOURCE);
  fn(class { constructor() { this.port = {}; } }, (_n, c) => { Cls = c; });
  return new Cls();
};

// Run a sine through the shifter and measure output frequency via zero crossings.
const measure = (ratio, freq = 220, sr = 48000) => {
  const p = loadProcessor();
  p.port.onmessage({ data: ratio });
  const total = sr, block = 128, out = [];
  for (let s = 0; s < total; s += block) {
    const inp = new Float32Array(block), o = new Float32Array(block);
    for (let k = 0; k < block; k++) inp[k] = Math.sin(2 * Math.PI * freq * (s + k) / sr);
    p.process([[inp]], [[o]]);
    out.push(...o);
  }
  const tail = out.slice(sr / 4);
  let crossings = 0;
  for (let i = 1; i < tail.length; i++) if (tail[i - 1] <= 0 && tail[i] > 0) crossings++;
  return crossings / (tail.length / sr);
};

test("normal voice passes through unchanged", () => { assert.ok(Math.abs(measure(1) - 220) < 3); });
test("deep preset lowers the pitch", () => { const f = measure(0.55); assert.ok(Math.abs(f - 121) < 10, `got ${f}`); });
test("squeaky preset raises the pitch", () => { const f = measure(1.9); assert.ok(Math.abs(f - 418) < 20, `got ${f}`); });
test("pitch is clamped to 0.5–2", () => { assert.equal(clampPitch(5), 2); assert.equal(clampPitch(0.1), 0.5); assert.equal(clampPitch(NaN), 1); });
test("tts pitch: normal=1, deepest=0, squeakiest=2", () => { assert.equal(ttsPitchFor(1), 1); assert.equal(ttsPitchFor(0.5), 0); assert.equal(ttsPitchFor(2), 2); });
test("everyone is targeted when no names are given", () => { assert.equal(normalizeTargets(" , "), null); assert.ok(isTargeted(null, "anyone")); });
test("specific people only", () => {
  const t = normalizeTargets("Bob, alice ,bob");
  assert.deepEqual(t, ["bob", "alice"]);
  assert.ok(isTargeted(t, "BOB")); assert.ok(!isTargeted(t, "carl"));
});
test("tts limited to 5 per 10 seconds", () => {
  const h = [];
  for (let i = 0; i < 5; i++) assert.ok(allowTts(h, i));
  assert.ok(!allowTts(h, 9999));
  assert.ok(allowTts(h, 10000));
});
