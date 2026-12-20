// Shared wall-building rules used by every game mode.
// Q toggles build mode (no shooting), 1/2/3 pick wood/stone/metal, click places a wall.

export type WallKind = "wood" | "stone" | "metal";
export const WALL_KINDS: WallKind[] = ["wood", "stone", "metal"];
export const WALL_COST = 3;
/** Enemy hits a wall can take before breaking. */
export const WALL_DURABILITY: Record<WallKind, number> = { wood: 4, stone: 5.5, metal: 7 };
export const WALL_COLORS: Record<WallKind, string> = { wood: "#a16207", stone: "#78716c", metal: "#94a3b8" };
export const WALL_LENGTH = 64;
export const WALL_THICKNESS = 14;
export const WALL_PLACE_DISTANCE = 50;

export interface Wall { id: number; kind: WallKind; x: number; y: number; w: number; h: number; hp: number; }
export interface Materials { wood: number; stone: number; metal: number; }

let nextId = 1;

/** Wall in front of the player, facing the aim: aiming sideways makes an upright wall, aiming up/down a flat one. */
export const makeWall = (kind: WallKind, px: number, py: number, angle: number): Wall => {
  const cx = px + Math.cos(angle) * WALL_PLACE_DISTANCE;
  const cy = py + Math.sin(angle) * WALL_PLACE_DISTANCE;
  const upright = Math.abs(Math.cos(angle)) >= Math.abs(Math.sin(angle));
  const w = upright ? WALL_THICKNESS : WALL_LENGTH;
  const h = upright ? WALL_LENGTH : WALL_THICKNESS;
  return { id: nextId++, kind, x: cx - w / 2, y: cy - h / 2, w, h, hp: WALL_DURABILITY[kind] };
};

export const pointInWall = (x: number, y: number, w: Wall) => x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h;

export const circleHitsWall = (x: number, y: number, r: number, w: Wall) => {
  const nx = Math.max(w.x, Math.min(x, w.x + w.w));
  const ny = Math.max(w.y, Math.min(y, w.y + w.h));
  const dx = x - nx, dy = y - ny;
  return dx * dx + dy * dy < r * r;
};

/** Push a circle out of any walls it overlaps (for players and enemies). */
export const pushOutOfWalls = (e: { x: number; y: number }, r: number, walls: Wall[]) => {
  for (const w of walls) {
    if (!circleHitsWall(e.x, e.y, r, w)) continue;
    const left = e.x + r - w.x, right = w.x + w.w - (e.x - r);
    const top = e.y + r - w.y, bottom = w.y + w.h - (e.y - r);
    const m = Math.min(left, right, top, bottom);
    if (m === left) e.x -= left; else if (m === right) e.x += right; else if (m === top) e.y -= top; else e.y += bottom;
  }
};

/** Boxed in = every one of 16 directions is blocked by a wall within 110 px. */
export const isBoxedIn = (px: number, py: number, walls: Wall[]) => {
  if (walls.length === 0) return false;
  for (let d = 0; d < 16; d++) {
    const a = (d / 16) * Math.PI * 2;
    let blocked = false;
    for (let t = 6; t <= 110 && !blocked; t += 4) {
      const x = px + Math.cos(a) * t, y = py + Math.sin(a) * t;
      if (walls.some((w) => pointInWall(x, y, w))) blocked = true;
    }
    if (!blocked) return false;
  }
  return true;
};

export type PlaceResult = { ok: true } | { ok: false; reason: string };

export const canPlaceWall = (wall: Wall, player: { x: number; y: number; r: number }, walls: Wall[], mats: Materials): PlaceResult => {
  if (mats[wall.kind] < WALL_COST) return { ok: false, reason: `Need ${WALL_COST} ${wall.kind}` };
  if (circleHitsWall(player.x, player.y, player.r, wall)) return { ok: false, reason: "Too close" };
  if (walls.some((w) => w.x < wall.x + wall.w && w.x + w.w > wall.x && w.y < wall.y + wall.h && w.y + w.h > wall.y)) return { ok: false, reason: "Wall already there" };
  if (isBoxedIn(player.x, player.y, [...walls, wall])) return { ok: false, reason: "You can't box yourself in" };
  return { ok: true };
};

/** One enemy hit. Returns true when the wall breaks. */
export const hitWall = (w: Wall, dmg = 1) => { w.hp -= dmg; return w.hp <= 0; };

/** Remove broken walls in place. */
export const removeBroken = (walls: Wall[]) => { for (let i = walls.length - 1; i >= 0; i--) if (walls[i]!.hp <= 0) walls.splice(i, 1); };

export const drawWalls = (ctx: CanvasRenderingContext2D, walls: Wall[]) => {
  for (const w of walls) {
    ctx.save();
    ctx.fillStyle = WALL_COLORS[w.kind];
    ctx.globalAlpha = 0.45 + 0.55 * Math.max(0, w.hp / WALL_DURABILITY[w.kind]);
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(0,0,0,0.6)";
    ctx.lineWidth = 2;
    ctx.strokeRect(w.x, w.y, w.w, w.h);
    ctx.restore();
  }
};

/** Ghost preview of the wall that would be placed. */
export const drawWallPreview = (ctx: CanvasRenderingContext2D, wall: Wall, ok: boolean) => {
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = ok ? WALL_COLORS[wall.kind] : "#ef4444";
  ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
  ctx.restore();
};
