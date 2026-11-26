// Derives anti-cheat input telemetry from rrweb events, one recording batch at a time,
// so large match recordings never need to be held in memory together.
// rrweb: EventType 3 = IncrementalSnapshot; source 1 = MouseMove, 2 = MouseInteraction, 9 = CanvasMutation.
// MouseInteraction type 1 = MouseDown, 7 = TouchStart.

type RrwebEvent = { type?: number; timestamp?: number; data?: Record<string, unknown> };

export type MatchTelemetryState = {
  firstTs: number | null;
  lastTs: number | null;
  presses: number[];
  moves: number;
  maxSpeed: number;
  teleports: number;
  canvasFrames: number;
  lastMove: { x: number; y: number; t: number } | null;
};

export const newTelemetryState = (): MatchTelemetryState => ({
  firstTs: null, lastTs: null, presses: [], moves: 0, maxSpeed: 0, teleports: 0, canvasFrames: 0, lastMove: null,
});

const TELEPORT_PX = 400;
const TELEPORT_MS = 20;

export function addEvents(state: MatchTelemetryState, events: unknown): void {
  if (!Array.isArray(events)) return;
  for (const raw of events as RrwebEvent[]) {
    const ts = typeof raw?.timestamp === "number" ? raw.timestamp : null;
    if (ts === null) continue;
    if (state.firstTs === null || ts < state.firstTs) state.firstTs = ts;
    if (state.lastTs === null || ts > state.lastTs) state.lastTs = ts;
    if (raw.type !== 3 || !raw.data) continue;
    const source = raw.data.source;
    if (source === 2) {
      const t = raw.data.type;
      if (t === 1 || t === 7) state.presses.push(ts);
    } else if (source === 1 && Array.isArray(raw.data.positions)) {
      for (const p of raw.data.positions as { x: number; y: number; timeOffset?: number }[]) {
        if (typeof p?.x !== "number" || typeof p?.y !== "number") continue;
        const t = ts + (typeof p.timeOffset === "number" ? p.timeOffset : 0);
        state.moves++;
        const prev = state.lastMove;
        if (prev && t > prev.t) {
          const dist = Math.hypot(p.x - prev.x, p.y - prev.y);
          const dt = t - prev.t;
          state.maxSpeed = Math.max(state.maxSpeed, (dist / dt) * 1000);
          if (dist >= TELEPORT_PX && dt <= TELEPORT_MS) state.teleports++;
        }
        state.lastMove = { x: p.x, y: p.y, t };
      }
    } else if (source === 9) {
      state.canvasFrames++;
    }
  }
}

export function summarizeTelemetry(state: MatchTelemetryState) {
  const presses = [...state.presses].sort((a, b) => a - b);
  const intervals: number[] = [];
  for (let i = 1; i < presses.length; i++) intervals.push(presses[i] - presses[i - 1]);
  const mean = intervals.length ? intervals.reduce((s, v) => s + v, 0) / intervals.length : 0;
  const sd = intervals.length ? Math.sqrt(intervals.reduce((s, v) => s + (v - mean) ** 2, 0) / intervals.length) : 0;
  let maxPerSecond = 0;
  for (let i = 0, j = 0; j < presses.length; j++) {
    while (presses[j] - presses[i] >= 1000) i++;
    maxPerSecond = Math.max(maxPerSecond, j - i + 1);
  }
  const durationSeconds = state.firstTs !== null && state.lastTs !== null ? Math.round((state.lastTs - state.firstTs) / 1000) : 0;
  const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
  return {
    duration_seconds: durationSeconds,
    presses: presses.length,
    max_presses_per_second: maxPerSecond,
    mean_press_interval_ms: round(mean),
    press_interval_stddev_ms: round(sd),
    press_interval_variation: mean > 0 ? round(sd / mean, 3) : null,
    min_press_interval_ms: intervals.length ? Math.min(...intervals) : null,
    mouse_samples: state.moves,
    max_cursor_speed_px_s: Math.round(state.maxSpeed),
    cursor_teleports: state.teleports,
    canvas_frames: state.canvasFrames,
  };
}
