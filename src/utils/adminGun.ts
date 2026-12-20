/**
 * Admin Gun — a cycling super weapon available only to admin/owner users.
 * Cycles through 6 weapon profiles every second. Grants godmode + infinite ammo when equipped.
 */

export interface AdminGunProfile {
  name: string;
  fireRate: number;
  damage: number;
  speed: number;
  radius: number;
  color: string;
  spread: number;
  count: number;
}

// One-shot damage: large enough to instantly drop ANY entity (bosses, tanks,
// players with buffs, etc.) regardless of their HP, in a single hit. We use
// Number.MAX_SAFE_INTEGER so subtracting it from any health value always
// produces a value <= 0 with zero precision loss.
const ONE_SHOT = Number.MAX_SAFE_INTEGER;

export const ADMIN_GUN_PROFILES: AdminGunProfile[] = [
  { name: "Rapid Fire",    fireRate: 0.04, damage: ONE_SHOT, speed: 600, radius: 6,  color: "#FF4444", spread: 5,  count: 1 },
  { name: "Shotgun Blast", fireRate: 0.30, damage: ONE_SHOT, speed: 500, radius: 7,  color: "#FFD700", spread: 40, count: 5 },
  { name: "Sniper",        fireRate: 0.12, damage: ONE_SHOT, speed: 900, radius: 4,  color: "#00FFFF", spread: 1,  count: 1 },
  { name: "Explosive",     fireRate: 0.15, damage: ONE_SHOT, speed: 450, radius: 14, color: "#FF8800", spread: 8,  count: 1 },
  { name: "Minigun",       fireRate: 0.02, damage: ONE_SHOT, speed: 550, radius: 5,  color: "#AAFFAA", spread: 15, count: 1 },
  { name: "Laser Beam",    fireRate: 0.01, damage: ONE_SHOT, speed: 1200,radius: 3,  color: "#FF00FF", spread: 0,  count: 1 },
];

/** Returns the current admin gun profile based on elapsed game time. Cycles every 1 second. */
export function getAdminGunProfile(time: number): AdminGunProfile {
  const index = Math.floor(time) % ADMIN_GUN_PROFILES.length;
  return ADMIN_GUN_PROFILES[index]!;
}

/** The static WEAPONS entry for admin_gun. The actual stats are overridden at runtime by the cycling profiles. */
export const ADMIN_GUN_WEAPON_CONFIG = {
  name: "Admin Gun",
  fireRate: 0.04,
  damage: ONE_SHOT,
  ammo: 999,
  maxAmmo: 999,
  spread: 5,
  bulletSpeed: 600,
  color: "#FF4444",
  isMelee: false,
  unlockScore: -1, // never unlocked by score; admin-only
};
