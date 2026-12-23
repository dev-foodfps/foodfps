import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { canPlaceWall, makeWall, WALL_COST, WALL_KINDS, type Materials, type Wall, type WallKind } from '@/lib/buildWalls';
export { WallBuildHud, WallBuildTouch } from '@/hooks/useWallBuilder';

/** The normal wall rules with match-local materials instead of account RPCs. */
export const useWallBuilder = (kills: number, enabled = true) => {
  const [materials, setMaterials] = useState<Materials>({ wood: 0, stone: 0, metal: 0 });
  const materialsRef = useRef(materials);
  materialsRef.current = materials;
  const [buildMode, setBuildMode] = useState(false);
  const buildModeRef = useRef(false);
  const [kind, setKind] = useState<WallKind>('wood');
  const kindRef = useRef<WallKind>('wood');
  const wallsRef = useRef<Wall[]>([]);
  const lastKills = useRef(kills);

  useEffect(() => {
    const count = Math.max(0, kills - lastKills.current);
    lastKills.current = kills;
    if (!enabled || count <= 0) return;
    const next = { ...materialsRef.current };
    // About ten materials per kill; metal remains the rarest, exactly as in normal play.
    for (let i = 0; i < count * 10; i += 1) {
      const roll = Math.random();
      if (roll < 0.1) next.metal += 1;
      else if (roll < 0.4) next.stone += 1;
      else next.wood += 1;
    }
    materialsRef.current = next;
    setMaterials(next);
  }, [kills, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const key = event.key.toLowerCase();
      if (key === 'q' && !event.repeat) {
        buildModeRef.current = !buildModeRef.current;
        setBuildMode(buildModeRef.current);
        return;
      }
      if (buildModeRef.current && ['1', '2', '3'].includes(key)) {
        event.stopImmediatePropagation();
        const next = WALL_KINDS[Number(key) - 1]!;
        kindRef.current = next;
        setKind(next!);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [enabled]);

  const tryPlace = useCallback((px: number, py: number, r: number, angle: number) => {
    const wall = makeWall(kindRef.current, px, py, angle);
    const result = canPlaceWall(wall, { x: px, y: py, r }, wallsRef.current, materialsRef.current);
    if ('reason' in result) { toast.error(result.reason, { id: 'wall-place' }); return false; }
    wallsRef.current.push(wall);
    const selected = wall.kind;
    const next = { ...materialsRef.current, [selected]: materialsRef.current[selected] - WALL_COST };
    materialsRef.current = next;
    setMaterials(next);
    return true;
  }, []);

  const previewWall = useCallback((px: number, py: number, r: number, angle: number) => {
    const wall = makeWall(kindRef.current, px, py, angle);
    return { wall, ok: canPlaceWall(wall, { x: px, y: py, r }, wallsRef.current, materialsRef.current).ok };
  }, []);
  const toggleBuild = useCallback(() => { buildModeRef.current = !buildModeRef.current; setBuildMode(buildModeRef.current); }, []);
  const cycleKind = useCallback(() => {
    const next = WALL_KINDS[(WALL_KINDS.indexOf(kindRef.current) + 1) % 3]!;
    kindRef.current = next;
    setKind(next!);
  }, []);
  return { materials, buildMode, buildModeRef, kind, wallsRef, tryPlace, previewWall, toggleBuild, cycleKind };
};
