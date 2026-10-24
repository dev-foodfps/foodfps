// Weapon Registry — single source of truth for weapon stats and enabled state.
//
// Defaults are the canonical hardcoded values used by the existing game modes.
// At runtime we merge admin overrides (from the `custom_weapons` table) on top.
// Reads are synchronous (cache-backed) so existing game-mode code that relies
// on `WEAPONS[key]` semantics doesn't have to become async.
//
// Data flow:
//   1. App bootstrap calls initWeaponRegistry() once. It loads all rows from
//      `custom_weapons` into a Map keyed by `weapon_key` (defaults) or `id`
//      (admin-created). It also caches the snapshot to localStorage so that
//      offline mode has fresh-enough data after the user has been online.
//   2. Realtime subscription keeps the cache in sync with admin edits.
//   3. Game code calls getWeapon(key) / isWeaponEnabled(key) /
//      getEnabledWeaponKeys(orderArray).

import { supabase } from "@/integrations/supabase/client";
import { isLiveEventActive } from "@/lib/liveEvents";
import { GUNS } from "@/features/shooter1/weaponCatalog";
import { shooterWeaponKey, toFoodWeapon } from "@/features/shooter1/weaponCompatibility";

export interface WeaponStats {
  name: string;
  description?: string;
  fireRate: number;
  damage: number;
  ammo: number;
  maxAmmo: number;
  spread: number;
  bulletsPerShot?: number;
  bulletSpeed: number;
  color: string;
  isMelee: boolean;
  unlockScore: number;
  reloadTime?: number;
  ownerOnly?: boolean;
}

// Canonical defaults — copied verbatim from the existing game modes so behavior
// is unchanged when no overrides exist.
export const DEFAULT_WEAPONS: Record<string, WeaponStats> = {
  pistol:           { name: "Pistol",           fireRate: 0.18, damage: 40,  ammo: 10,  maxAmmo: 10,  spread: 10, bulletSpeed: 420,  color: "#FFB84D", isMelee: false, unlockScore: 0 },
  shotgun:          { name: "Shotgun",          fireRate: 0.5,  damage: 25,  ammo: 6,   maxAmmo: 6,   spread: 40, bulletSpeed: 380,  color: "#FF6B6B", isMelee: false, unlockScore: 100 },
  sword:            { name: "Sword",            fireRate: 0.4,  damage: 80,  ammo: 999, maxAmmo: 999, spread: 0,  bulletSpeed: 0,    color: "#C0C0C0", isMelee: true,  unlockScore: 200 },
  rifle:            { name: "Rifle",            fireRate: 0.12, damage: 35,  ammo: 30,  maxAmmo: 30,  spread: 5,  bulletSpeed: 600,  color: "#8B7355", isMelee: false, unlockScore: 250 },
  sniper:           { name: "Sniper",           fireRate: 1.0,  damage: 120, ammo: 5,   maxAmmo: 5,   spread: 0,  bulletSpeed: 800,  color: "#A6FFB3", isMelee: false, unlockScore: 300 },
  smg:              { name: "SMG",              fireRate: 0.08, damage: 25,  ammo: 40,  maxAmmo: 40,  spread: 15, bulletSpeed: 480,  color: "#FFD700", isMelee: false, unlockScore: 350 },
  knife:            { name: "Knife",            fireRate: 0.2,  damage: 50,  ammo: 999, maxAmmo: 999, spread: 0,  bulletSpeed: 0,    color: "#888888", isMelee: true,  unlockScore: 400 },
  rpg:              { name: "RPG",              fireRate: 2.5,  damage: 200, ammo: 3,   maxAmmo: 3,   spread: 0,  bulletSpeed: 300,  color: "#FF00FF", isMelee: false, unlockScore: 450 },
  axe:              { name: "Axe",              fireRate: 0.6,  damage: 100, ammo: 999, maxAmmo: 999, spread: 0,  bulletSpeed: 0,    color: "#8B4513", isMelee: true,  unlockScore: 500 },
  flamethrower:     { name: "Flamethrower",     fireRate: 0.03, damage: 15,  ammo: 200, maxAmmo: 200, spread: 25, bulletSpeed: 200,  color: "#FF4500", isMelee: false, unlockScore: 550 },
  minigun:          { name: "Minigun",          fireRate: 0.05, damage: 20,  ammo: 100, maxAmmo: 100, spread: 20, bulletSpeed: 500,  color: "#6BAFFF", isMelee: false, unlockScore: 600 },
  railgun:          { name: "Railgun",          fireRate: 1.8,  damage: 250, ammo: 4,   maxAmmo: 4,   spread: 0,  bulletSpeed: 1200, color: "#00FFFF", isMelee: false, unlockScore: 700 },
  crossbow:         { name: "Crossbow",         fireRate: 0.8,  damage: 90,  ammo: 8,   maxAmmo: 8,   spread: 2,  bulletSpeed: 700,  color: "#A0522D", isMelee: false, unlockScore: 750 },
  laser_pistol:     { name: "Laser Pistol",     fireRate: 0.15, damage: 45,  ammo: 15,  maxAmmo: 15,  spread: 3,  bulletSpeed: 900,  color: "#FF1493", isMelee: false, unlockScore: 800 },
  grenade_launcher: { name: "Grenade Launcher", fireRate: 1.5,  damage: 180, ammo: 4,   maxAmmo: 4,   spread: 8,  bulletSpeed: 250,  color: "#228B22", isMelee: false, unlockScore: 850 },
  katana:           { name: "Katana",           fireRate: 0.3,  damage: 110, ammo: 999, maxAmmo: 999, spread: 0,  bulletSpeed: 0,    color: "#DC143C", isMelee: true,  unlockScore: 900 },
  dual_pistols:     { name: "Dual Pistols",     fireRate: 0.1,  damage: 30,  ammo: 20,  maxAmmo: 20,  spread: 18, bulletSpeed: 420,  color: "#DAA520", isMelee: false, unlockScore: 950 },
  plasma_rifle:     { name: "Plasma Rifle",     fireRate: 0.2,  damage: 55,  ammo: 25,  maxAmmo: 25,  spread: 6,  bulletSpeed: 650,  color: "#7B68EE", isMelee: false, unlockScore: 1000 },
  boomerang:        { name: "Boomerang",        fireRate: 0.7,  damage: 70,  ammo: 999, maxAmmo: 999, spread: 0,  bulletSpeed: 350,  color: "#FF8C00", isMelee: false, unlockScore: 1050 },
  whip:             { name: "Whip",             fireRate: 0.35, damage: 65,  ammo: 999, maxAmmo: 999, spread: 0,  bulletSpeed: 0,    color: "#8B0000", isMelee: true,  unlockScore: 1100 },
  freeze_ray:       { name: "Freeze Ray",       fireRate: 0.12, damage: 20,  ammo: 30,  maxAmmo: 30,  spread: 12, bulletSpeed: 400,  color: "#ADD8E6", isMelee: false, unlockScore: 1150 },
  harpoon_gun:      { name: "Harpoon Gun",      fireRate: 1.2,  damage: 160, ammo: 3,   maxAmmo: 3,   spread: 0,  bulletSpeed: 550,  color: "#4682B4", isMelee: false, unlockScore: 1200 },
  admin_gun:        { name: "Admin Gun",        fireRate: 0.04, damage: 80,  ammo: 999, maxAmmo: 999, spread: 5,  bulletSpeed: 600,  color: "#FF4444", isMelee: false, unlockScore: -1 },
};

interface WeaponRow {
  id: string;
  weapon_key: string | null;
  name: string;
  damage: number;
  fire_rate: number;
  ammo: number;
  spread: number;
  bullets_per_shot?: number | null;
  bullet_speed: number;
  color: string;
  description?: string | null;
  is_melee: boolean;
  is_active: boolean;
  is_enabled: boolean;
  is_default: boolean;
}

const SHOOTER_WEAPONS: Record<string, WeaponStats> = Object.fromEntries(
  GUNS.map(gun => [shooterWeaponKey(gun.id), toFoodWeapon(gun)])
);

interface CachedEntry {
  stats: WeaponStats;
  enabled: boolean;
  isCustom: boolean; // true for admin-created (non-default) weapons
}

const CACHE_KEY = "ffps_weapon_registry_v1";
const cache = new Map<string, CachedEntry>();
const listeners = new Set<() => void>();
let initPromise: Promise<void> | null = null;

const rowToEntry = (row: WeaponRow): CachedEntry => ({
  stats: {
    name: row.name,
    fireRate: row.fire_rate,
    damage: row.damage,
    ammo: row.ammo,
    maxAmmo: row.ammo,
    spread: row.spread,
    bulletsPerShot: Math.max(1, Math.floor(row.bullets_per_shot ?? 1)),
    bulletSpeed: row.bullet_speed,
    color: row.color,
    description: row.description ?? undefined,
    isMelee: row.is_melee,
    unlockScore: 0,
  },
  enabled: row.is_enabled && row.is_active,
  isCustom: !row.is_default,
});

const populateCache = (rows: WeaponRow[]) => {
  cache.clear();
  for (const row of rows) {
    const key = row.weapon_key || row.id;
    cache.set(key, rowToEntry(row));
  }
};

const persistCache = () => {
  try {
    const snapshot: Record<string, CachedEntry> = {};
    cache.forEach((v, k) => { snapshot[k] = v; });
    localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // localStorage may be unavailable; ignore
  }
};

const loadFromLocalStorage = () => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, CachedEntry>;
    cache.clear();
    Object.entries(parsed).forEach(([k, v]) => cache.set(k, v));
  } catch {
    // ignore
  }
};

const notify = () => {
  listeners.forEach(fn => {
    try { fn(); } catch (e) { console.error("weaponRegistry listener error", e); }
  });
};

export const initWeaponRegistry = async (): Promise<void> => {
  if (initPromise) return initPromise;
  // Warm cache from localStorage immediately so synchronous readers get
  // something usable even before the network completes.
  loadFromLocalStorage();

  initPromise = (async () => {
    try {
      const { data, error } = await supabase
        .from("custom_weapons" as any)
        .select("id,weapon_key,name,description,damage,fire_rate,ammo,spread,bullets_per_shot,bullet_speed,color,is_melee,is_active,is_enabled,is_default");
      if (error) {
        console.warn("weaponRegistry: failed to load custom_weapons, using defaults+cache", error);
        return;
      }
      if (data) {
        populateCache(data as unknown as WeaponRow[]);
        persistCache();
        notify();
      }

      // Realtime: keep cache fresh as admins edit weapons.
      supabase
        .channel("custom_weapons_registry")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "custom_weapons" },
          async () => {
            const { data: fresh } = await supabase
              .from("custom_weapons" as any)
              .select("id,weapon_key,name,description,damage,fire_rate,ammo,spread,bullets_per_shot,bullet_speed,color,is_melee,is_active,is_enabled,is_default");
            if (fresh) {
              populateCache(fresh as unknown as WeaponRow[]);
              persistCache();
              notify();
            }
          }
        )
        .subscribe();
    } catch (e) {
      console.warn("weaponRegistry init error", e);
    }
  })();

  return initPromise;
};

/** Synchronous: returns merged stats for a weapon key (default or custom id). */
const baseWeapon = (key: string): WeaponStats => {
  const entry = cache.get(key);
  if (entry) return { ...SHOOTER_WEAPONS[key], ...entry.stats, ownerOnly: SHOOTER_WEAPONS[key]?.ownerOnly };
  return SHOOTER_WEAPONS[key] || DEFAULT_WEAPONS[key] || DEFAULT_WEAPONS.pistol;
};

/** "Super Weapons" live event: 3x damage, 2x fire speed, 2x magazine, half spread. Melee ammo is untouched. */
export const WEAPON_BUFF_EVENT = "weapon_buff";
export function applyWeaponBuff<T extends { damage: number; fireRate: number; ammo: number; maxAmmo?: number; spread: number; isMelee: boolean }>(s: T, now: number = Date.now()): T {
  if (!isLiveEventActive(WEAPON_BUFF_EVENT, now)) return s;
  const mag = (n: number | undefined) => (n === undefined || s.isMelee ? n : n * 2);
  return { ...s, damage: s.damage * 3, fireRate: s.fireRate / 2, ammo: mag(s.ammo)!, maxAmmo: mag(s.maxAmmo), spread: s.spread / 2 };
}

export const getWeapon = (key: string): WeaponStats => applyWeaponBuff(baseWeapon(key));

/** Wraps a mode's hardcoded weapon table: known keys keep their table stats, unknown keys
 * (custom / Shooter1 weapons from the loadout) resolve through the registry instead of
 * returning undefined. The Super Weapons buff applies to both. */
export function withRegistryFallback<T extends object>(table: T): T {
  return new Proxy(table, {
    get(target, key, receiver) {
      if (typeof key !== "string") return Reflect.get(target, key, receiver);
      if (Object.prototype.hasOwnProperty.call(target, key)) return applyWeaponBuff((target as any)[key]);
      if (key in Object.prototype) return Reflect.get(target, key, receiver);
      return getWeapon(key);
    },
  });
}

/** Synchronous: returns true unless the weapon has been explicitly disabled. */
export const isWeaponEnabled = (key: string): boolean => {
  const entry = cache.get(key);
  if (entry) return entry.enabled;
  // Unknown keys default to enabled (preserves prior behavior)
  return key in DEFAULT_WEAPONS || key in SHOOTER_WEAPONS;
};

/** Rank comes from the protected FoodFPS role lookup, never browser storage. */
export const canEquipWeapon = (key: string, role: string): boolean =>
  !SHOOTER_WEAPONS[key]?.ownerOnly || role === "owner";

/** Filter an ordered list of weapon keys, dropping disabled ones. */
export const getEnabledWeaponKeys = (order: string[]): string[] =>
  order.filter(k => isWeaponEnabled(k));

/** Returns the first enabled key from `order`, or fallback. */
export const firstEnabledWeapon = (order: string[], fallback = "pistol"): string => {
  for (const k of order) if (isWeaponEnabled(k)) return k;
  return fallback;
};

/** Subscribe to cache updates (returns unsubscribe). */
export const subscribeWeaponRegistry = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** Returns all known custom (non-default) weapon ids. Used by Inventory. */
export const getCustomWeaponIds = (): string[] => {
  const ids: string[] = [];
  cache.forEach((v, k) => { if (v.isCustom && v.enabled) ids.push(k); });
  return ids;
};
