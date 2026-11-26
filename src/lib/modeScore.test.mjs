import { expect, test } from "bun:test";
import { modeScore, createScoreCheckpoint } from "./modeScore.ts";
import { applyScoreEvent } from "./scoreEvent.ts";

test("Shooter1 awards its earned kill score to the FoodFPS total", async () => {
  let total = 100;
  const save = createScoreCheckpoint(async delta => total += modeScore(delta, "shooter1"));
  await save(20);
  expect(total).toBe(120);
});
test("Basketball awards player baskets to the FoodFPS total", async () => {
  let total = 100;
  const save = createScoreCheckpoint(async delta => total += modeScore(delta, "basketball"));
  await save(3);
  expect(total).toBe(103);
});
test("Potions gives exactly three times earned score", () => {
  expect(modeScore(10, "potions")).toBe(30);
  expect(modeScore(40, "potions")).toBe(120);
});
test("Potions bonus stacks once with active score events", () => {
  expect(applyScoreEvent(modeScore(10, "potions"), [{ event_type: "score_2x", expires_at: "2099-01-01" }])).toBe(60);
});
test("death, respawn and exit never credit previous earnings twice", async () => {
  const writes = [];
  const save = createScoreCheckpoint(async delta => writes.push(delta));
  await Promise.all([save(30), save(30), save(50), save(50)]);
  expect(writes).toEqual([30, 20]);
});
test("failed saves stay retryable without losing earnings", async () => {
  let fail = true;
  let total = 0;
  const save = createScoreCheckpoint(async delta => {
    if (fail) throw new Error("offline");
    total += delta;
  });
  await expect(save(10)).rejects.toThrow("offline");
  fail = false;
  await save(10);
  await save(10);
  expect(total).toBe(10);
});
test("new rounds can keep a cumulative earned score while resetting their scoreboard", async () => {
  const writes = [];
  const save = createScoreCheckpoint(async delta => writes.push(delta));
  await save(3);
  await save(5);
  expect(writes).toEqual([3, 2]);
});