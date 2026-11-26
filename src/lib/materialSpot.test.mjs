import { test, expect } from "bun:test";
import { pickMaterialSpot, touchesMaterial } from "./materialSpot.ts";

test("spot stays inside the map with a 60px margin", () => {
  for (let i = 0; i < 200; i++) {
    const s = pickMaterialSpot(1000, 700, 500, 350);
    expect(s.x >= 60 && s.x <= 940 && s.y >= 60 && s.y <= 640).toBe(true);
  }
});
test("spot is at least 200px from the player when possible", () => {
  for (let i = 0; i < 200; i++) {
    const s = pickMaterialSpot(1000, 700, 500, 350);
    expect(Math.hypot(s.x - 500, s.y - 350) >= 200).toBe(true);
  }
});
test("player must reach the spot to collect it", () => {
  expect(touchesMaterial(0, 0, 20, 38, 0)).toBe(true);
  expect(touchesMaterial(0, 0, 20, 39, 0)).toBe(false);
});
