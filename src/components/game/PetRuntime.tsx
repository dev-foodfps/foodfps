// PetRuntime — visible overlay that drives the equipped pet during gameplay.
//
// Behavior (per latest spec):
//   • The pet sprite floats next to the player and rotates to face the cursor.
//   • Non-Dragon pets fire ON CLICK/TAP — the player taps anywhere on the
//     game viewport and the pet shoots a projectile toward that spot.
//     The projectile damages the closest enemy near the click point (so the
//     pet behaves like a player-aimable weapon). No reload / charge time.
//   • Dragon pets keep their 5 hotkey moves (1–5), but each move now plays a
//     fullscreen animation/AoE visual so the player can SEE the effect.
//   • Per-pet level (from `pet_upgrades`) scales damage AND effective HP
//     contribution (lifesteal heal scales with level).
//
// Rendering is intentionally gated by GameMode in Index.tsx so this overlay
// never appears on the hub/lobby.

import { useEffect, useRef, useState, useCallback } from "react";
import { useEquippedPet } from "@/hooks/useEquippedPet";
import { RARITY_COLORS, type Pet, type DragonMove, type PetRarity } from "@/utils/petRegistry";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface FoodFpsState {
  mode?: string;
  canvas?: { w: number; h: number };
  canvasSize?: { w: number; h: number };
  player?: { x: number; y: number; hp: number; maxHp: number };
  enemies?: Array<{ id: string; x: number; y: number; hp: number; dist: number }>;
  pet?: {
    damageEnemy: (id: string, dmg: number) => boolean;
    stunEnemy: (id: string, seconds: number) => void;
    stunAll: (seconds: number) => void;
    knockback: (cx: number, cy: number, radius: number, force: number, dmg: number) => void;
    aoeDamage: (cx: number, cy: number, radius: number, dmg: number) => void;
    spawnCloneOf: (id: string) => void;
    healPlayerToFull: () => void;
  };
}

const getState = (): FoodFpsState => ((window as any).__foodfps as FoodFpsState) || {};
const findCanvas = (): HTMLCanvasElement | null =>
  document.querySelector("canvas") as HTMLCanvasElement | null;

// game-space → screen
const worldToScreen = (
  x: number,
  y: number,
  canvas: HTMLCanvasElement,
  state: FoodFpsState
): { sx: number; sy: number } => {
  const rect = canvas.getBoundingClientRect();
  const cw = state.canvasSize?.w || state.canvas?.w || canvas.width;
  const ch = state.canvasSize?.h || state.canvas?.h || canvas.height;
  return {
    sx: rect.left + (x / cw) * rect.width,
    sy: rect.top + (y / ch) * rect.height,
  };
};

// screen → game-space
const screenToWorld = (
  sx: number,
  sy: number,
  canvas: HTMLCanvasElement,
  state: FoodFpsState
): { x: number; y: number } => {
  const rect = canvas.getBoundingClientRect();
  const cw = state.canvasSize?.w || state.canvas?.w || canvas.width;
  const ch = state.canvasSize?.h || state.canvas?.h || canvas.height;
  return {
    x: ((sx - rect.left) / rect.width) * cw,
    y: ((sy - rect.top) / rect.height) * ch,
  };
};

interface CooldownMap {
  [key: string]: number;
}

// Damage scaling per rarity — higher rarity = stronger weapon.
const RARITY_DMG_MULT: Record<PetRarity, number> = {
  common: 1.0,
  rare: 1.5,
  epic: 2.5,
  legendary: 4.0,
  dragon: 8.0,
};

// Per-upgrade-level multiplier. Level 1 = 1.0×, level 10 = 2.8×.
const levelMultiplier = (level: number): number => 1 + (Math.max(1, level) - 1) * 0.2;

interface PetProjectile {
  id: number;
  sx0: number;
  sy0: number;
  // Click-mode projectiles travel to a fixed screen point; on landing we
  // damage the enemy closest to that point (within a forgiving radius).
  targetSx: number;
  targetSy: number;
  // World-space landing point (for AoE / area pickup of nearest enemy).
  worldX: number;
  worldY: number;
  startedAt: number;
  travelMs: number;
  color: string;
  size: number;
  damage: number;
  applied: boolean;
}

let __projectileSeq = 1;

export const PetRuntime = () => {
  const pet = useEquippedPet();
  const [, force] = useState(0);
  const cooldownsRef = useRef<CooldownMap>({});
  const spritePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const aimAngleRef = useRef<number>(0);
  const cursorRef = useRef<{ sx: number; sy: number } | null>(null);
  const rafRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const spriteInnerRef = useRef<HTMLDivElement | null>(null);
  const projectilesRef = useRef<PetProjectile[]>([]);
  const projLayerRef = useRef<HTMLDivElement | null>(null);
  const fxLayerRef = useRef<HTMLDivElement | null>(null);
  const [petLevel, setPetLevel] = useState<number>(1);

  // Load upgrade level for the equipped pet.
  useEffect(() => {
    if (!pet) {
      setPetLevel(1);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data } = await supabase
        .from("pet_upgrades" as any)
        .select("level")
        .eq("user_id", auth.user.id)
        .eq("pet_id", pet.id)
        .maybeSingle();
      if (cancelled) return;
      setPetLevel(((data as any)?.level as number) || 1);
    })();
    // Live update if user upgrades while in-game.
    const ch = supabase
      .channel(`pet_upgrade_${pet.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pet_upgrades", filter: `pet_id=eq.${pet.id}` },
        (payload: any) => {
          const row = payload.new || payload.old;
          if (row?.level) setPetLevel(row.level);
        }
      )
      .subscribe();
    return () => {
      cancelled = true;
      supabase.removeChannel(ch);
    };
  }, [pet]);

  // Cursor tracking + tap-to-fire.
  useEffect(() => {
    if (!pet) return;

    const onMove = (e: MouseEvent | TouchEvent) => {
      if (e instanceof TouchEvent) {
        if (e.touches.length === 0) return;
        cursorRef.current = { sx: e.touches[0]!.clientX, sy: e.touches[0]!.clientY };
      } else {
        cursorRef.current = { sx: e.clientX, sy: e.clientY };
      }
    };

    // Click anywhere on the game canvas -> pet shoots toward that point.
    const onClick = (e: MouseEvent | TouchEvent) => {
      if (pet.rarity === "dragon") return; // dragon uses hotkeys
      const canvas = findCanvas();
      if (!canvas) return;
      // Only respond to clicks on the canvas itself (don't fire when user
      // clicks on UI buttons/HUD overlays).
      const target = (e.target as HTMLElement) || null;
      if (!target) return;
      if (target.tagName !== "CANVAS") return;

      let sx: number, sy: number;
      if (e instanceof TouchEvent) {
        if (e.changedTouches.length === 0) return;
        sx = e.changedTouches[0]!.clientX;
        sy = e.changedTouches[0]!.clientY;
      } else {
        sx = e.clientX;
        sy = e.clientY;
      }
      firePetShot(pet, petLevel, sx, sy, canvas, getState(), spritePosRef.current);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("mousedown", onClick);
    window.addEventListener("touchstart", onClick, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("mousedown", onClick);
      window.removeEventListener("touchstart", onClick);
    };
  }, [pet, petLevel]);

  // Sprite follow + aim (toward cursor, fall back to nearest enemy).
  useEffect(() => {
    if (!pet) return;
    let stopped = false;
    __projectilesRef = projectilesRef.current;

    const tick = () => {
      if (stopped) return;
      const state = getState();
      const canvas = findCanvas();
      const player = state.player;

      if (canvas && player && containerRef.current) {
        const { sx, sy } = worldToScreen(player.x, player.y, canvas, state);
        const target = { x: sx + 36, y: sy - 30 };
        spritePosRef.current.x += (target.x - spritePosRef.current.x) * 0.18;
        spritePosRef.current.y += (target.y - spritePosRef.current.y) * 0.18;
        containerRef.current.style.transform = `translate(${spritePosRef.current.x - 18}px, ${spritePosRef.current.y - 18}px)`;
        containerRef.current.style.opacity = "1";

        // Aim: prefer cursor; otherwise nearest live enemy.
        let aimSx: number | null = null, aimSy: number | null = null;
        if (cursorRef.current) {
          aimSx = cursorRef.current.sx;
          aimSy = cursorRef.current.sy;
        } else if (state.enemies && state.enemies.length > 0) {
          let bd = Infinity;
          let best: { x: number; y: number } | null = null;
          for (const e of state.enemies) {
            if (e.hp <= 0) continue;
            if (e.dist < bd) { bd = e.dist; best = { x: e.x, y: e.y }; }
          }
          if (best) {
            const proj = worldToScreen(best.x, best.y, canvas, state);
            aimSx = proj.sx; aimSy = proj.sy;
          }
        }
        if (aimSx != null && aimSy != null && spriteInnerRef.current) {
          const dx = aimSx - spritePosRef.current.x;
          const dy = aimSy - spritePosRef.current.y;
          const desired = Math.atan2(dy, dx);
          let diff = desired - aimAngleRef.current;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          aimAngleRef.current += diff * 0.35;
          spriteInnerRef.current.style.transform = `rotate(${aimAngleRef.current}rad)`;
        }
      } else if (containerRef.current) {
        containerRef.current.style.opacity = "0";
      }

      animateProjectiles(projLayerRef.current, projectilesRef.current, canvas, getState(), petLevel);

      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      stopped = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (projLayerRef.current) projLayerRef.current.innerHTML = "";
      projectilesRef.current = [];
      __projectilesRef = null;
    };
  }, [pet, petLevel]);

  // Dragon move handler
  const tryDragonMove = useCallback(
    (slot: number) => {
      if (!pet || pet.rarity !== "dragon") return;
      const moves = pet.move_data.moves;
      if (!moves) return;
      const move = moves.find((m) => m.slot === slot);
      if (!move) return;
      const now = performance.now();
      const last = cooldownsRef.current[move.key] || 0;
      const cdMs = move.cooldown * 1000;
      if (now - last < cdMs) {
        const remaining = Math.ceil((cdMs - (now - last)) / 1000);
        toast.info(`${move.name} ready in ${remaining}s`);
        return;
      }
      const state = getState();
      if (!state.pet || !state.player) {
        toast.error("No active match");
        return;
      }
      const ok = executeDragonMove(move, state, pet, petLevel, fxLayerRef.current, findCanvas());
      if (ok) {
        cooldownsRef.current[move.key] = now;
        force((n) => n + 1);
      }
    },
    [pet, petLevel]
  );

  useEffect(() => {
    if (!pet || pet.rarity !== "dragon") return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const k = e.key;
      if (k >= "1" && k <= "5") tryDragonMove(parseInt(k, 10));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pet, tryDragonMove]);

  if (!pet) return null;

  return (
    <>
      {/* Projectile + FX layers */}
      <div ref={projLayerRef} className="pointer-events-none fixed inset-0 z-[39]" aria-hidden />
      <div ref={fxLayerRef} className="pointer-events-none fixed inset-0 z-[41]" aria-hidden />

      {/* Pet sprite */}
      <div
        ref={containerRef}
        className="pointer-events-none fixed top-0 left-0 z-[40] transition-opacity"
        style={{ width: 36, height: 36, opacity: 0 }}
      >
        <div
          ref={spriteInnerRef}
          className="w-9 h-9 rounded-full flex items-center justify-center text-xl shadow-lg border-2 relative"
          style={{
            background: `radial-gradient(circle, ${pet.color}40, ${pet.color}10)`,
            borderColor: RARITY_COLORS[pet.rarity],
            filter: `drop-shadow(0 0 6px ${RARITY_COLORS[pet.rarity]})`,
            transition: "transform 80ms linear",
          }}
        >
          <span style={{ textShadow: "0 0 4px rgba(0,0,0,0.8)" }}>{pet.emoji}</span>
          {/* Lv badge */}
          {petLevel > 1 && (
            <span
              className="absolute -top-1 -right-1 text-[8px] font-bold px-1 rounded-full"
              style={{
                background: RARITY_COLORS[pet.rarity],
                color: "white",
                lineHeight: 1.2,
              }}
            >
              {petLevel}
            </span>
          )}
          {/* Aim barrel */}
          <span
            className="absolute"
            style={{
              left: "100%", top: "50%",
              width: 6, height: 6, marginLeft: -3, marginTop: -3,
              borderRadius: "50%",
              background: RARITY_COLORS[pet.rarity],
              boxShadow: `0 0 6px ${RARITY_COLORS[pet.rarity]}`,
            }}
          />
        </div>
      </div>

      {/* Dragon HUD */}
      {pet.rarity === "dragon" && pet.move_data.moves && (
        <DragonHUD pet={pet} cooldownsRef={cooldownsRef} onUse={tryDragonMove} />
      )}
    </>
  );
};

// ─── Damage / projectile firing ─────────────────────────────────────────────

const computeDamage = (pet: Pet, level: number): number => {
  const mult = RARITY_DMG_MULT[pet.rarity] ?? 1;
  return Math.max(1, Math.round(pet.damage * mult * levelMultiplier(level)));
};

// Click-to-fire: player tapped (sx, sy) on the canvas. Send a projectile.
const firePetShot = (
  pet: Pet,
  level: number,
  targetSx: number,
  targetSy: number,
  canvas: HTMLCanvasElement,
  state: FoodFpsState,
  spritePos: { x: number; y: number }
) => {
  if (!state.pet) return;
  const md = pet.move_data;
  const dmg = computeDamage(pet, level);
  const color = pet.color || RARITY_COLORS[pet.rarity];
  const world = screenToWorld(targetSx, targetSy, canvas, state);

  const make = (overrides: Partial<PetProjectile> = {}): PetProjectile => ({
    id: __projectileSeq++,
    sx0: spritePos.x,
    sy0: spritePos.y,
    targetSx, targetSy,
    worldX: world.x, worldY: world.y,
    startedAt: performance.now(),
    travelMs: 220,
    color,
    size: 8,
    damage: dmg,
    applied: false,
    ...overrides,
  });

  // For multishot/tri_laser/pierce we still fan out, but all toward the
  // tapped point with slight spread/offset so the visuals match.
  const pushOne = (p: PetProjectile) => {
    (p as any)._petTag = { moveType: pet.move_type, md, color };
    if (__projectilesRef) __projectilesRef.push(p);
  };

  switch (pet.move_type) {
    case "multishot": {
      const shots = md.shots ?? 3;
      for (let i = 0; i < shots; i++) {
        const dx = (i - (shots - 1) / 2) * 18;
        const dy = (i - (shots - 1) / 2) * 8;
        pushOne(make({ targetSx: targetSx + dx, targetSy: targetSy + dy }));
      }
      break;
    }
    case "tri_laser": {
      const beams = md.beams ?? 3;
      for (let i = 0; i < beams; i++) {
        const dx = (i - (beams - 1) / 2) * 24;
        pushOne(make({ targetSx: targetSx + dx, targetSy, size: 6, travelMs: 140 }));
      }
      break;
    }
    case "pierce": {
      pushOne(make({ size: 10 }));
      break;
    }
    default: {
      pushOne(make());
    }
  }
};

// Animate projectiles toward their fixed screen target. On landing, find the
// closest live enemy near (worldX, worldY) and damage it.
const animateProjectiles = (
  layer: HTMLDivElement | null,
  projectiles: PetProjectile[],
  canvas: HTMLCanvasElement | null,
  state: FoodFpsState,
  level: number
) => {
  if (!layer) return;
  const now = performance.now();
  const existing = new Map<number, HTMLDivElement>();
  layer.querySelectorAll<HTMLDivElement>("[data-pid]").forEach((d) => {
    existing.set(Number(d.getAttribute("data-pid")), d);
  });

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]!;
    const t = (now - p.startedAt) / p.travelMs;

    if (t >= 1) {
      if (!p.applied) {
        applyProjectileLand(p, state, level);
        p.applied = true;
      }
      const node = existing.get(p.id);
      if (node) node.remove();
      projectiles.splice(i, 1);
      continue;
    }

    const cx = p.sx0 + (p.targetSx - p.sx0) * t;
    const cy = p.sy0 + (p.targetSy - p.sy0) * t - Math.sin(t * Math.PI) * 18;

    let node = existing.get(p.id);
    if (!node) {
      node = document.createElement("div");
      node.setAttribute("data-pid", String(p.id));
      node.style.position = "fixed";
      node.style.top = "0";
      node.style.left = "0";
      node.style.width = `${p.size}px`;
      node.style.height = `${p.size}px`;
      node.style.borderRadius = "50%";
      node.style.background = p.color;
      node.style.boxShadow = `0 0 10px ${p.color}, 0 0 20px ${p.color}`;
      node.style.pointerEvents = "none";
      node.style.willChange = "transform";
      layer.appendChild(node);
    }
    node.style.transform = `translate(${cx - p.size / 2}px, ${cy - p.size / 2}px)`;
  }
};

// Apply on-land effects. Damages the closest live enemy within a forgiving
// radius of the tapped world point so the pet feels like an aimable weapon.
const applyProjectileLand = (p: PetProjectile, state: FoodFpsState, level: number) => {
  if (!state.pet) return;
  const tag = (p as any)._petTag as { moveType: string; md: Pet["move_data"]; color: string } | undefined;
  const moveType = tag?.moveType || "shoot";
  const md = tag?.md || {};

  const enemies = (state.enemies || []).filter((e) => e.hp > 0);
  // Pick closest enemy to the impact point within ~80 game-units; otherwise
  // fall back to the closest of all live enemies (so taps are forgiving).
  const HIT_RADIUS = 80;
  let target: { id: string; x: number; y: number; hp: number; dist: number } | null = null;
  let bd = Infinity;
  for (const e of enemies) {
    const d = Math.hypot(e.x - p.worldX, e.y - p.worldY);
    if (d < HIT_RADIUS && d < bd) { bd = d; target = e; }
  }
  if (!target) {
    // No close enemy → just play the impact visual.
    return;
  }
  state.pet.damageEnemy(target.id, p.damage);

  switch (moveType) {
    case "bleed": {
      const dps = Math.round((md.bleed_dps ?? 5) * levelMultiplier(level));
      const sec = md.bleed_seconds ?? 3;
      let elapsed = 0;
      const id = setInterval(() => {
        const s = getState();
        if (!s.pet) { clearInterval(id); return; }
        s.pet.damageEnemy(target!.id, dps);
        elapsed += 1;
        if (elapsed >= sec) clearInterval(id);
      }, 1000);
      break;
    }
    case "slow":
      state.pet.stunEnemy(target.id, md.slow_seconds ?? 2);
      break;
    case "stun":
      state.pet.stunEnemy(target.id, md.stun_seconds ?? 1);
      break;
    case "explode":
      state.pet.aoeDamage(target.x, target.y, md.explode_radius ?? 80, Math.round((md.explode_damage ?? p.damage) * levelMultiplier(level)));
      break;
    case "chain": {
      const n = md.chain_count ?? 3;
      const r = md.chain_radius ?? 150;
      const others = enemies
        .filter((e) => e.id !== target!.id)
        .filter((e) => Math.hypot(e.x - target!.x, e.y - target!.y) < r)
        .slice(0, n - 1);
      others.forEach((e) => state.pet!.damageEnemy(e.id, Math.floor(p.damage * 0.6)));
      break;
    }
    case "aoe_stun": {
      state.pet.aoeDamage(target.x, target.y, md.aoe_radius ?? 120, p.damage);
      enemies.forEach((e) => {
        if (Math.hypot(e.x - target!.x, e.y - target!.y) < (md.aoe_radius ?? 120)) {
          state.pet!.stunEnemy(e.id, md.stun_seconds ?? 2);
        }
      });
      break;
    }
    case "pierce": {
      const pierce = md.pierce_count ?? 3;
      const others = enemies
        .filter((e) => e.id !== target!.id)
        .sort((a, b) => Math.hypot(a.x - target!.x, a.y - target!.y) - Math.hypot(b.x - target!.x, b.y - target!.y))
        .slice(0, pierce - 1);
      others.forEach((e) => state.pet!.damageEnemy(e.id, Math.floor(p.damage * 0.7)));
      break;
    }
    default:
      break;
  }
};

let __projectilesRef: PetProjectile[] | null = null;

// ─── Dragon move execution + VFX ────────────────────────────────────────────

// Spawns a fullscreen DOM effect at a screen point. Auto-removes after ms.
const spawnFx = (
  layer: HTMLDivElement | null,
  sx: number,
  sy: number,
  size: number,
  color: string,
  emoji: string | null,
  ms: number,
  ringOnly = false
) => {
  if (!layer) return;
  const node = document.createElement("div");
  node.style.position = "fixed";
  node.style.left = `${sx - size / 2}px`;
  node.style.top = `${sy - size / 2}px`;
  node.style.width = `${size}px`;
  node.style.height = `${size}px`;
  node.style.borderRadius = "50%";
  node.style.pointerEvents = "none";
  node.style.transform = "scale(0.2)";
  node.style.opacity = "0.95";
  node.style.transition = `transform ${ms}ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity ${ms}ms ease-out`;
  if (ringOnly) {
    node.style.border = `4px solid ${color}`;
    node.style.background = "transparent";
    node.style.boxShadow = `0 0 30px ${color}, inset 0 0 30px ${color}`;
  } else {
    node.style.background = `radial-gradient(circle, ${color} 0%, ${color}80 40%, transparent 70%)`;
    node.style.boxShadow = `0 0 60px ${color}`;
  }
  if (emoji) {
    node.style.display = "flex";
    node.style.alignItems = "center";
    node.style.justifyContent = "center";
    node.style.fontSize = `${Math.max(24, size * 0.4)}px`;
    node.textContent = emoji;
  }
  layer.appendChild(node);
  // Trigger animation on next frame.
  requestAnimationFrame(() => {
    node.style.transform = "scale(1)";
    node.style.opacity = "1";
    requestAnimationFrame(() => {
      setTimeout(() => {
        node.style.transform = "scale(1.2)";
        node.style.opacity = "0";
      }, ms * 0.5);
    });
  });
  setTimeout(() => node.remove(), ms + 200);
};

// Brief screen flash overlay (e.g. for Dragon Roar).
const screenFlash = (layer: HTMLDivElement | null, color: string, ms: number) => {
  if (!layer) return;
  const node = document.createElement("div");
  node.style.position = "fixed";
  node.style.inset = "0";
  node.style.background = color;
  node.style.opacity = "0";
  node.style.pointerEvents = "none";
  node.style.transition = `opacity ${ms / 2}ms ease-out`;
  layer.appendChild(node);
  requestAnimationFrame(() => {
    node.style.opacity = "0.6";
    setTimeout(() => {
      node.style.opacity = "0";
      setTimeout(() => node.remove(), ms / 2 + 50);
    }, ms / 2);
  });
};

const executeDragonMove = (
  move: DragonMove,
  state: FoodFpsState,
  pet: Pet,
  level: number,
  fxLayer: HTMLDivElement | null,
  canvas: HTMLCanvasElement | null
): boolean => {
  if (!state.pet) return false;
  const player = state.player;
  if (!player) return false;
  const dragonDmgMult = RARITY_DMG_MULT.dragon * levelMultiplier(level);

  // Helper: project player world pos to screen for FX placement.
  const playerScreen = canvas ? worldToScreen(player.x, player.y, canvas, state) : { sx: window.innerWidth / 2, sy: window.innerHeight / 2 };

  switch (move.key) {
    case "fire_breather": {
      const enemies = (state.enemies || []).filter((e) => e.hp > 0);
      if (enemies.length === 0) {
        toast.info("Fire Breather: no targets");
        return false;
      }
      const target = enemies.sort((a, b) => a.dist - b.dist)[0]!;
      // FX: fire trail from player to target
      if (canvas) {
        const ts = worldToScreen(target.x, target.y, canvas, state);
        spawnFx(fxLayer, ts.sx, ts.sy, 200, "#ff5a1f", "🔥", 700);
        // Trail sparks
        for (let i = 0; i < 6; i++) {
          const t = (i + 1) / 7;
          const tx = playerScreen.sx + (ts.sx - playerScreen.sx) * t;
          const ty = playerScreen.sy + (ts.sy - playerScreen.sy) * t;
          spawnFx(fxLayer, tx, ty, 50, "#ff8a00", null, 500);
        }
      }
      state.pet.damageEnemy(target.id, 999999);
      state.pet.spawnCloneOf(target.id);
      toast.success("🔥 Fire Breather!");
      return true;
    }
    case "meteor": {
      const radius = move.radius ?? 200;
      const dmg = Math.round((move.damage ?? 300) * dragonDmgMult / 8);
      // FX: big impact at player position with shockwave
      spawnFx(fxLayer, playerScreen.sx, playerScreen.sy, radius * 2.2, "#ff4500", "☄️", 800);
      spawnFx(fxLayer, playerScreen.sx, playerScreen.sy, radius * 2.6, "#ffaa00", null, 900, true);
      state.pet.aoeDamage(player.x, player.y, radius, dmg);
      toast.success("☄️ Meteor!");
      return true;
    }
    case "tail_sweep": {
      const radius = move.radius ?? 180;
      const dmg = Math.round((move.damage ?? 150) * dragonDmgMult / 8);
      spawnFx(fxLayer, playerScreen.sx, playerScreen.sy, radius * 2, "#10b981", "🐉", 600, true);
      spawnFx(fxLayer, playerScreen.sx, playerScreen.sy, radius * 1.4, "#34d399", null, 600);
      state.pet.knockback(player.x, player.y, radius, move.knockback ?? 300, dmg);
      toast.success("🐉 Tail Sweep!");
      return true;
    }
    case "dragon_roar": {
      screenFlash(fxLayer, "#fbbf24", 600);
      spawnFx(fxLayer, playerScreen.sx, playerScreen.sy, Math.max(window.innerWidth, window.innerHeight) * 1.2, "#fbbf24", "👑", 800, true);
      state.pet.stunAll(move.stun_seconds ?? 5);
      toast.success("👑 Dragon Roar — all enemies stunned!");
      return true;
    }
    case "wing_flap": {
      screenFlash(fxLayer, "#22d3ee", 500);
      spawnFx(fxLayer, playerScreen.sx, playerScreen.sy, 320, "#22d3ee", "✨", 700);
      state.pet.healPlayerToFull();
      toast.success("✨ Wing Flap — full heal!");
      return true;
    }
  }
  return false;
};

// ─── Dragon HUD ─────────────────────────────────────────────────────────────

interface DragonHUDProps {
  pet: Pet;
  cooldownsRef: React.MutableRefObject<CooldownMap>;
  onUse: (slot: number) => void;
}

const DragonHUD = ({ pet, cooldownsRef, onUse }: DragonHUDProps) => {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 250);
    return () => clearInterval(id);
  }, []);

  const moves = pet.move_data.moves || [];

  return (
    <div className="pointer-events-auto fixed bottom-4 left-1/2 -translate-x-1/2 z-[45] flex gap-2 bg-card/90 backdrop-blur-sm border border-border rounded-lg p-2 shadow-2xl">
      {moves.map((m) => {
        const last = cooldownsRef.current[m.key] || 0;
        const elapsed = (performance.now() - last) / 1000;
        const ready = elapsed >= m.cooldown;
        const remaining = Math.max(0, m.cooldown - elapsed);
        return (
          <button
            key={m.key}
            onClick={() => onUse(m.slot)}
            disabled={!ready}
            title={`${m.name} (Press ${m.slot}) — ${m.description}`}
            className="relative w-14 h-14 rounded-md border-2 flex flex-col items-center justify-center text-xs font-bold transition-all hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              borderColor: m.color,
              background: ready ? `${m.color}30` : "hsl(var(--muted))",
              color: ready ? m.color : "hsl(var(--muted-foreground))",
            }}
          >
            <span className="text-base leading-none">{m.slot}</span>
            <span className="text-[9px] leading-tight mt-0.5 px-1 truncate max-w-[52px]">
              {m.name.split(" ")[0]}
            </span>
            {!ready && (
              <span className="absolute inset-x-0 bottom-0 text-[10px] bg-background/80 rounded-b">
                {remaining.toFixed(1)}s
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

// ─── Bind the module-scope projectile bridge from inside the component ─────
// (Called from PetRuntime's mounted effect via a side-effect.)
export const __setProjectilesBridge = (ref: PetProjectile[]) => {
  __projectilesRef = ref;
};
