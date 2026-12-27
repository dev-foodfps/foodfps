// Live events: owner/admin-controlled special events stored in the live_events table.
// Each event is active when enabled AND now is within [starts_at, ends_at) (null = open-ended).
// The "anniversary" row is also checked server-side by shooter1_can_use_gun; keep ids in sync.

export interface LiveEventRow { id: string; enabled: boolean; starts_at: string | null; ends_at: string | null }

export interface LiveEventDef { id: string; name: string; emoji: string; description: string; banner?: string }

export const MIN_LIVE_EVENT_DURATION_MS = 5 * 60_000;
export const MAX_LIVE_EVENT_DURATION_MS = 7 * 24 * 60 * 60_000;
const LIVE_EVENT_IDS = new Set([
  "anniversary", "birthday_bash", "confetti_party", "sugar_rush", "wacky_sizes",
  "giant_enemies", "tiny_enemies", "double_score", "coin_frenzy", "infinite_currency",
  "weapon_buff", "triple_score", "infinite_ammo", "health_regen", "slow_enemies",
  "extra_pickups", "godmode_party", "all_weapons_weekend", "thanksgiving",
]);
const LIVE_EVENT_CONFLICTS = [
  new Set(["anniversary", "godmode_party"]),
  new Set(["anniversary", "all_weapons_weekend"]),
  new Set(["double_score", "triple_score"]),
];
export const OWNER_ABUSE_EVENT_TYPES = ["ultimate", "birthday", "godmode_all", "double_coins", "score_100x"] as const;

export const isAllowedLiveEvent = (id: string) => LIVE_EVENT_IDS.has(id);
export const hasConflictingLiveEvent = (id: string, activeIds: Iterable<string>) =>
  [...activeIds].some(activeId => activeId !== id && LIVE_EVENT_CONFLICTS.some(group => group.has(id) && group.has(activeId)));

export const LIVE_EVENTS: LiveEventDef[] = [
  { id: "anniversary", name: "Anniversary Chaos", emoji: "🎂", banner: "Happy 1 Year FoodFPS Anniversary!",
    description: "Godmode, all weapons, wacky enemy sizes, sugar rush speed, confetti kills, 5x Shooter1 coins." },
  { id: "birthday_bash", name: "Birthday Bash", emoji: "🎈", banner: "Happy Birthday FoodFPS!",
    description: "Birthday banner and confetti kills." },
  { id: "confetti_party", name: "Confetti Party", emoji: "🎊", description: "Every kill pops into multicolor confetti." },
  { id: "sugar_rush", name: "Sugar Rush", emoji: "🍬", description: "Players move 1.35x faster, enemies 1.25x faster." },
  { id: "wacky_sizes", name: "Wacky Sizes", emoji: "🎲", description: "Enemies spawn tiny (fast, weak) or giant (slow, tanky)." },
  { id: "giant_enemies", name: "Giant Enemies", emoji: "🦣", description: "All enemies are 1.8x bigger, slower and tankier." },
  { id: "tiny_enemies", name: "Tiny Enemies", emoji: "🐜", description: "All enemies are half size, faster and weaker." },
  { id: "double_score", name: "Double Score", emoji: "✖️", description: "Saved scores are doubled in every FoodFPS mode." },
  { id: "coin_frenzy", name: "Coin Frenzy", emoji: "🪙", description: "Shooter1 kills give 5x coins." },
  { id: "infinite_currency", name: "Infinite Currency", emoji: "💰",
    description: "Everyone gets 1,000,000 coins, gems and gold and spending is free. Old balances come back when it ends (items bought are kept)." },
  { id: "weapon_buff", name: "Super Weapons", emoji: "💥", description: "Every weapon does 3x damage, fires 2x faster, has 2x magazine and half spread." },
  { id: "triple_score", name: "Triple Score", emoji: "🥉", description: "Saved scores are tripled in every FoodFPS mode (stacks with other score events)." },
  { id: "infinite_ammo", name: "Infinite Ammo", emoji: "♾️", description: "Solo mode: guns never run out of ammo." },
  { id: "health_regen", name: "Health Regen", emoji: "❤️‍🩹", description: "Solo mode: players heal 2 HP every second." },
  { id: "slow_enemies", name: "Slow-Mo Enemies", emoji: "🐢", description: "Solo mode: enemies move at 60% speed." },
  { id: "extra_pickups", name: "Ammo Rain", emoji: "📦", description: "Solo mode: matches start with 6 ammo pickups instead of 2." },
  { id: "godmode_party", name: "Godmode Party", emoji: "🛡️", description: "Everyone gets godmode." },
  { id: "all_weapons_weekend", name: "All Weapons Weekend", emoji: "🔫", description: "Every FoodFPS weapon unlocked for everyone." },
  { id: "thanksgiving", name: "Thanksgiving Feast", emoji: "🦃", banner: "Happy Thanksgiving!",
    description: "Enemies become turkeys and colorful autumn leaves fall across every FoodFPS match." },
];

let rows: Record<string, LiveEventRow> = {};
const listeners = new Set<() => void>();

export function setLiveEventRows(list: LiveEventRow[]) {
  rows = Object.fromEntries(list.map(r => [r.id, r]));
  listeners.forEach(l => l());
}
export const getLiveEventRow = (id: string): LiveEventRow | undefined => rows[id];
export function subscribeLiveEvents(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

export function isRowActive(row: LiveEventRow | undefined, now: number = Date.now()) {
  if (!row || !row.enabled) return false;
  if (row.starts_at && now < Date.parse(row.starts_at)) return false;
  if (row.ends_at && now >= Date.parse(row.ends_at)) return false;
  return true;
}
export const isLiveEventActive = (id: string, now: number = Date.now()) => isRowActive(rows[id], now);

export function liveEffects(now: number = Date.now()) {
  const on = (id: string) => isLiveEventActive(id, now);
  const anniversary = on("anniversary");
  return {
    godmode: anniversary || on("godmode_party"),
    allWeapons: anniversary || on("all_weapons_weekend"),
    confetti: anniversary || on("confetti_party") || on("birthday_bash"),
    sugarRush: anniversary || on("sugar_rush"),
    wackySizes: anniversary || on("wacky_sizes"),
    giantEnemies: on("giant_enemies"),
    tinyEnemies: on("tiny_enemies"),
    doubleScore: on("double_score"),
    tripleScore: on("triple_score"),
    infiniteAmmo: on("infinite_ammo"),
    healthRegen: on("health_regen"),
    slowEnemies: on("slow_enemies"),
    extraPickups: on("extra_pickups"),
    thanksgiving: on("thanksgiving"),
    shooterCoinMult: anniversary || on("coin_frenzy") ? 5 : 1,
    banners: LIVE_EVENTS.filter(e => e.banner && on(e.id)).map(e => ({ id: e.id, text: e.banner!, emoji: e.emoji })),
  };
}

/** Enemy size scale for a newly spawned enemy (1 = normal). */
export function enemyScale(fx: ReturnType<typeof liveEffects>, rand: () => number = Math.random) {
  let s = fx.wackySizes ? 0.5 + rand() * 1.7 : 1;
  if (fx.giantEnemies) s *= 1.8;
  if (fx.tinyEnemies) s *= 0.5;
  return s;
}

/** Pseudo abuse events merged into adminAbuseEvents so existing godmode/weapon/score code applies. */
export function liveAbuseEvents(now: number = Date.now()) {
  const fx = liveEffects(now);
  const far = new Date(now + 365 * 24 * 3600_000).toISOString();
  const out: { id: string; event_type: string; expires_at: string; is_active: boolean }[] = [];
  const add = (t: string) => out.push({ id: `live-${t}`, event_type: t, expires_at: far, is_active: true });
  if (fx.godmode) add("godmode");
  if (fx.allWeapons) add("all_weapons");
  if (fx.doubleScore) add("score_2x");
  if (fx.tripleScore) add("score_3x");
  return out;
}

/** "Super Weapons" live event: 3x damage, 2x fire speed, 2x magazine, half spread. Melee ammo is untouched. */
export const WEAPON_BUFF_EVENT = "weapon_buff";
export function applyWeaponBuff<T extends { damage: number; fireRate: number; ammo: number; maxAmmo?: number; spread: number; isMelee: boolean }>(s: T, now: number = Date.now()): T {
  if (!isLiveEventActive(WEAPON_BUFF_EVENT, now)) return s;
  const mag = (n: number | undefined) => (n === undefined || s.isMelee ? n : n * 2);
  return { ...s, damage: s.damage * 3, fireRate: s.fireRate / 2, ammo: mag(s.ammo)!, maxAmmo: mag(s.maxAmmo), spread: s.spread / 2 };
}

