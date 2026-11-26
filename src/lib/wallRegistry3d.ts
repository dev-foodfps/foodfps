import { circleHitsWall, hitWall, pushOutOfWalls, removeBroken, type Wall } from "@/lib/buildWalls";

// Walls of the current 3D match, for bullets that live in their own components (Shooter1).
// World (x, z) maps to wall space (x*scale, z*scale).
export const active3DWalls: { walls: Wall[] | null; scale: number } = { walls: null, scale: 20 };

/** True when the point hits a wall; that wall takes one hit (and breaks when out of durability). */
export const enemyBulletHitsWall3D = (x: number, z: number, r = 0.25) => {
  const { walls, scale } = active3DWalls;
  if (!walls || walls.length === 0) return false;
  const w = walls.find((wl) => circleHitsWall(x * scale, z * scale, r * scale, wl));
  if (!w) return false;
  if (hitWall(w)) removeBroken(walls);
  return true;
};

/** Pushes a moving body (world x/z) out of built walls. */
export const pushOutOfWalls3D = (pos: { x: number; z: number }, r = 0.5) => {
  const { walls, scale } = active3DWalls;
  if (!walls || walls.length === 0) return;
  const q = { x: pos.x * scale, y: pos.z * scale };
  pushOutOfWalls(q, r * scale, walls);
  pos.x = q.x / scale; pos.z = q.y / scale;
};
