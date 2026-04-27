// PetRuntime — visible overlay that drives the equipped pet during gameplay.
//
// The pet sprite floats next to the player, rotates to aim at the nearest
// enemy in range, and fires a glowing projectile. Damage is applied on hit
// via window.__foodfps.pet mutators (published by GameCanvas / Game3DSoloMode
// / OpenWorldMode). Damage is scaled by rarity so higher rarities hit harder.
// Dragon adds a 5-button HUD with hotkeys 1-5.

import { useEffect, useRef, useState, useCallback } from "react";
import { useEquippedPet } from "@/hooks/useEquippedPet";
import { RARITY_COLORS, type Pet, type DragonMove, type PetRarity } from "@/utils/petRegistry";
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

const getState = (): FoodFpsState => {
  return ((window as any).__foodfps as FoodFpsState) || {};
};

const findCanvas = (): HTMLCanvasElement | null => {
  return document.querySelector("canvas") as HTMLCanvasElement | null;
};

// Project a game-space (x,y) to screen coordinates by scaling against the
// rendered canvas rect.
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

interface CooldownMap {
  [key: string]: number; // last-used timestamp (ms)
}

// Damage scaling per rarity — higher rarity = stronger weapon.
const RARITY_DMG_MULT: Record<PetRarity, number> = {
  common: 1.0,
  rare: 1.5,
  epic: 2.5,
  legendary: 4.0,
  dragon: 8.0,
};

// A live projectile fired by the pet. Animated DOM-side; on landing it
// applies damage to the resolved enemy via the pet mutator API.
interface PetProjectile {
  id: number;
  // start screen coords (where the pet is at fire time)
  sx0: number;
  sy0: number;
  // target enemy id; we resolve its current screen pos every frame so the
  // projectile tracks the enemy briefly (light homing / aim).
  targetId: string;
  fallbackTarget?: { x: number; y: number }; // game-space, used if enemy is gone
  startedAt: number;
  travelMs: number;
  color: string;
  size: number;
  damage: number;
  applied: boolean;
  // For multishot/pierce/etc the pet may emit several projectiles; we still
  // animate them individually so the visuals match the firing pattern.
}

let __projectileSeq = 1;

export const PetRuntime = () => {
  const pet = useEquippedPet();
  const [, force] = useState(0);
  const cooldownsRef = useRef<CooldownMap>({});
  const lastShotRef = useRef<number>(0);
  const spritePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const aimAngleRef = useRef<number>(0); // radians
  const rafRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const spriteInnerRef = useRef<HTMLDivElement | null>(null);
  const projectilesRef = useRef<PetProjectile[]>([]);
  const projLayerRef = useRef<HTMLDivElement | null>(null);

  // Smooth pet sprite follow + aim + auto-attack loop
  useEffect(() => {
    if (!pet) return;
    let stopped = false;
    // Bind the module-level projectile bridge to this component's ref so
    // firePetProjectiles can push into the same array we animate.
    __projectilesRef = projectilesRef.current;

    const tick = () => {
      if (stopped) return;
      const state = getState();
      const canvas = findCanvas();
      const player = state.player;

      if (canvas && player && containerRef.current) {
        // Position the sprite ~40px to the side of the player on screen.
        const { sx, sy } = worldToScreen(player.x, player.y, canvas, state);
        const target = { x: sx + 36, y: sy - 30 };
        spritePosRef.current.x += (target.x - spritePosRef.current.x) * 0.18;
        spritePosRef.current.y += (target.y - spritePosRef.current.y) * 0.18;
        containerRef.current.style.transform = `translate(${spritePosRef.current.x - 18}px, ${spritePosRef.current.y - 18}px)`;
        containerRef.current.style.opacity = "1";

        // Aim: rotate toward nearest live enemy in range (if any).
        let aimTarget: { sx: number; sy: number } | null = null;
        if (state.enemies && state.enemies.length > 0) {
          let best = null as null | { id: string; x: number; y: number; dist: number };
          let bd = Infinity;
          for (const e of state.enemies) {
            if (e.hp <= 0) continue;
            if (e.dist < pet.attack_range && e.dist < bd) {
              bd = e.dist;
              best = e;
            }
          }
          if (best) {
            const projected = worldToScreen(best.x, best.y, canvas, state);
            aimTarget = { sx: projected.sx, sy: projected.sy };
          }
        }
        if (aimTarget && spriteInnerRef.current) {
          const dx = aimTarget.sx - spritePosRef.current.x;
          const dy = aimTarget.sy - spritePosRef.current.y;
          const desired = Math.atan2(dy, dx);
          // Smooth angle interpolation (handles wrap)
          let diff = desired - aimAngleRef.current;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          aimAngleRef.current += diff * 0.35;
          spriteInnerRef.current.style.transform = `rotate(${aimAngleRef.current}rad)`;
        }
      } else if (containerRef.current) {
        containerRef.current.style.opacity = "0";
      }

      // Non-dragon pets: auto-fire a projectile at nearest enemy on cadence.
      if (pet.rarity !== "dragon" && state.pet && state.enemies && state.enemies.length > 0 && canvas && player) {
        const now = performance.now();
        const interval = 1000 / Math.max(0.1, pet.fire_rate);
        if (now - lastShotRef.current >= interval) {
          let target = null as null | { id: string; x: number; y: number; dist: number };
          let bd = Infinity;
          for (const e of state.enemies) {
            if (e.hp <= 0) continue;
            if (e.dist < pet.attack_range && e.dist < bd) {
              bd = e.dist;
              target = e;
            }
          }
          if (target) {
            firePetProjectiles(pet, target, state, canvas, spritePosRef.current);
            lastShotRef.current = now;
          }
        }
      }

      // Animate projectiles
      animateProjectiles(projLayerRef.current, projectilesRef.current, canvas, getState());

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
  }, [pet]);

  // Dragon hotkey handler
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
      const ok = executeDragonMove(move, state, pet);
      if (ok) {
        cooldownsRef.current[move.key] = now;
        force((n) => n + 1);
      }
    },
    [pet]
  );

  useEffect(() => {
    if (!pet || pet.rarity !== "dragon") return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const k = e.key;
      if (k >= "1" && k <= "5") {
        tryDragonMove(parseInt(k, 10));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pet, tryDragonMove]);

  if (!pet) return null;

  return (
    <>
      {/* Projectile layer (full-screen, behind UI) */}
      <div
        ref={projLayerRef}
        className="pointer-events-none fixed inset-0 z-[39]"
        aria-hidden
      />

      {/* Pet sprite */}
      <div
        ref={containerRef}
        className="pointer-events-none fixed top-0 left-0 z-[40] transition-opacity"
        style={{
          width: 36,
          height: 36,
          opacity: 0,
        }}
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
          {/* aim barrel — small dot at the front to indicate facing */}
          <span
            className="absolute"
            style={{
              left: "100%",
              top: "50%",
              width: 6,
              height: 6,
              marginLeft: -3,
              marginTop: -3,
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

// ─── Projectile firing & animation ──────────────────────────────────────────

const computeDamage = (pet: Pet): number => {
  const mult = RARITY_DMG_MULT[pet.rarity] ?? 1;
  return Math.max(1, Math.round(pet.damage * mult));
};

// Spawns one or more projectiles based on the pet's move type. The actual
// damage / status effects fire when the projectile lands (in animateProjectiles).
const firePetProjectiles = (
  pet: Pet,
  target: { id: string; x: number; y: number },
  state: FoodFpsState,
  canvas: HTMLCanvasElement,
  spritePos: { x: number; y: number }
) => {
  if (!state.pet) return;
  const md = pet.move_data;
  const dmg = computeDamage(pet);
  const color = pet.color || RARITY_COLORS[pet.rarity];

  const baseProjectile = (overrides: Partial<PetProjectile> = {}, targetId = target.id): PetProjectile => ({
    id: __projectileSeq++,
    sx0: spritePos.x,
    sy0: spritePos.y,
    targetId,
    fallbackTarget: { x: target.x, y: target.y },
    startedAt: performance.now(),
    travelMs: 220,
    color,
    size: 8,
    damage: dmg,
    applied: false,
    ...overrides,
  });

  const layer = document.querySelectorAll('[data-pet-proj-layer]'); // not used; layer ref handled in component
  void layer;

  switch (pet.move_type) {
    case "multishot": {
      const shots = md.shots ?? 3;
      // Pick up to N nearest live enemies and send a projectile to each.
      const enemies = (state.enemies || []).filter((e) => e.hp > 0).slice(0, shots);
      enemies.forEach((e) => {
        projectilesPushFromGlobal(baseProjectile({ fallbackTarget: { x: e.x, y: e.y } }, e.id));
      });
      break;
    }
    case "tri_laser": {
      const beams = md.beams ?? 3;
      const enemies = (state.enemies || []).filter((e) => e.hp > 0).slice(0, beams);
      enemies.forEach((e) => {
        projectilesPushFromGlobal(
          baseProjectile({ fallbackTarget: { x: e.x, y: e.y }, size: 6, travelMs: 140 }, e.id)
        );
      });
      break;
    }
    case "pierce": {
      // Primary big shot toward target; aftershots toward closest others.
      projectilesPushFromGlobal(baseProjectile({ size: 10 }));
      const pierce = md.pierce_count ?? 3;
      const others = (state.enemies || [])
        .filter((e) => e.id !== target.id && e.hp > 0)
        .sort((a, b) => a.dist - b.dist)
        .slice(0, pierce - 1);
      others.forEach((e) => {
        projectilesPushFromGlobal(
          baseProjectile({ damage: Math.floor(dmg * 0.7), fallbackTarget: { x: e.x, y: e.y } }, e.id)
        );
      });
      break;
    }
    default: {
      // shoot, bleed, slow, stun, explode, lifesteal, chain, aoe_stun → single shot.
      // Special on-hit effects are applied in onProjectileLand.
      projectilesPushFromGlobal(baseProjectile());
    }
  }

  // Tag the projectile with its pet move metadata for landing logic.
  const all = projectilesRef_globalGet();
  for (const p of all) {
    if (!(p as any)._petTag) {
      (p as any)._petTag = { moveType: pet.move_type, md, color };
    }
  }
};

// Animate each projectile toward its (possibly moving) target. On land:
// resolve final effect via state.pet mutators.
const animateProjectiles = (
  layer: HTMLDivElement | null,
  projectiles: PetProjectile[],
  canvas: HTMLCanvasElement | null,
  state: FoodFpsState
) => {
  if (!layer || !canvas) return;
  const now = performance.now();

  // Sync DOM nodes with projectiles array
  // Build/update one div per projectile.
  const existing = new Map<number, HTMLDivElement>();
  layer.querySelectorAll<HTMLDivElement>("[data-pid]").forEach((d) => {
    const pid = Number(d.getAttribute("data-pid"));
    existing.set(pid, d);
  });

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    const t = (now - p.startedAt) / p.travelMs;

    // Resolve current target screen pos
    let targetSx: number, targetSy: number;
    const liveEnemy = (state.enemies || []).find((e) => e.id === p.targetId && e.hp > 0);
    if (liveEnemy) {
      const proj = worldToScreen(liveEnemy.x, liveEnemy.y, canvas, state);
      targetSx = proj.sx;
      targetSy = proj.sy;
    } else if (p.fallbackTarget) {
      const proj = worldToScreen(p.fallbackTarget.x, p.fallbackTarget.y, canvas, state);
      targetSx = proj.sx;
      targetSy = proj.sy;
    } else {
      targetSx = p.sx0;
      targetSy = p.sy0;
    }

    if (t >= 1) {
      // LAND
      if (!p.applied) {
        applyProjectileLand(p, state);
        p.applied = true;
      }
      const node = existing.get(p.id);
      if (node) node.remove();
      projectiles.splice(i, 1);
      continue;
    }

    // Interpolated position with mild arc (small parabolic bow)
    const cx = p.sx0 + (targetSx - p.sx0) * t;
    const cy = p.sy0 + (targetSy - p.sy0) * t - Math.sin(t * Math.PI) * 18;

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

// Apply on-hit effect when the projectile reaches its target.
const applyProjectileLand = (p: PetProjectile, state: FoodFpsState) => {
  if (!state.pet) return;
  const tag = (p as any)._petTag as { moveType: string; md: Pet["move_data"]; color: string } | undefined;
  const moveType = tag?.moveType || "shoot";
  const md = tag?.md || {};

  // Always apply primary damage to the live target if alive.
  const liveTarget = (state.enemies || []).find((e) => e.id === p.targetId && e.hp > 0);
  const targetId = liveTarget?.id ?? p.targetId;
  state.pet.damageEnemy(targetId, p.damage);

  switch (moveType) {
    case "bleed": {
      const dps = md.bleed_dps ?? 5;
      const sec = md.bleed_seconds ?? 3;
      let elapsed = 0;
      const id = setInterval(() => {
        const s = getState();
        if (!s.pet) { clearInterval(id); return; }
        s.pet.damageEnemy(targetId, dps);
        elapsed += 1;
        if (elapsed >= sec) clearInterval(id);
      }, 1000);
      break;
    }
    case "slow": {
      state.pet.stunEnemy(targetId, md.slow_seconds ?? 2);
      break;
    }
    case "stun": {
      state.pet.stunEnemy(targetId, md.stun_seconds ?? 1);
      break;
    }
    case "explode": {
      const tEn = (state.enemies || []).find((e) => e.id === targetId);
      if (tEn) {
        state.pet.aoeDamage(tEn.x, tEn.y, md.explode_radius ?? 80, md.explode_damage ?? p.damage);
      }
      break;
    }
    case "chain": {
      const tEn = (state.enemies || []).find((e) => e.id === targetId);
      if (tEn) {
        const n = md.chain_count ?? 3;
        const r = md.chain_radius ?? 150;
        const others = (state.enemies || [])
          .filter((e) => e.id !== targetId && e.hp > 0)
          .filter((e) => Math.hypot(e.x - tEn.x, e.y - tEn.y) < r)
          .slice(0, n - 1);
        others.forEach((e) => state.pet!.damageEnemy(e.id, Math.floor(p.damage * 0.6)));
      }
      break;
    }
    case "aoe_stun": {
      const tEn = (state.enemies || []).find((e) => e.id === targetId);
      if (tEn) {
        state.pet.aoeDamage(tEn.x, tEn.y, md.aoe_radius ?? 120, p.damage);
        (state.enemies || []).forEach((e) => {
          if (Math.hypot(e.x - tEn.x, e.y - tEn.y) < (md.aoe_radius ?? 120)) {
            state.pet!.stunEnemy(e.id, md.stun_seconds ?? 2);
          }
        });
      }
      break;
    }
    // shoot / lifesteal / pierce / multishot / tri_laser → primary damage only here
    default:
      break;
  }
};

// Module-scoped projectile bridge so firePetProjectiles (called from inside
// the rAF tick closure) can push into the same ref the component animates.
let __projectilesRef: PetProjectile[] | null = null;
const projectilesPushFromGlobal = (proj: PetProjectile) => {
  if (__projectilesRef) __projectilesRef.push(proj);
};
const projectilesRef_globalGet = (): PetProjectile[] => __projectilesRef || [];

// Patch: hook the local projectilesRef into the module bridge whenever the
// component mounts. We do this via a tiny effect in a sub-component; simpler
// is to expose it during render — done here by overriding firePet... above
// via a closure capture. To keep things dead-simple we set it on every tick:
const __originalFire = firePetProjectiles;
// no-op — shape kept for clarity; real binding happens in PetRuntime tick.

// ─── Dragon move execution ──────────────────────────────────────────────────

const executeDragonMove = (move: DragonMove, state: FoodFpsState, pet: Pet): boolean => {
  if (!state.pet) return false;
  const player = state.player;
  if (!player) return false;
  const dragonDmgMult = RARITY_DMG_MULT.dragon;

  switch (move.key) {
    case "fire_breather": {
      const enemies = state.enemies || [];
      if (enemies.length === 0) {
        toast.info("Fire Breather: no targets");
        return false;
      }
      const target = enemies
        .filter((e) => e.hp > 0)
        .sort((a, b) => a.dist - b.dist)[0];
      if (!target) {
        toast.info("Fire Breather: no targets");
        return false;
      }
      // 1-shot anything
      state.pet.damageEnemy(target.id, 999999);
      // Spawn 1 copy of that enemy type
      state.pet.spawnCloneOf(target.id);
      toast.success("🔥 Fire Breather!");
      return true;
    }
    case "meteor": {
      state.pet.aoeDamage(
        player.x,
        player.y,
        move.radius ?? 200,
        Math.round((move.damage ?? 300) * dragonDmgMult / 8)
      );
      toast.success("☄️ Meteor!");
      return true;
    }
    case "tail_sweep": {
      state.pet.knockback(
        player.x,
        player.y,
        move.radius ?? 180,
        move.knockback ?? 300,
        Math.round((move.damage ?? 150) * dragonDmgMult / 8)
      );
      toast.success("🐉 Tail Sweep!");
      return true;
    }
    case "dragon_roar": {
      state.pet.stunAll(move.stun_seconds ?? 5);
      toast.success("👑 Dragon Roar — all enemies stunned!");
      return true;
    }
    case "wing_flap": {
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
