import type { GunDefinition } from "./weaponCatalog";

export interface CompatibleWeaponStats {
  name: string;
  description?: string | undefined;
  fireRate: number;
  damage: number;
  ammo: number;
  maxAmmo: number;
  spread: number;
  bulletSpeed: number;
  color: string;
  isMelee: boolean;
  unlockScore: number;
  reloadTime?: number | undefined;
  ownerOnly?: boolean | undefined;
}

export const shooterWeaponKey = (id: string) => `shooter1:${id}`;

export function toFoodWeapon(gun: GunDefinition): CompatibleWeaponStats {
  return {
    name: gun.name, fireRate: 1 / gun.fireRate, damage: gun.damage,
    ammo: gun.ammoCapacity, maxAmmo: gun.ammoCapacity,
    spread: 0, bulletSpeed: 600, color: gun.color,
    isMelee: false, unlockScore: -1,
    reloadTime: gun.reloadTime,
    ownerOnly: gun.ownerOnly,
  };
}

export function toShooterWeapon(key: string, stats: CompatibleWeaponStats): GunDefinition | null {
  // Shooter1's source has no melee/projectile-special engines; do not silently turn melee into guns.
  if (stats.isMelee || stats.fireRate <= 0 || stats.maxAmmo <= 0) return null;
  return {
    id: key, name: stats.name, damage: stats.damage, fireRate: 1 / stats.fireRate,
    ammoCapacity: stats.maxAmmo, reloadTime: stats.reloadTime ?? 3, color: stats.color,
    rarity: key === "admin_gun" ? "owner" : "common", icon: "🔫",
    ownerOnly: stats.ownerOnly,
  };
}

export const canManageShooter = (role: string) => role === "admin" || role === "owner";
export const canEquipShooterWeapon = (gun: GunDefinition, role: string) =>
  gun.id === "admin_gun" ? canManageShooter(role) : !gun.ownerOnly || role === "owner";