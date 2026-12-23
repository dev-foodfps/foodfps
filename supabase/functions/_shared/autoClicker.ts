/** Timing is suspicious evidence, not proof that authorizes an account ban. */
export const RHYTHM_SAMPLES = 20;
export const MIN_CPS = 15;
export const RHYTHM_MAX_MEAN_MS = 1000 / MIN_CPS;
export const RHYTHM_MAX_VARIATION = 0.05;
export const AUTO_CLICKER_BAN_DAYS = 14;
export function hasAutoClickRhythm(times: number[]): boolean {
  if (times.length <= RHYTHM_SAMPLES) return false;
  for (let end = RHYTHM_SAMPLES; end < times.length; end++) {
    const gaps = times.slice(end - RHYTHM_SAMPLES + 1, end + 1).map((t, i) => t - times[end - RHYTHM_SAMPLES + i]!);
    if (gaps.some(g => !Number.isFinite(g) || g <= 0)) continue;
    const mean = gaps.reduce((sum, g) => sum + g, 0) / RHYTHM_SAMPLES;
    const variation = Math.sqrt(gaps.reduce((sum, g) => sum + (g - mean) ** 2, 0) / RHYTHM_SAMPLES) / mean;
    if (mean < RHYTHM_MAX_MEAN_MS && variation <= RHYTHM_MAX_VARIATION) return true;
  }
  return false;
}