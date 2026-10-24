import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("./weaponCompatibility.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const module = { exports: {} };
new Function("exports", "module", js)(module.exports, module);
const { toFoodWeapon, toShooterWeapon, shooterWeaponKey, canManageShooter, canEquipShooterWeapon } = module.exports;
const gun = { id: "minigun", name: "Minigun", damage: 10, fireRate: 35, ammoCapacity: 150, reloadTime: 5, color: "test", rarity: "legendary", icon: "gun" };

test("Shooter1 guns do not collide with FoodFPS weapon IDs", () => {
  assert.equal(shooterWeaponKey("minigun"), "shooter1:minigun");
  assert.notEqual(shooterWeaponKey("minigun"), "minigun");
});
test("weapon conversion preserves damage, magazine and timing in both directions", () => {
  const food = toFoodWeapon(gun);
  assert.equal(food.fireRate, 1 / 35);
  assert.equal(food.damage, 10);
  assert.equal(food.maxAmmo, 150);
  const restored = toShooterWeapon("shooter1:minigun", food);
  assert.equal(restored.fireRate, 35);
  assert.equal(restored.ammoCapacity, 150);
  assert.equal(restored.reloadTime, 5);
});
test("only FoodFPS admins and owners manage Shooter1", () => {
  for (const role of ["user", "beta_tester", "moderator", "teacher", "creator", "admin_level_1"]) assert.equal(canManageShooter(role), false);
  assert.equal(canManageShooter("admin"), true);
  assert.equal(canManageShooter("owner"), true);
});
test("owner-exclusive Shooter1 guns stay owner-exclusive", () => {
  const exclusive = { ...gun, ownerOnly: true };
  assert.equal(canEquipShooterWeapon(exclusive, "admin"), false);
  assert.equal(canEquipShooterWeapon(exclusive, "owner"), true);
  assert.equal(canEquipShooterWeapon(gun, "user"), true);
  const restored = toShooterWeapon("shooter1:exclusive", toFoodWeapon(exclusive));
  assert.equal(restored.ownerOnly, true);
  assert.equal(canEquipShooterWeapon(restored, "admin"), false);
});
test("FoodFPS admin gun retains admin and owner access in Shooter1", () => {
  const converted = toShooterWeapon("admin_gun", toFoodWeapon(gun));
  assert.equal(canEquipShooterWeapon(converted, "user"), false);
  assert.equal(canEquipShooterWeapon(converted, "admin"), true);
  assert.equal(canEquipShooterWeapon(converted, "owner"), true);
});
test("unsupported melee weapons are not silently converted into guns", () => {
  assert.equal(toShooterWeapon("sword", { ...toFoodWeapon(gun), isMelee: true }), null);
});