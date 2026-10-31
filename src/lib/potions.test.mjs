import { expect, test } from "bun:test";
import { canTryPotions, emptyPotionTimers, potionActive, potionDamage, potionHeal, canCraftPotion } from "./potions.ts";
test("Potions is restricted to Beta Tester and higher real ranks", () => {
  expect(canTryPotions(["user"], false)).toBe(false);
  expect(canTryPotions(["fake_admin", "fake_owner"], false)).toBe(false);
  expect(canTryPotions([], true)).toBe(true);
  for (const role of ["moderator", "teacher", "admin", "owner"]) expect(canTryPotions([role], false)).toBe(true);
});
test("invisibility expires after 12 seconds", () => {
  const t = { ...emptyPotionTimers(), invisibility: 12 };
  expect(potionActive(t, "invisibility", 11.9)).toBe(true);
  expect(potionActive(t, "invisibility", 12)).toBe(false);
});
test("strength triples emission damage without changing existing shots", () => {
  const t = { ...emptyPotionTimers(), strength: 15 };
  const emitted = potionDamage(40, t, 1);
  expect(emitted).toBe(120);
  expect(potionDamage(40, t, 15)).toBe(40);
  expect(emitted).toBe(120);
});
test("regeneration heals 5 HP per second, never revives or overheals", () => {
  const t = { ...emptyPotionTimers(), regeneration: 20 };
  expect(potionHeal(50, 100, 1, t, 1)).toBe(55);
  expect(potionHeal(99, 100, 1, t, 1)).toBe(100);
  expect(potionHeal(0, 100, 1, t, 1)).toBe(0);
  expect(potionHeal(50, 100, 1, t, 20)).toBe(50);
});
test("crafting requires every recipe material", () => {
  expect(canCraftPotion({ herb: 2, crystal: 1, ember: 0 }, "invisibility")).toBe(true);
  expect(canCraftPotion({ herb: 2, crystal: 0, ember: 0 }, "invisibility")).toBe(false);
  expect(canCraftPotion({ herb: 0, crystal: 1, ember: 2 }, "strength")).toBe(true);
  expect(canCraftPotion({ herb: 3, crystal: 0, ember: 1 }, "regeneration")).toBe(true);
});