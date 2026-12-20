import type { SusEvent } from "./susRules";

export function evidenceMetrics(events: SusEvent[]) {
  const clicks = events.filter(e => e.kind === "click");
  const gaps = clicks.slice(1).map((e, i) => e.t - clicks[i]!.t);
  const valid = gaps.length > 0 && gaps.every(g => Number.isFinite(g) && g > 0);
  const mean = valid ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
  return {
    clicks: clicks.length,
    keys: events.filter(e => e.kind === "key").length,
    movement: events.filter(e => e.kind === "move").length,
    cps: mean > 0 ? 1000 / mean : null,
    variation: mean > 0 ? Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length) / mean * 100 : null,
  };
}