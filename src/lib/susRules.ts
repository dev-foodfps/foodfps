import { hasAutoClickRhythm } from "../../supabase/functions/_shared/autoClicker";
export type SusEvent = { t: number; kind: "click" | "key" | "move"; key?: string; x?: number; y?: number };
export function inputFlags(events: SusEvent[]) {
  const clicks = events.filter(e => e.kind === "click").map(e => e.t);
  const flags: string[] = [];
  if (hasAutoClickRhythm(clicks)) flags.push("autoclicker: above 15 CPS with at most 5% timing variation over 20 intervals");
  for (const key of new Set(events.filter(e => e.kind === "key").map(e => e.key))) {
    const times = events.filter(e => e.kind === "key" && e.key === key).map(e => e.t);
    if (times.length < 31) continue;
    const gaps = times.slice(-30).map((t,i) => t - times[times.length - 31 + i]!);
    const mean = gaps.reduce((a,b) => a+b,0)/gaps.length;
    const variation = Math.sqrt(gaps.reduce((a,b) => a+(b-mean)**2,0)/gaps.length)/mean;
    if (mean > 0 && mean < 150 && variation < 0.03) flags.push(`macro: repeated ${key} input with under 3% timing variation`);
  }
  return flags;
}
export function canSusAutoBan(e: { source: string; flags: unknown[]; owner: boolean; status: string; verifiedByOwner: boolean; verifiedAt: string | null; verificationNotes: string | null; samePlayerModeReview: boolean }) {
  return !e.owner && e.source === "server_verified" && e.status === "reviewed" && e.verifiedByOwner && Boolean(e.verifiedAt) && (e.verificationNotes?.trim().length ?? 0) >= 30 && e.samePlayerModeReview && e.flags.length > 0;
}