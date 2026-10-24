// Auto-clicker detection. Feeds real (trusted) click times and reports when the pattern
// is not humanly possible:
//  - robotic rhythm: last 20 gaps average under 100 ms (10+ clicks/s) with under 5% variation
//    (people clicking that fast vary by 15% or more), or
//  - raw speed: 25 or more clicks inside any 1 second.
// Each detection is reported as an anti-cheat offend ("macros: auto clicker"), which uses the
// existing offend -> ban rules (2 offends = ban, macros ban length).

export const RHYTHM_SAMPLES = 20;
export const RHYTHM_MAX_MEAN_MS = 100;
export const RHYTHM_MAX_VARIATION = 0.05;
export const BURST_CLICKS = 25;
export const BURST_WINDOW_MS = 1000;
export const COOLDOWN_MS = 30_000;

export type AutoClickVerdict = null | "rhythm" | "burst";

export class AutoClickerDetector {
  private times: number[] = [];
  private lastFlag = -Infinity;

  /** Returns a verdict when this click completes a suspicious pattern. */
  click(t: number): AutoClickVerdict {
    if (t - this.lastFlag < COOLDOWN_MS) return null;
    this.times.push(t);
    if (this.times.length > RHYTHM_SAMPLES + 1 && this.times.length > BURST_CLICKS) this.times.shift();

    const inWindow = this.times.filter(x => t - x < BURST_WINDOW_MS).length;
    let verdict: AutoClickVerdict = inWindow >= BURST_CLICKS ? "burst" : null;

    if (!verdict && this.times.length > RHYTHM_SAMPLES) {
      const recent = this.times.slice(-(RHYTHM_SAMPLES + 1));
      const gaps = recent.slice(1).map((x, i) => x - recent[i]);
      const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      const sd = Math.sqrt(gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length);
      if (mean > 0 && mean < RHYTHM_MAX_MEAN_MS && sd / mean < RHYTHM_MAX_VARIATION) verdict = "rhythm";
    }

    if (verdict) { this.lastFlag = t; this.times = []; }
    return verdict;
  }
}
