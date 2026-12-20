import { useEffect, useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useWallBuilder, WallBuildHud, WallBuildTouch } from "@/hooks/useWallBuilder";
import { circleHitsWall, drawWallPreview, drawWalls, hitWall, pushOutOfWalls, removeBroken } from "@/lib/buildWalls";
import { tickMatchPotions } from "@/lib/matchPotions";

type P = { x: number; y: number; r?: number; radius?: number; angle?: number; hp?: number } | null;
type Ent = { x: number; y: number; r?: number; radius?: number };
const meleeHit = new WeakMap<object, number>();

/**
 * Wall building for 2D modes without changing their game loops beyond one tick() call.
 * - A capture-phase click handler places walls in build mode, so the mode's own shoot handler never fires.
 * - Walls are drawn on an overlay canvas exactly on top of the game canvas (same pixel size).
 * - tick() (called once per frame by the mode) pushes player/enemies out of walls and lets enemy bullets break walls.
 */
export const useWallLayer = (playerRef: RefObject<P>, canvasRef: RefObject<HTMLCanvasElement | null> | null, kills: number, touchscreenMode = false, enabled = true) => {
  const wb = useWallBuilder(kills, enabled);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Last mouse position in canvas pixels, for modes whose player has no aim angle.
  const mouseRef = useRef<{ x: number; y: number } | null>(null);
  const aimOf = (p: NonNullable<P>) => typeof p.angle === "number" ? p.angle
    : mouseRef.current ? Math.atan2(mouseRef.current.y - p.y, mouseRef.current.x - p.x) : 0;
  const radiusOf = (p: NonNullable<P>) => p.r ?? p.radius ?? 14;

  const place = () => {
    const p = playerRef.current;
    if (!p || (p.hp ?? 1) <= 0) return;
    wb.tryPlace(p.x, p.y, radiusOf(p), aimOf(p));
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const c = canvasRef?.current; if (!c) return;
      const r = c.getBoundingClientRect(); if (!r.width) return;
      mouseRef.current = { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) };
    };
    window.addEventListener("mousemove", onMove, true);
    return () => window.removeEventListener("mousemove", onMove, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // New match (component mount) starts with no walls.
  useEffect(() => { wb.wallsRef.current = []; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Build mode: clicks on the game canvas place a wall instead of shooting.
  useEffect(() => {
    // pointerdown (not mousedown): some modes cancel pointerdown, which suppresses mousedown;
    // cancelling it here also suppresses the mode's own mousedown shot.
    const onDown = (e: PointerEvent) => {
      if (!wb.buildModeRef.current || e.button !== 0) return;
      // 2D modes: only their game canvas. 3D modes (no canvasRef): any game canvas.
      if (canvasRef ? e.target !== canvasRef.current : !(e.target instanceof HTMLCanvasElement)) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      place();
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Entering build mode releases any held shot.
  useEffect(() => {
    if (wb.buildMode) window.dispatchEvent(new MouseEvent("mouseup", { button: 0 }));
  }, [wb.buildMode]);

  // Overlay follows the game canvas and draws walls + the placement preview.
  useEffect(() => {
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const c = canvasRef?.current, o = overlayRef.current, w = wrapRef.current;
      if (!c || !o || !w) return;
      const r = c.getBoundingClientRect();
      w.style.left = `${r.left}px`; w.style.top = `${r.top}px`; w.style.width = `${r.width}px`; w.style.height = `${r.height}px`;
      if (o.width !== c.width) o.width = c.width;
      if (o.height !== c.height) o.height = c.height;
      const ctx = o.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, o.width, o.height);
      drawWalls(ctx, wb.wallsRef.current);
      const p = playerRef.current;
      if (wb.buildModeRef.current && p && (p.hp ?? 1) > 0) {
        const pv = wb.previewWall(p.x, p.y, radiusOf(p), aimOf(p));
        drawWallPreview(ctx, pv.wall, pv.ok);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tick = (player: Ent | null | undefined, enemies?: Ent[] | null, enemyBullets?: Ent[] | null, onHealth?: (hp: number) => void) => {
    if (player) tickMatchPotions(player, onHealth);
    const walls = wb.wallsRef.current;
    if (walls.length === 0) return;
    if (player) pushOutOfWalls(player, player.r ?? player.radius ?? 14, walls);
    let broke = false;
    // Enemies pressing against a wall hit it once per second (melee enemies can break walls too).
    if (enemies) {
      const now = performance.now();
      for (const e of enemies) {
        if (!e || typeof e.x !== "number") continue;
        const r = e.r ?? e.radius ?? 16;
        const w = walls.find((wl) => circleHitsWall(e.x, e.y, r + 2, wl));
        if (w) {
          const key = (e as any).src ?? e;
          const last = meleeHit.get(key) ?? 0;
          if (now - last >= 1000) { meleeHit.set(key, now); if (hitWall(w)) broke = true; }
        }
        pushOutOfWalls(e, r, walls);
      }
    }
    if (enemyBullets) {
      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i]!;
        const w = walls.find((wl) => circleHitsWall(b.x, b.y, b.r ?? 6, wl));
        if (w) { if (hitWall(w)) broke = true; enemyBullets.splice(i, 1); }
      }
    }
    if (broke) removeBroken(walls);
  };

  // 3D modes have no 2D canvas: the HUD sits in the screen's bottom-left corner instead.
  const layer = !enabled ? null : createPortal(
    <div ref={wrapRef} className={`pointer-events-none fixed ${canvasRef ? "z-30" : "z-50"}`} style={canvasRef ? { left: 0, top: 0, width: 0, height: 0 } : { left: 8, bottom: 90, width: 260, height: 120 }}>
      <canvas ref={overlayRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      <WallBuildHud materials={wb.materials} buildMode={wb.buildMode} kind={wb.kind} />
      {touchscreenMode && (
        <div className="pointer-events-auto">
          <WallBuildTouch buildMode={wb.buildMode} kind={wb.kind} onToggle={wb.toggleBuild} onCycle={wb.cycleKind} onPlace={place} />
        </div>
      )}
    </div>,
    document.body,
  );

  /**
   * 3D modes: same rules on the ground plane. World (x, z) maps to 2D (x*S, z*S); forward is (sin a, cos a).
   * Positions pushed out of walls are written back; enemy bullets that hit a wall are removed in place.
   */
  const tick3D = (S: number, p: { x: number; z: number; r: number; angle: number; hp?: number } | null, enemies?: { x: number; z: number; r: number }[] | null, enemyBullets?: { x: number; z: number; r: number }[] | null) => {
    if (p) playerRef.current && Object.assign(playerRef.current as object, { x: p.x * S, y: p.z * S, r: p.r * S, angle: Math.PI / 2 - p.angle, hp: p.hp ?? 1 });
    if (wb.wallsRef.current.length === 0) return;
    const P = p ? { x: p.x * S, y: p.z * S, r: p.r * S } : null;
    const E = enemies ? enemies.map((e) => ({ x: e.x * S, y: e.z * S, r: e.r * S, src: e })) : null;
    const B = enemyBullets ? enemyBullets.map((b) => ({ x: b.x * S, y: b.z * S, r: b.r * S, src: b })) : null;
    tick(P, E as any, B as any);
    if (p && P) { p.x = P.x / S; p.z = P.y / S; }
    if (E) for (const e of E) { e.src.x = e.x / S; e.src.z = e.y / S; }
    if (enemyBullets && B) {
      const keep = new Set(B.map((b) => b.src));
      for (let i = enemyBullets.length - 1; i >= 0; i--) if (!keep.has(enemyBullets[i]!)) enemyBullets.splice(i, 1);
    }
  };

  return { tick, tick3D, layer, buildModeRef: wb.buildModeRef, wallsRef: wb.wallsRef };
};
