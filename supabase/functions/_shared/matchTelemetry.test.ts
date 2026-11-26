import { expect, test } from "bun:test";
import { addEvents, newTelemetryState, summarizeTelemetry } from "./matchTelemetry";

const press = (t: number) => ({ type: 3, timestamp: t, data: { source: 2, type: 1 } });

test("counts the busiest one-second window of presses", () => {
  const s = newTelemetryState();
  addEvents(s, [0, 100, 200, 300, 999, 1500].map(press));
  expect(summarizeTelemetry(s).max_presses_per_second).toBe(5);
});

test("perfectly regular presses have zero interval variation", () => {
  const s = newTelemetryState();
  addEvents(s, [0, 50, 100, 150].map(press));
  const r = summarizeTelemetry(s);
  expect(r.mean_press_interval_ms).toBe(50);
  expect(r.press_interval_variation).toBe(0);
});

test("a 500px cursor jump within 10ms counts as a teleport across batches", () => {
  const s = newTelemetryState();
  addEvents(s, [{ type: 3, timestamp: 1000, data: { source: 1, positions: [{ x: 0, y: 0, timeOffset: 0 }] } }]);
  addEvents(s, [{ type: 3, timestamp: 1010, data: { source: 1, positions: [{ x: 500, y: 0, timeOffset: 0 }] } }]);
  expect(summarizeTelemetry(s).cursor_teleports).toBe(1);
});

test("duration spans first to last event", () => {
  const s = newTelemetryState();
  addEvents(s, [{ type: 4, timestamp: 0 }]);
  addEvents(s, [{ type: 2, timestamp: 61_000 }]);
  expect(summarizeTelemetry(s).duration_seconds).toBe(61);
});
