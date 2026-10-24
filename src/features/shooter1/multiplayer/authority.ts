// Host-authoritative rules for Shooter1 multiplayer.
// Clients only send intents (position, shot). The host runs these checks and
// is the only one who changes health, kills and deaths.
import { GUNS, type GunDefinition } from "../weaponCatalog";

/** FoodFPS Shooter1 default slots, same damage and cooldowns as the original game (rifle 2.5s, pistol 1.5s, AK-47 2s). */
export const DEFAULT_PVP_GUNS: GunDefinition[] = [
  { id: "default_rifle", name: "Rifle", damage: 1, fireRate: 1 / 2.5, ammoCapacity: 12, reloadTime: 2, color: "#888888", rarity: "common", icon: "" },
  { id: "default_pistol", name: "Pistol", damage: 2, fireRate: 1 / 1.5, ammoCapacity: 20, reloadTime: 2, color: "#888888", rarity: "common", icon: "" },
  { id: "default_ak47", name: "AK-47", damage: 5, fireRate: 1 / 2, ammoCapacity: 50, reloadTime: 2, color: "#888888", rarity: "common", icon: "" },
];
export const RESPAWN_DELAY_MS = 2000;
/** Only catalog or default guns exist on the host; owner-only guns are never allowed in PvP. */
export function resolvePvpGun(id: string): GunDefinition | null {
  const gun = DEFAULT_PVP_GUNS.find(g => g.id === id) ?? GUNS.find(g => g.id === id);
  return gun && !gun.ownerOnly ? gun : null;
}

export const MAX_HP = 100;
export const MAX_SHOT_RANGE = 200;
export const MAX_SPEED = 25; // world units per second, generous for sprint/jump
export const RESPAWN_IMMUNITY_MS = 5000;

export interface NetPlayer {
  id: string;
  username: string;
  x: number; y: number; z: number;
  hp: number;
  alive: boolean;
  kills: number;
  deaths: number;
  lastShotAt: number;
  lastMoveAt: number;
  spawnedAt: number;
  diedAt: number;
}

export interface ShotIntent { shooterId: string; targetId: string; gunId: string; at: number }
export type ShotResult = { ok: false; reason: string } | { ok: true; damage: number; killed: boolean };

export function newPlayer(id: string, username: string, now: number): NetPlayer {
  return { id, username, x: 0, y: 1, z: 0, hp: MAX_HP, alive: true, kills: 0, deaths: 0, lastShotAt: 0, lastMoveAt: now, spawnedAt: now, diedAt: 0 };
}

const dist = (a: NetPlayer, b: NetPlayer) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Validates and applies a shot. Mutates the players map on success. */
export function applyShot(players: Map<string, NetPlayer>, shot: ShotIntent, now: number): ShotResult {
  const shooter = players.get(shot.shooterId);
  const target = players.get(shot.targetId);
  if (!shooter || !target) return { ok: false, reason: "unknown_player" };
  if (shooter.id === target.id) return { ok: false, reason: "self" };
  if (!shooter.alive) return { ok: false, reason: "shooter_dead" };
  if (!target.alive) return { ok: false, reason: "target_dead" };
  const gun = resolvePvpGun(shot.gunId);
  if (!gun) return { ok: false, reason: "bad_gun" };
  const cooldownMs = 1000 / gun.fireRate;
  if (now - shooter.lastShotAt < cooldownMs * 0.9) return { ok: false, reason: "too_fast" };
  if (dist(shooter, target) > MAX_SHOT_RANGE) return { ok: false, reason: "out_of_range" };
  shooter.lastShotAt = now;
  if (now - target.spawnedAt < RESPAWN_IMMUNITY_MS) return { ok: true, damage: 0, killed: false };
  const damage = gun.damage; // damage always comes from the host's catalog, never the client
  target.hp = Math.max(0, target.hp - damage);
  let killed = false;
  if (target.hp === 0) { target.alive = false; target.diedAt = now; target.deaths++; shooter.kills++; killed = true; }
  return { ok: true, damage, killed };
}

/** Accepts a move only if it is physically possible since the last one. */
export function applyMove(p: NetPlayer, x: number, y: number, z: number, now: number): boolean {
  if (![x, y, z].every(Number.isFinite) || !p.alive) return false;
  const dt = Math.max(0.05, (now - p.lastMoveAt) / 1000);
  if (Math.hypot(x - p.x, z - p.z) > MAX_SPEED * dt) return false;
  p.x = x; p.y = y; p.z = z; p.lastMoveAt = now;
  return true;
}

/** Respawns a dead player in place (the game does not move the player on respawn) after the death delay. */
export function respawn(p: NetPlayer, now: number): boolean {
  if (p.alive || now - p.diedAt < RESPAWN_DELAY_MS) return false;
  p.hp = MAX_HP; p.alive = true; p.spawnedAt = now; p.lastMoveAt = now;
  return true;
}
