import { expect, test } from "bun:test";
import { currentRecordingMatch, onRecordingMatchChange, setRecordingMatch } from "./recordingMatch";

test("starting, switching and ending matches reports the finished match", () => {
  const ended: (string | null)[] = [];
  const off = onRecordingMatchChange(prev => ended.push(prev?.mode ?? null));
  setRecordingMatch("solo");
  const first = currentRecordingMatch();
  setRecordingMatch("solo"); // same mode: still the same match
  expect(currentRecordingMatch()).toBe(first);
  setRecordingMatch("boss");
  expect(currentRecordingMatch()?.id).not.toBe(first?.id);
  setRecordingMatch(null);
  expect(currentRecordingMatch()).toBeNull();
  expect(ended).toEqual([null, "solo", "boss"]);
  off();
});
