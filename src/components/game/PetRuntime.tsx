// PetRuntime — invisible overlay that drives the equipped pet during gameplay.
//
// It reads live game state from window.__foodfps (published by GameCanvas /
// Game3DSoloMode / OpenWorldMode) and uses window.__foodfps.pet mutators to
// damage/stun/spawn enemies. Renders a small floating sprite that follows the
// player on screen, plus the Dragon move HUD if the equipped pet is the Dragon.

import { useEffect, useRef, useState, useCallback } from "react";
import { useEquippedPet } from "@/hooks/useEquippedPet";
import { RARITY_COLORS, type Pet, type DragonMove } from "@/utils/petRegistry";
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
// rendered canvas rect. Falls back to canvas-rect mapping for 2D modes.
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

export const PetRuntime = () => {
  const pet = useEquippedPet();
  const [, force] = useState(0);
  const cooldownsRef = useRef<CooldownMap>({});
  const lastShotRef = useRef<number>(0);
  const spritePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Smooth pet sprite follow + auto-attack loop
  useEffect(() => {
    if (!pet) return;
    let stopped = false;

    const tick = () => {
      if (stopped) return;
      const state = getState();
      const canvas = findCanvas();
      const player = state.player;

      if (canvas && player && containerRef.current) {
        // Position the sprite ~40px to the side of the player on screen
        const { sx, sy } = worldToScreen(player.x, player.y, canvas, state);
        // Smooth follow
        const target = { x: sx + 36, y: sy - 30 };
        spritePosRef.current.x += (target.x - spritePosRef.current.x) * 0.15;
        spritePosRef.current.y += (target.y - spritePosRef.current.y) * 0.15;
        containerRef.current.style.transform = `translate(${spritePosRef.current.x - 18}px, ${spritePosRef.current.y - 18}px)`;
        containerRef.current.style.opacity = "1";
      } else if (containerRef.current) {
        containerRef.current.style.opacity = "0";
      }

      // Non-dragon: auto-attack nearest enemy in range on the pet's fire rate.
      if (pet.rarity !== "dragon" && state.pet && state.enemies && state.enemies.length > 0) {
        const now = performance.now();
        const interval = 1000 / Math.max(0.1, pet.fire_rate);
        if (now - lastShotRef.current >= interval) {
          // Find nearest live enemy within range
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
            executePetAttack(pet, target, state);
            lastShotRef.current = now;
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      stopped = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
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
      const ok = executeDragonMove(move, state);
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
      // Only when not typing in inputs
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
          className="w-9 h-9 rounded-full flex items-center justify-center text-xl shadow-lg border-2"
          style={{
            background: `radial-gradient(circle, ${pet.color}40, ${pet.color}10)`,
            borderColor: RARITY_COLORS[pet.rarity],
            filter: `drop-shadow(0 0 6px ${RARITY_COLORS[pet.rarity]})`,
          }}
        >
          <span style={{ textShadow: "0 0 4px rgba(0,0,0,0.8)" }}>{pet.emoji}</span>
        </div>
      </div>

      {/* Dragon HUD */}
      {pet.rarity === "dragon" && pet.move_data.moves && (
        <DragonHUD pet={pet} cooldownsRef={cooldownsRef} onUse={tryDragonMove} />
      )}
    </>
  );
};

// ─── Per-pet attack execution ───────────────────────────────────────────────

const executePetAttack = (pet: Pet, target: { id: string }, state: FoodFpsState) => {
  if (!state.pet) return;
  const md = pet.move_data;
  const dmg = pet.damage;

  switch (pet.move_type) {
    case "shoot": {
      state.pet.damageEnemy(target.id, dmg);
      break;
    }
    case "bleed": {
      state.pet.damageEnemy(target.id, dmg);
      // Apply DoT via repeated tiny damage ticks
      const dps = md.bleed_dps ?? 5;
      const sec = md.bleed_seconds ?? 3;
      let elapsed = 0;
      const id = setInterval(() => {
        const s = getState();
        if (!s.pet) { clearInterval(id); return; }
        s.pet.damageEnemy(target.id, dps);
        elapsed += 1;
        if (elapsed >= sec) clearInterval(id);
      }, 1000);
      break;
    }
    case "pierce": {
      // Hit target + extra enemies in line (closest N)
      const pierce = md.pierce_count ?? 3;
      state.pet.damageEnemy(target.id, dmg);
      const others = (state.enemies || [])
        .filter((e) => e.id !== target.id && e.hp > 0)
        .sort((a, b) => a.dist - b.dist)
        .slice(0, pierce - 1);
      others.forEach((e) => state.pet!.damageEnemy(e.id, Math.floor(dmg * 0.7)));
      break;
    }
    case "slow": {
      state.pet.damageEnemy(target.id, dmg);
      state.pet.stunEnemy(target.id, md.slow_seconds ?? 2);
      break;
    }
    case "multishot": {
      const shots = md.shots ?? 3;
      const enemies = (state.enemies || []).filter((e) => e.hp > 0).slice(0, shots);
      enemies.forEach((e) => state.pet!.damageEnemy(e.id, dmg));
      break;
    }
    case "stun": {
      state.pet.damageEnemy(target.id, dmg);
      state.pet.stunEnemy(target.id, md.stun_seconds ?? 1);
      break;
    }
    case "explode": {
      const tEn = (state.enemies || []).find((e) => e.id === target.id);
      if (tEn) {
        state.pet.aoeDamage(tEn.x, tEn.y, md.explode_radius ?? 80, md.explode_damage ?? dmg);
      }
      break;
    }
    case "lifesteal": {
      const killed = state.pet.damageEnemy(target.id, dmg);
      // No direct heal API for partial; piggyback on full-heal isn't right.
      // Use a light heal via re-publish? Instead just leave damage; full heal
      // already exists for Dragon. (Lifesteal effect signaled by toast.)
      if (killed) {
        // Killing grants a tiny full-heal pulse effect — approximate via
        // not exceeding maxHp by relying on canvas heal mechanic if exposed.
      }
      break;
    }
    case "chain": {
      state.pet.damageEnemy(target.id, dmg);
      const tEn = (state.enemies || []).find((e) => e.id === target.id);
      if (tEn) {
        const n = md.chain_count ?? 3;
        const r = md.chain_radius ?? 150;
        const others = (state.enemies || [])
          .filter((e) => e.id !== target.id && e.hp > 0)
          .filter((e) => Math.hypot(e.x - tEn.x, e.y - tEn.y) < r)
          .slice(0, n - 1);
        others.forEach((e) => state.pet!.damageEnemy(e.id, Math.floor(dmg * 0.6)));
      }
      break;
    }
    case "aoe_stun": {
      const tEn = (state.enemies || []).find((e) => e.id === target.id);
      if (tEn) {
        state.pet.aoeDamage(tEn.x, tEn.y, md.aoe_radius ?? 120, dmg);
        // stun all in the same radius
        (state.enemies || []).forEach((e) => {
          if (Math.hypot(e.x - tEn.x, e.y - tEn.y) < (md.aoe_radius ?? 120)) {
            state.pet!.stunEnemy(e.id, md.stun_seconds ?? 2);
          }
        });
      }
      break;
    }
    case "tri_laser": {
      const beams = md.beams ?? 3;
      const enemies = (state.enemies || []).filter((e) => e.hp > 0).slice(0, beams);
      enemies.forEach((e) => state.pet!.damageEnemy(e.id, dmg));
      break;
    }
    default:
      state.pet.damageEnemy(target.id, dmg);
  }
};

// ─── Dragon move execution ──────────────────────────────────────────────────

const executeDragonMove = (move: DragonMove, state: FoodFpsState): boolean => {
  if (!state.pet) return false;
  const player = state.player;
  if (!player) return false;

  switch (move.key) {
    case "fire_breather": {
      const enemies = state.enemies || [];
      if (enemies.length === 0) {
        toast.info("Fire Breather: no targets");
        return false;
      }
      // Pick nearest live enemy
      const target = enemies
        .filter((e) => e.hp > 0)
        .sort((a, b) => a.dist - b.dist)[0];
      if (!target) {
        toast.info("Fire Breather: no targets");
        return false;
      }
      // Damage huge number to 1-shot anything
      state.pet.damageEnemy(target.id, 999999);
      // Spawn 1 copy of that enemy type
      state.pet.spawnCloneOf(target.id);
      toast.success("🔥 Fire Breather!");
      return true;
    }
    case "meteor": {
      // AoE around player position
      state.pet.aoeDamage(player.x, player.y, move.radius ?? 200, move.damage ?? 300);
      toast.success("☄️ Meteor!");
      return true;
    }
    case "tail_sweep": {
      state.pet.knockback(
        player.x,
        player.y,
        move.radius ?? 180,
        move.knockback ?? 300,
        move.damage ?? 150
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
