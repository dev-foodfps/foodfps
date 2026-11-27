export type SusEvent = { t: number; kind: "click" | "key" | "move"; key?: string; x?: number; y?: number };
export function inputFlags(events: SusEvent[]) {
  const clicks = events.filter(e => e.kind === "click").map(e => e.t);
  const flags: string[] = [];
  for (let i = 24; i < clicks.length; i++) {
    if (clicks[i] - clicks[i - 24] < 1000) { flags.push("autoclicker: 25 clicks within one second"); break; }
  }
  for (const key of new Set(events.filter(e => e.kind === "key").map(e => e.key))) {
    const times = events.filter(e => e.kind === "key" && e.key === key).map(e => e.t);
    if (times.length < 31) continue;
    const gaps = times.slice(-30).map((t,i) => t - times[times.length - 31 + i]);
    const mean = gaps.reduce((a,b) => a+b,0)/gaps.length;
    const variation = Math.sqrt(gaps.reduce((a,b) => a+(b-mean)**2,0)/gaps.length)/mean;
    if (mean > 0 && mean < 150 && variation < 0.03) flags.push(`macro: repeated ${key} input with under 3% timing variation`);
  }
  return flags;
}
export function canSusAutoBan(e: { source: string; verdict: string | null; confidence: number | null; reasoning: string | null; flags: unknown[]; owner: boolean }) {
  return !e.owner && e.source === "server_verified" && e.verdict === "cheating" && (e.confidence ?? 0) >= 99 && (e.reasoning?.length ?? 0) >= 30 && e.flags.length > 0;
}