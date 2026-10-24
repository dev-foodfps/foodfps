import { test } from "node:test";
import assert from "node:assert/strict";
import { applyShot, applyMove, newPlayer, respawn, resolvePvpGun } from "./authority.ts";

const setup = () => {
  const m = new Map();
  m.set("a", newPlayer("a", "A", 0));
  m.set("b", newPlayer("b", "B", 0));
  m.get("b").x = 10;
  return m;
};

test("host applies catalog damage, not client damage", () => {
  const m = setup();
  const r = applyShot(m, { shooterId: "a", targetId: "b", gunId: "pistol_basic", at: 0 }, 10000);
  assert.deepEqual(r, { ok: true, damage: 12, killed: false });
  assert.equal(m.get("b").hp, 88);
});
test("shots faster than the gun's fire rate are rejected", () => {
  const m = setup();
  applyShot(m, { shooterId: "a", targetId: "b", gunId: "pistol_basic" }, 10000);
  const r = applyShot(m, { shooterId: "a", targetId: "b", gunId: "pistol_basic" }, 10100); // pistol = 2/s => 500ms
  assert.equal(r.reason, "too_fast");
  assert.equal(m.get("b").hp, 88);
});
test("shots beyond range are rejected", () => {
  const m = setup();
  m.get("b").x = 500;
  assert.equal(applyShot(m, { shooterId: "a", targetId: "b", gunId: "pistol_basic" }, 10000).reason, "out_of_range");
});
test("owner-only and unknown guns are rejected", () => {
  const m = setup();
  assert.equal(applyShot(m, { shooterId: "a", targetId: "b", gunId: "nope" }, 10000).reason, "bad_gun");
});
test("respawn immunity blocks damage for 5 seconds", () => {
  const m = setup();
  const r = applyShot(m, { shooterId: "a", targetId: "b", gunId: "pistol_basic" }, 4000);
  assert.equal(r.damage, 0);
  assert.equal(m.get("b").hp, 100);
});
test("teleport moves are rejected", () => {
  const p = newPlayer("a", "A", 0);
  assert.equal(applyMove(p, 1000, 1, 0, 1000), false);
  assert.equal(applyMove(p, 5, 1, 0, 1000), true);
});

test("default rifle does 1 damage and owner-only guns are refused", () => {
  const m = setup();
  assert.deepEqual(applyShot(m, { shooterId: "a", targetId: "b", gunId: "default_rifle" }, 10000), { ok: true, damage: 1, killed: false });
  assert.equal(resolvePvpGun("glock_owner"), null);
});
test("respawn only after 2 seconds dead, at full health", () => {
  const p = newPlayer("a", "A", 0); p.hp = 0; p.alive = false; p.diedAt = 10000;
  assert.equal(respawn(p, 11000), false);
  assert.equal(respawn(p, 12000), true);
  assert.equal(p.hp, 100); assert.equal(p.alive, true);
  assert.equal(respawn(p, 13000), false);
});
