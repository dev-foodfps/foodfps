// FoodFPS 1-year anniversary event: Oct 24, 2026 00:00 through Nov 5, 2026 23:59:59 (Los Angeles time).
// The server function shooter1_can_use_gun uses the same window; keep them in sync.
export const ANNIVERSARY_START = Date.parse("2026-10-24T00:00:00-07:00");
export const ANNIVERSARY_END = Date.parse("2026-11-06T00:00:00-08:00"); // exclusive
export const ANNIVERSARY_BANNER = "Happy 1 Year FoodFPS Anniversary!";
/** Effects shared with the existing admin-abuse system: godmode and every weapon unlocked.
 * "ultimate" (the rainbow screen effect) is deliberately NOT included — it stays an
 * admin/owner-triggered abuse only, never automatic from the anniversary event. */
export const ANNIVERSARY_EVENT_TYPES = ["godmode", "all_weapons"] as const;

export const isAnniversaryActive = (now: number = Date.now()) => now >= ANNIVERSARY_START && now < ANNIVERSARY_END;

export function anniversaryAbuseEvents(now: number = Date.now()) {
  if (!isAnniversaryActive(now)) return [];
  const expires_at = new Date(ANNIVERSARY_END).toISOString();
  return ANNIVERSARY_EVENT_TYPES.map(event_type => ({ id: `anniversary-${event_type}`, event_type, expires_at, is_active: true }));
}
