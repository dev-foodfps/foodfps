import { test } from "node:test";
import assert from "node:assert/strict";
import { AutoClickerDetector } from "./autoClicker.ts";

const run = (gaps) => { const d = new AutoClickerDetector(); let t = 0, v = null; for (const g of gaps) { t += g; v = d.click(t) || v; } return v; };

test("perfectly timed 20 clicks/s is flagged as an auto clicker", () => {
  assert.equal(run(Array(25).fill(50)), "rhythm");
});
test("human fast clicking (10 cps with normal jitter) is not flagged", () => {
  const gaps = Array.from({ length: 60 }, (_, i) => [80, 120, 95, 140, 70, 110][i % 6]);
  assert.equal(run(gaps), null);
});
test("25 clicks inside one second is flagged even with jitter", () => {
  const gaps = Array.from({ length: 26 }, (_, i) => (i % 2 ? 30 : 45));
  assert.ok(run(gaps));
});
test("slow steady clicking (2 per second) is not flagged", () => {
  assert.equal(run(Array(40).fill(500)), null);
});
test("after a detection there is a 30 second cooldown", () => {
  const d = new AutoClickerDetector(); let t = 0, hits = 0;
  for (let i = 0; i < 200; i++) { t += 50; if (d.click(t)) hits++; } // 10 seconds of macro
  assert.equal(hits, 1);
});
