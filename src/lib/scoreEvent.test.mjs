import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { SCORE_100X_EVENT, SCORE_100X_MULTIPLIER, getScoreMultiplier, applyScoreEvent } =
  require("./scoreEvent.ts");

const future = new Date(Date.now() + 60_000).toISOString();
const past = new Date(Date.now() - 60_000).toISOString();

test("multiplier is 1 with no events", () => {
  assert.equal(getScoreMultiplier([]), 1);
  assert.equal(getScoreMultiplier(undefined), 1);
  assert.equal(applyScoreEvent(250, []), 250);
});

test("active score_100x event multiplies score by 100", () => {
  const events = [{ event_type: SCORE_100X_EVENT, expires_at: future }];
  assert.equal(getScoreMultiplier(events), SCORE_100X_MULTIPLIER);
  assert.equal(applyScoreEvent(250, events), 25000);
});

test("expired score_100x event does not multiply", () => {
  const events = [{ event_type: SCORE_100X_EVENT, expires_at: past }];
  assert.equal(getScoreMultiplier(events), 1);
  assert.equal(applyScoreEvent(250, events), 250);
});

test("other events do not affect the score multiplier", () => {
  const events = [{ event_type: "godmode", expires_at: future }];
  assert.equal(getScoreMultiplier(events), 1);
});
