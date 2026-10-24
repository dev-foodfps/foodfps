import { test } from "node:test";
import assert from "node:assert/strict";
import { shooterGunPrice, canAfford } from "./pricing.ts";

test("common and uncommon guns cost coins", () => {
  assert.deepEqual(shooterGunPrice({ rarity: "common" }), { currency: "coins", price: 150 });
  assert.equal(shooterGunPrice({ rarity: "uncommon" }).currency, "coins");
});
test("rare and epic guns cost gems", () => {
  assert.equal(shooterGunPrice({ rarity: "rare" }).currency, "gems");
  assert.equal(shooterGunPrice({ rarity: "epic" }).currency, "gems");
});
test("legendary and above cost gold", () => {
  for (const r of ["legendary", "mythic", "exotic", "godly"]) assert.equal(shooterGunPrice({ rarity: r }).currency, "gold");
});
test("owner-only guns are never for sale", () => {
  assert.equal(shooterGunPrice({ rarity: "owner", ownerOnly: true }), null);
  assert.equal(shooterGunPrice({ rarity: "godly", ownerOnly: true }), null);
});
test("cannot afford with too little of the right currency", () => {
  assert.equal(canAfford({ coins: 0, gems: 999, gold: 999 }, { rarity: "common" }), false);
  assert.equal(canAfford({ coins: 150, gems: 0, gold: 0 }, { rarity: "common" }), true);
});
