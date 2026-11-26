import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";
const src = readFileSync(new URL("./buildWalls.ts", import.meta.url), "utf8");
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const W = await import("data:text/javascript," + encodeURIComponent(js));
const rich = { wood: 99, stone: 99, metal: 99 };
const player = { x: 300, y: 300, r: 14 };

test("each wall costs 3 materials", () => {
  assert.equal(W.WALL_COST, 3);
  const wall = W.makeWall("metal", 300, 300, 0);
  assert.equal(W.canPlaceWall(wall, player, [], { wood: 0, stone: 0, metal: 2 }).ok, false);
  assert.equal(W.canPlaceWall(wall, player, [], { wood: 0, stone: 0, metal: 3 }).ok, true);
});

test("durability: wood 4 hits, stone 5.5, metal 7", () => {
  const hitsToBreak = (k) => { const w = W.makeWall(k, 0, 0, 0); let n = 0; while (!W.hitWall(w)) n++; return n + 1; };
  assert.equal(hitsToBreak("wood"), 4);
  assert.equal(hitsToBreak("stone"), 6); // 5.5 durability: the 6th hit breaks it
  assert.equal(hitsToBreak("metal"), 7);
});

test("you can't box yourself in", () => {
  const walls = [];
  const angles = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  let refused = false;
  // Ring of walls around the player; the last one that would close the box is refused.
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
    const w = W.makeWall("wood", player.x, player.y, a);
    const r = W.canPlaceWall(w, player, walls, rich);
    if (r.ok) walls.push(w); else if (r.reason.includes("box")) refused = true;
  }
  assert.equal(W.isBoxedIn(player.x, player.y, walls), false);
  assert.ok(refused || walls.length < 16);
  void angles;
});

test("a single wall never counts as boxed in", () => {
  assert.equal(W.isBoxedIn(300, 300, [W.makeWall("wood", 300, 300, 0)]), false);
});

test("walls push circles out", () => {
  const w = W.makeWall("stone", 300, 300, 0);
  const e = { x: w.x + 2, y: w.y + w.h / 2 };
  W.pushOutOfWalls(e, 10, [w]);
  assert.equal(W.circleHitsWall(e.x, e.y, 10, w), false);
});

test("the wall that would fully close a box is refused", () => {
  const mk = (x, y, w, h) => ({ id: 0, kind: "wood", x, y, w, h, hp: 4 });
  // Three closed sides around (300,300).
  const walls = [mk(240, 240, 110, 10), mk(240, 350, 110, 10), mk(240, 240, 10, 120)];
  assert.equal(W.isBoxedIn(300, 300, walls), false);
  const closing = mk(350, 240, 10, 120);
  const r = W.canPlaceWall(closing, player, walls, rich);
  assert.equal(r.ok, false);
  assert.match(r.reason, /box/);
});
