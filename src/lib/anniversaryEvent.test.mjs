import { test } from "node:test";
import assert from "node:assert/strict";
import { isAnniversaryActive, anniversaryAbuseEvents } from "./anniversaryEvent.ts";

test("event starts Oct 24 2026 at midnight Los Angeles time", () => {
  assert.equal(isAnniversaryActive(Date.parse("2026-10-23T23:59:59-07:00")), false);
  assert.equal(isAnniversaryActive(Date.parse("2026-10-24T00:00:00-07:00")), true);
});
test("event runs through the end of Nov 5 2026", () => {
  assert.equal(isAnniversaryActive(Date.parse("2026-11-05T23:59:59-08:00")), true);
  assert.equal(isAnniversaryActive(Date.parse("2026-11-06T00:00:00-08:00")), false);
});
test("active event gives godmode and all weapons but never the rainbow", () => {
  const types = anniversaryAbuseEvents(Date.parse("2026-10-30T12:00:00Z")).map(e => e.event_type);
  assert.ok(types.includes("godmode")); assert.ok(types.includes("all_weapons"));
  assert.ok(!types.includes("ultimate"));
  assert.deepEqual(anniversaryAbuseEvents(Date.parse("2026-12-01T00:00:00Z")), []);
});
