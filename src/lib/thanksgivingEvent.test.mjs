import { test } from "node:test";
import assert from "node:assert/strict";
import { LIVE_EVENTS, liveEffects, setLiveEventRows, isLiveEventActive } from "./liveEvents.ts";

test("thanksgiving event is defined with a banner", () => {
  const ev = LIVE_EVENTS.find(e => e.id === "thanksgiving");
  assert.ok(ev, "thanksgiving event must exist");
  assert.equal(ev.banner, "Happy Thanksgiving!");
});

test("thanksgiving effect is off by default and on when enabled within window", () => {
  setLiveEventRows([]);
  assert.equal(liveEffects().thanksgiving, false);
  setLiveEventRows([{ id: "thanksgiving", enabled: true, starts_at: null, ends_at: null }]);
  assert.equal(liveEffects().thanksgiving, true);
  assert.ok(isLiveEventActive("thanksgiving"));
});

test("thanksgiving respects start/end window", () => {
  const now = Date.now();
  setLiveEventRows([{ id: "thanksgiving", enabled: true, starts_at: new Date(now + 3600_000).toISOString(), ends_at: null }]);
  assert.equal(liveEffects().thanksgiving, false);
  setLiveEventRows([{ id: "thanksgiving", enabled: true, starts_at: null, ends_at: new Date(now - 1000).toISOString() }]);
  assert.equal(liveEffects().thanksgiving, false);
  setLiveEventRows([]);
});
