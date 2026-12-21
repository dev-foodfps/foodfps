import { useEffect, useRef, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useWallBuilder, WallBuildHud, WallBuildTouch } from './useTemporaryWallBuilder';
import { circleHitsWall, drawWallPreview, drawWalls, hitWall, pushOutOfWalls, removeBroken } from '@/lib/buildWalls';
import { tickMatchPotions } from '@/lib/matchPotions';

type P = { x: number; y: number; r?: number; radius?: number; angle?: number; hp?: number } | null;
type Ent = { x: number; y: number; r?: number; radius?: number };
const meleeHit = new WeakMap<object, number>();

/** Normal wall-layer behavior using only the temporary match-local material store. */
export const useWallLayer = (playerRef: RefObject<P>, canvasRef: RefObject<HTMLCanvasElement | null> | null, kills: number, touchscreenMode = false, enabled = true) => {
  const wb = useWallBuilder(kills, enabled);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const mouseRef = useRef<{ x: number; y: number } | null>(null);
  const aimOf = (p: NonNullable<P>) => typeof p.angle === 'number' ? p.angle
    : mouseRef.current ? Math.atan2(mouseRef.current.y - p.y, mouseRef.current.x - p.x) : 0;
  const radiusOf = (p: NonNullable<P>) => p.r ?? p.radius ?? 14;
  const place = () => {
    const p = playerRef.current;
    if (!p || (p.hp ?? 1) <= 0) return;
    wb.tryPlace(p.x, p.y, radiusOf(p), aimOf(p));
  };

  useEffect(() => {
    const onMove = (event: MouseEvent) => {
      const canvas = canvasRef?.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      mouseRef.current = { x: (event.clientX - rect.left) * (canvas.width / rect.width), y: (event.clientY - rect.top) * (canvas.height / rect.height) };
    };
    window.addEventListener('mousemove', onMove, true);
    return () => window.removeEventListener('mousemove', onMove, true);
  }, []);

  useEffect(() => { wb.wallsRef.current = []; }, []);
  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      if (!wb.buildModeRef.current || event.button !== 0) return;
      if (canvasRef ? event.target !== canvasRef.current : !(event.target instanceof HTMLCanvasElement)) return;
      event.stopImmediatePropagation();
      event.preventDefault();
      place();
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, []);
  useEffect(() => {
    if (wb.buildMode) window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
  }, [wb.buildMode]);

  useEffect(() => {
    let frameId = 0;
    const frame = () => {
      frameId = requestAnimationFrame(frame);
      const canvas = canvasRef?.current, overlay = overlayRef.current, wrap = wrapRef.current;
      if (!canvas || !overlay || !wrap) return;
      const rect = canvas.getBoundingClientRect();
      wrap.style.left = `${rect.left}px`; wrap.style.top = `${rect.top}px`; wrap.style.width = `${rect.width}px`; wrap.style.height = `${rect.height}px`;
      if (overlay.width !== canvas.width) overlay.width = canvas.width;
      if (overlay.height !== canvas.height) overlay.height = canvas.height;
      const context = overlay.getContext('2d');
      if (!context) return;
      context.clearRect(0, 0, overlay.width, overlay.height);
      drawWalls(context, wb.wallsRef.current);
      const player = playerRef.current;
      if (wb.buildModeRef.current && player && (player.hp ?? 1) > 0) {
        const preview = wb.previewWall(player.x, player.y, radiusOf(player), aimOf(player));
        drawWallPreview(context, preview.wall, preview.ok);
      }
    };
    frameId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(frameId);
  }, []);

  const tick = (player: Ent | null | undefined, enemies?: Ent[] | null, enemyBullets?: Ent[] | null, onHealth?: (hp: number) => void) => {
    if (player) tickMatchPotions(player, onHealth);
    const walls = wb.wallsRef.current;
    if (walls.length === 0) return;
    if (player) pushOutOfWalls(player, player.r ?? player.radius ?? 14, walls);
    let broke = false;
    if (enemies) {
      const now = performance.now();
      for (const enemy of enemies) {
        if (!enemy || typeof enemy.x !== 'number') continue;
        const radius = enemy.r ?? enemy.radius ?? 16;
        const wall = walls.find(candidate => circleHitsWall(enemy.x, enemy.y, radius + 2, candidate));
        if (wall) {
          const key = (enemy as any).src ?? enemy;
          const last = meleeHit.get(key) ?? 0;
          if (now - last >= 1000) { meleeHit.set(key, now); if (hitWall(wall)) broke = true; }
        }
        pushOutOfWalls(enemy, radius, walls);
      }
    }
    if (enemyBullets) {
      for (let index = enemyBullets.length - 1; index >= 0; index--) {
        const bullet = enemyBullets[index]!;
        const wall = walls.find(candidate => circleHitsWall(bullet.x, bullet.y, bullet.r ?? 6, candidate));
        if (wall) { if (hitWall(wall)) broke = true; enemyBullets.splice(index, 1); }
      }
    }
    if (broke) removeBroken(walls);
  };

  const layer = !enabled ? null : createPortal(
    <div ref={wrapRef} className={`pointer-events-none fixed ${canvasRef ? 'z-30' : 'z-50'}`} style={canvasRef ? { left: 0, top: 0, width: 0, height: 0 } : { left: 8, bottom: 90, width: 260, height: 120 }}>
      <canvas ref={overlayRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      <WallBuildHud materials={wb.materials} buildMode={wb.buildMode} kind={wb.kind} />
      {touchscreenMode && <div className="pointer-events-auto"><WallBuildTouch buildMode={wb.buildMode} kind={wb.kind} onToggle={wb.toggleBuild} onCycle={wb.cycleKind} onPlace={place} /></div>}
    </div>, document.body,
  );

  const tick3D = (scale: number, player: { x: number; z: number; r: number; angle: number; hp?: number } | null, enemies?: { x: number; z: number; r: number }[] | null, enemyBullets?: { x: number; z: number; r: number }[] | null) => {
    if (player) playerRef.current && Object.assign(playerRef.current as object, { x: player.x * scale, y: player.z * scale, r: player.r * scale, angle: Math.PI / 2 - player.angle, hp: player.hp ?? 1 });
    if (wb.wallsRef.current.length === 0) return;
    const mappedPlayer = player ? { x: player.x * scale, y: player.z * scale, r: player.r * scale } : null;
    const mappedEnemies = enemies ? enemies.map(enemy => ({ x: enemy.x * scale, y: enemy.z * scale, r: enemy.r * scale, src: enemy })) : null;
    const mappedBullets = enemyBullets ? enemyBullets.map(bullet => ({ x: bullet.x * scale, y: bullet.z * scale, r: bullet.r * scale, src: bullet })) : null;
    tick(mappedPlayer, mappedEnemies as any, mappedBullets as any);
    if (player && mappedPlayer) { player.x = mappedPlayer.x / scale; player.z = mappedPlayer.y / scale; }
    if (mappedEnemies) for (const enemy of mappedEnemies) { enemy.src.x = enemy.x / scale; enemy.src.z = enemy.y / scale; }
    if (enemyBullets && mappedBullets) {
      const keep = new Set(mappedBullets.map(bullet => bullet.src));
      for (let index = enemyBullets.length - 1; index >= 0; index--) if (!keep.has(enemyBullets[index]!)) enemyBullets.splice(index, 1);
    }
  };
  return { tick, tick3D, layer, buildModeRef: wb.buildModeRef, wallsRef: wb.wallsRef };
};
