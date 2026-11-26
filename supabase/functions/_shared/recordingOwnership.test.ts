import { expect, test } from "bun:test";
import { ownedRecordingPieces } from "./recordingOwnership";

test("a shared match identifier cannot authorize another player's footage", () => {
  expect(ownedRecordingPieces([{ user_id: "attacker" }, { user_id: "victim" }], "attacker")).toEqual([]);
});
test("scheduled review also refuses mixed-owner recording groups", () => {
  expect(ownedRecordingPieces([{ user_id: "victim" }, { user_id: "attacker" }])).toEqual([]);
});
test("the actual owner can review a complete single-owner match", () => {
  const pieces = [{ user_id: "player", id: "one" }, { user_id: "player", id: "two" }];
  expect(ownedRecordingPieces(pieces, "player")).toEqual(pieces);
  expect(ownedRecordingPieces(pieces)).toEqual(pieces);
  expect(ownedRecordingPieces(pieces, "other")).toEqual([]);
});