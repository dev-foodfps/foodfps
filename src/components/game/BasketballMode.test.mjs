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
test("hoop moves to a new spot after a made shot, staying in bounds", () => {
  const body = source.match(/export const nextHoopPosition = ([\s\S]*?\n\});/)?.[1];
  assert.ok(body, "nextHoopPosition must exist");
  const fn = new Function(`return ${body.replace(/: Hoop|: number|: \(\) => number/g, "").replace(/\)\s*=>\s*\{/, ") => {")}`)();
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let hoop = { x: 400, y: 120, w: 110 };
  for (let n = 0; n < 200; n++) {
    const next = fn(hoop, 80, 720, rnd);
    assert.ok(Math.abs(next.x - hoop.x) >= 120, "hoop must actually move");
    assert.ok(next.x >= 80 && next.x <= 720 && next.y >= 100 && next.y <= 200);
    assert.equal(next.w, 110);
    hoop = next;
  }
  // Always-same random still forces a move.
  assert.notEqual(fn({ x: 400, y: 120, w: 110 }, 80, 720, () => 0.5).x, 400);
});
