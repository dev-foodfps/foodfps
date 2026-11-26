import { expect, test } from "bun:test";
import { POTIONS_LAUNCH_ID, shouldShowPotionsLaunch } from "./potionsLaunch.ts";
test("launch announcement shows once, then never again", () => {
  expect(shouldShowPotionsLaunch(null)).toBe(true);
  expect(shouldShowPotionsLaunch("potions-2026-10-27")).toBe(true);
  expect(shouldShowPotionsLaunch(POTIONS_LAUNCH_ID)).toBe(false);
});
