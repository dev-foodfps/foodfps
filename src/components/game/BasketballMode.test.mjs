import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./BasketballMode.tsx", import.meta.url), "utf8");

test("basketball preserves the exact shot target even near the hoop", () => {
  const body = source.match(/const playerShoot = \(tx: number, ty: number\) => \{([\s\S]*?)\n    \};/)?.[1];
  assert.ok(body, "Player shooting function must exist");
  let shot;
  const state = { lastShot: 0, playerX: 400, playerY: 500, hoops: [{ x: 400, y: 120, w: 110 }] };
  const shoot = new Function("tx", "ty", "s", "gameOverRef", "performance", "SHOT_COOLDOWN_MS", "shoot", body);
  shoot(420, 125, state, { current: null }, { now: () => 1000 }, 250, (...args) => { shot = args; });
  assert.deepEqual(shot, ["player", 400, 470, 420, 125]);
});

test("every basketball variant has a hoop wider than the previous 70 units", () => {
  const widths = [...source.matchAll(/s\.hoops = \[([^\]]+)\]/g)]
    .flatMap((match) => [...match[1].matchAll(/w: (\d+)/g)].map((width) => Number(width[1])));
  assert.equal(widths.length, 4);
  for (const width of widths) assert.ok(width > 70, `Hoop width ${width} must exceed 70`);
});