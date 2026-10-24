import { test } from "node:test";
import assert from "node:assert/strict";
import { setLiveEventRows, isLiveEventActive, liveAbuseEvents, liveEffects, enemyScale } from "./liveEvents.ts";

const row = (id, enabled, s = "2026-10-24T00:00:00-07:00", e = "2026-11-06T00:00:00-08:00") => ({ id, enabled, starts_at: s, ends_at: e });

test("event is active only inside its start/end window", () => {
  setLiveEventRows([row("anniversary", true)]);
  assert.equal(isLiveEventActive("anniversary", Date.parse("2026-10-23T23:59:59-07:00")), false);
  assert.equal(isLiveEventActive("anniversary", Date.parse("2026-10-24T00:00:00-07:00")), true);
  assert.equal(isLiveEventActive("anniversary", Date.parse("2026-11-06T00:00:00-08:00")), false);
});
test("turning the toggle off disables the event even inside the window", () => {
  setLiveEventRows([row("anniversary", false)]);
  assert.equal(isLiveEventActive("anniversary", Date.parse("2026-10-30T12:00:00Z")), false);
  assert.deepEqual(liveAbuseEvents(Date.parse("2026-10-30T12:00:00Z")), []);
});
test("empty times mean open-ended", () => {
  setLiveEventRows([row("confetti_party", true, null, null)]);
  assert.equal(isLiveEventActive("confetti_party"), true);
});
test("anniversary gives godmode and all weapons but never the rainbow", () => {
  setLiveEventRows([row("anniversary", true)]);
  const types = liveAbuseEvents(Date.parse("2026-10-30T12:00:00Z")).map(e => e.event_type);
  assert.ok(types.includes("godmode")); assert.ok(types.includes("all_weapons")); assert.ok(!types.includes("ultimate"));
});
test("double score adds score_2x; giant enemies are 1.8x", () => {
  setLiveEventRows([row("double_score", true, null, null), row("giant_enemies", true, null, null)]);
  assert.deepEqual(liveAbuseEvents().map(e => e.event_type), ["score_2x"]);
  assert.equal(enemyScale(liveEffects()), 1.8);
});
test("super weapons: 3x damage, 2x fire speed, 2x gun magazine, melee ammo unchanged", async () => {
  const { applyWeaponBuff } = await import("./liveEvents.ts");
  const pistol = { damage: 40, fireRate: 0.18, ammo: 10, maxAmmo: 10, spread: 10, isMelee: false };
  setLiveEventRows([]);
  assert.deepEqual(applyWeaponBuff(pistol), pistol);
  setLiveEventRows([row("weapon_buff", true, null, null)]);
  assert.deepEqual(applyWeaponBuff(pistol), { damage: 120, fireRate: 0.09, ammo: 20, maxAmmo: 20, spread: 5, isMelee: false });
  assert.equal(applyWeaponBuff({ damage: 80, fireRate: 0.4, ammo: 999, maxAmmo: 999, spread: 0, isMelee: true }).ammo, 999);
});
test("new events: triple score adds score_3x; solo effects switch on", async () => {
  setLiveEventRows(["triple_score","infinite_ammo","health_regen","slow_enemies","extra_pickups"].map(id => row(id, true, null, null)));
  assert.deepEqual(liveAbuseEvents().map(e => e.event_type), ["score_3x"]);
  const fx = liveEffects();
  assert.ok(fx.infiniteAmmo && fx.healthRegen && fx.slowEnemies && fx.extraPickups && fx.tripleScore);
  const { getScoreMultiplier } = await import("./scoreEvent.ts");
  const far = new Date(Date.now() + 3600e3).toISOString();
  assert.equal(getScoreMultiplier([{ event_type: "score_3x", expires_at: far }, { event_type: "score_2x", expires_at: far }]), 6);
});
