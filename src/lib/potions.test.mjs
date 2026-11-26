import { expect, test } from "bun:test";
import { canTryPotions, emptyPotionTimers, potionActive, potionDamage, potionHeal, canCraftPotion, potionIngredients, potionForHotkey } from "./potions.ts";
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
test("crafting feedback reports the exact missing ingredients", () => {
  expect(potionIngredients({ herb: 1, crystal: 0, ember: 4 }, "invisibility")).toEqual([
    expect.objectContaining({ id: "herb", owned: 1, required: 2, missing: 1 }),
    expect.objectContaining({ id: "crystal", owned: 0, required: 1, missing: 1 }),
  ]);
  expect(potionIngredients({ herb: 3, crystal: 0, ember: 1 }, "regeneration").every(i => i.missing === 0)).toBe(true);
});
test("potion shortcuts stay outside the five weapon slots", () => {
  expect(potionForHotkey("6")).toBe("invisibility");
  expect(potionForHotkey("7")).toBe("strength");
  expect(potionForHotkey("8")).toBe("regeneration");
  for (const key of ["1", "2", "3", "4", "5", "9", "r"]) expect(potionForHotkey(key)).toBe(null);
});