import { hasAutoClickRhythm, RHYTHM_SAMPLES } from "../../supabase/functions/_shared/autoClicker";
export { RHYTHM_SAMPLES, RHYTHM_MAX_MEAN_MS, RHYTHM_MAX_VARIATION } from "../../supabase/functions/_shared/autoClicker";
// Report a near-constant rhythm above 15 CPS; raw speed alone is not sufficient.
export const COOLDOWN_MS = 30_000;

export type AutoClickVerdict = null | "rhythm";

export class AutoClickerDetector {
  private times: number[] = [];
  private lastFlag = -Infinity;

  /** Returns a verdict when this click completes a suspicious pattern. */
  click(t: number): AutoClickVerdict {
    if (!Number.isFinite(t) || t < 0) return null;
    if (this.times.length && t <= this.times[this.times.length - 1]!) { this.times = []; return null; }
    if (t - this.lastFlag < COOLDOWN_MS) return null;
    this.times.push(t);
    if (this.times.length > RHYTHM_SAMPLES + 1) this.times.shift();
    const verdict: AutoClickVerdict = hasAutoClickRhythm(this.times) ? "rhythm" : null;

    if (verdict) { this.lastFlag = t; this.times = []; }
    return verdict;
  }
}
