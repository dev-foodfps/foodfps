import { test } from "node:test";
import assert from "node:assert/strict";
import { rosterFromPresence } from "./roster.ts";
const m = (id, pub, joinedAt) => ({ id, username: id, pub, joinedAt });
test("earliest joiner is first (host) and room caps at 8", () => {
  const st = {}; for (let i = 0; i < 10; i++) st["u" + i] = [m("u" + i, "k" + i, 100 - i)];
  const { roster } = rosterFromPresence(st);
  assert.equal(roster.length, 8); assert.equal(roster[0].id, "u9");
});
test("an id announced with two different keys is excluded", () => {
  const { roster, duplicates } = rosterFromPresence({ a: [m("a", "k1", 1), m("a", "k2", 2)], b: [m("b", "k3", 3)] });
  assert.deepEqual(roster.map(r => r.id), ["b"]); assert.ok(duplicates.has("a"));
});
test("a presence entry claiming another id is ignored", () => {
  const { roster } = rosterFromPresence({ a: [m("b", "k1", 1)] });
  assert.equal(roster.length, 0);
});
