import { test } from "node:test";
import assert from "node:assert/strict";
import { AutoClickerDetector } from "./autoClicker.ts";
import { hasAutoClickRhythm, AUTO_CLICKER_BAN_DAYS } from "../../supabase/functions/_shared/autoClicker.ts";
import { flagsFor } from "../../supabase/functions/sus-review/rules.ts";
import { inputFlags } from "./susRules.ts";

const run = (gaps) => { const d = new AutoClickerDetector(); let t = 0, v = null; for (const g of gaps) { t += g; v = d.click(t) || v; } return v; };

test("perfectly timed 20 clicks/s is flagged as an auto clicker", () => {
  assert.equal(run(Array(25).fill(50)), "rhythm");
});
test("human fast clicking (10 cps with normal jitter) is not flagged", () => {
  const gaps = Array.from({ length: 60 }, (_, i) => [80, 120, 95, 140, 70, 110][i % 6]);
  assert.equal(run(gaps), null);
});
test("speed alone with irregular timing is not flagged", () => {
  const gaps = Array.from({ length: 26 }, (_, i) => (i % 2 ? 30 : 45));
  assert.equal(run(gaps), null);
});
test("exactly 15 CPS is not above the threshold", () => {
  assert.equal(hasAutoClickRhythm(Array.from({ length: 21 }, (_, i) => i * (1000 / 15))), false);
});
test("steady 16 CPS exceeds the requested 15 CPS threshold", () => {
  assert.equal(run(Array(21).fill(62.5)), "rhythm");
});
test("near-constant 20 CPS with 4% variation qualifies", () => {
  assert.equal(run(Array.from({ length: 21 }, (_, i) => i % 2 ? 48 : 52)), "rhythm");
});
test("constant clicking below 15 CPS does not qualify", () => {
  assert.equal(run(Array(40).fill(70)), null);
});
test("timing needs 20 intervals before a decision", () => {
  assert.equal(run(Array(20).fill(50)), null);
});
test("duplicate and invalid timestamps do not qualify", () => {
  assert.equal(hasAutoClickRhythm(Array(21).fill(0)), false);
  assert.equal(hasAutoClickRhythm(Array(21).fill(NaN)), false);
});
test("browser and server use identical click thresholds", () => {
  for (const gap of [50, 62.5, 1000 / 15, 70]) {
    const events = Array.from({ length: 21 }, (_, i) => ({ kind: "click", t: i * gap }));
    assert.deepEqual(flagsFor(events), inputFlags(events));
    assert.equal(flagsFor(events).length, gap < 1000 / 15 ? 1 : 0);
  }
});
test("the requested ban duration is 14 days (336 hours)", () => {
  assert.equal(AUTO_CLICKER_BAN_DAYS, 14);
  assert.equal(AUTO_CLICKER_BAN_DAYS * 24, 336);
});
test("slow steady clicking (2 per second) is not flagged", () => {
  assert.equal(run(Array(40).fill(500)), null);
});
test("after a detection there is a 30 second cooldown", () => {
  const d = new AutoClickerDetector(); let t = 0, hits = 0;
  for (let i = 0; i < 200; i++) { t += 50; if (d.click(t)) hits++; } // 10 seconds of macro
  assert.equal(hits, 1);
});
