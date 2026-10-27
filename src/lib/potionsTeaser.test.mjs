import { describe, expect, test } from "bun:test";
import { POTIONS_UPDATE_ID, potionsSeenKey, shouldShowPotionsAnnouncement } from "./potionsTeaser.ts";

describe("first visit after the Potions update", () => {
  test("a first visit and older update both show the announcement", () => {
    expect(shouldShowPotionsAnnouncement(null)).toBe(true);
    expect(shouldShowPotionsAnnouncement("older-update")).toBe(true);
  });
  test("dismissing the current update prevents repeat announcements", () => {
    expect(shouldShowPotionsAnnouncement(POTIONS_UPDATE_ID)).toBe(false);
  });
  test("the completed teaser gets its own first-visit marker", () => {
    expect(potionsSeenKey(null)).toBe("foodfps_update_potions-2026-10-27_preview");
    expect(potionsSeenKey("/teaser.mp4")).toBe("foodfps_update_potions-2026-10-27_ready");
  });
});