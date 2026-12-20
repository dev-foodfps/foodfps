import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { canPlaceWall, makeWall, WALL_COLORS, WALL_COST, WALL_KINDS, type Materials, type Wall, type WallKind } from "@/lib/buildWalls";

/**
 * Shared wall building for every game mode.
 * - Materials are saved on the account; kills award them through a server function.
 * - Q toggles build mode; while on, 1/2/3 pick wood/stone/metal (weapon keys are blocked) and the game must not shoot.
 * - The game loop reads wallsRef / buildModeRef and calls tryPlace on click.
 */
export const useWallBuilder = (kills: number, enabled = true) => {
  const [materials, setMaterials] = useState<Materials>({ wood: 0, stone: 0, metal: 0 });
  const materialsRef = useRef(materials);
  materialsRef.current = materials;
  const [buildMode, setBuildMode] = useState(false);
  const buildModeRef = useRef(false);
  const [kind, setKind] = useState<WallKind>("wood");
  const kindRef = useRef<WallKind>("wood");
  const wallsRef = useRef<Wall[]>([]);
  const lastKills = useRef(kills);
  const pendingKills = useRef(0);

  const apply = (d: any) => { if (d && typeof d.wood === "number") setMaterials({ wood: d.wood, stone: d.stone, metal: d.metal }); };

  useEffect(() => {
    if (!enabled) return;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("building_materials").select("wood,stone,metal").eq("user_id", user.id).maybeSingle();
      if (data) apply(data);
    })();
  }, [enabled]);

  // Kills → pending award (kills only ever go up within a match; a reset just re-bases).
  useEffect(() => {
    const d = kills - lastKills.current;
    lastKills.current = kills;
    if (enabled && d > 0) pendingKills.current += d;
  }, [kills, enabled]);

  // Flush awards in small batches (server allows at most 5 per call).
  useEffect(() => {
    if (!enabled) return;
    let busy = false;
    const id = window.setInterval(async () => {
      if (busy || pendingKills.current <= 0) return;
      busy = true;
      const n = Math.min(5, pendingKills.current);
      pendingKills.current -= n;
      const { data, error } = await (supabase.rpc as any)("award_kill_materials", { _kills: n });
      if (error) console.error("award_kill_materials failed:", error); else apply(data);
      busy = false;
    }, 1200);
    return () => window.clearInterval(id);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const k = e.key.toLowerCase();
      if (k === "q" && !e.repeat) {
        buildModeRef.current = !buildModeRef.current;
        setBuildMode(buildModeRef.current);
        return;
      }
      if (buildModeRef.current && (k === "1" || k === "2" || k === "3")) {
        e.stopImmediatePropagation();
        const next = WALL_KINDS[Number(k) - 1]!;
        kindRef.current = next;
        setKind(next);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [enabled]);

  const tryPlace = useCallback((px: number, py: number, r: number, angle: number) => {
    const wall = makeWall(kindRef.current, px, py, angle);
    const res = canPlaceWall(wall, { x: px, y: py, r }, wallsRef.current, materialsRef.current);
    if ("reason" in res) { toast.error(res.reason, { id: "wall-place" }); return false; }
    const k = wall.kind;
    wallsRef.current.push(wall);
    const m = { ...materialsRef.current, [k]: materialsRef.current[k] - WALL_COST };
    materialsRef.current = m;
    setMaterials(m);
    (supabase.rpc as any)("spend_wall_material", { _kind: k }).then(({ data, error }: any) => {
      if (error || !data?.ok) {
        wallsRef.current = wallsRef.current.filter((w) => w.id !== wall.id);
        if (data) apply(data);
        toast.error(`Not enough ${k}`, { id: "wall-place" });
      } else apply(data);
    });
    return true;
  }, []);

  const previewWall = useCallback((px: number, py: number, r: number, angle: number) => {
    const wall = makeWall(kindRef.current, px, py, angle);
    return { wall, ok: canPlaceWall(wall, { x: px, y: py, r }, wallsRef.current, materialsRef.current).ok };
  }, []);

  const toggleBuild = useCallback(() => { buildModeRef.current = !buildModeRef.current; setBuildMode(buildModeRef.current); }, []);
  const cycleKind = useCallback(() => { const n = WALL_KINDS[(WALL_KINDS.indexOf(kindRef.current) + 1) % 3]!; kindRef.current = n; setKind(n); }, []);

  return { materials, buildMode, buildModeRef, kind, wallsRef, tryPlace, previewWall, toggleBuild, cycleKind };
};

/** Touch controls: toggle build mode, cycle the material, place a wall. */
export const WallBuildTouch = ({ buildMode, kind, onToggle, onCycle, onPlace }: { buildMode: boolean; kind: WallKind; onToggle: () => void; onCycle: () => void; onPlace: () => void }) => (
  <div className="absolute left-2 top-14 z-20 flex flex-col gap-1">
    <button onClick={onToggle} className="rounded-lg bg-background/80 border border-border px-3 py-2 text-xs font-bold text-foreground">{buildMode ? "🔫 Shoot" : "🧱 Build"}</button>
    {buildMode && <button onClick={onCycle} className="rounded-lg bg-background/80 border border-border px-3 py-2 text-xs font-bold" style={{ color: WALL_COLORS[kind] }}>{kind}</button>}
    {buildMode && <button onClick={onPlace} className="rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground">Place</button>}
  </div>
);

export const WallBuildHud = ({ materials, buildMode, kind }: { materials: Materials; buildMode: boolean; kind: WallKind }) => (
  <div className="pointer-events-none absolute left-2 bottom-2 z-20 rounded-md bg-black/60 px-2 py-1 text-xs text-white">
    <div className="font-bold">{buildMode ? "🧱 BUILD MODE (Q to exit)" : "Q: build walls"}</div>
    <div className="flex gap-2">
      {WALL_KINDS.map((k, i) => (
        <span key={k} style={{ color: WALL_COLORS[k], fontWeight: buildMode && kind === k ? 800 : 400, textDecoration: buildMode && kind === k ? "underline" : "none" }}>
          {i + 1} {k} {materials[k]}
        </span>
      ))}
    </div>
  </div>
);
