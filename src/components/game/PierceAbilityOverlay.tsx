import { useEffect, useState } from "react";

const PIERCE_DURATION_MS = 4_000;
const PIERCE_COOLDOWN_MS = 12_000;

/**
 * Shared 2D ability HUD. It is mounted above every 2D game-mode canvas and
 * broadcasts the activation so a mode can consume the same Pierce settings.
 */
export function PierceAbilityOverlay() {
  const [activeUntil, setActiveUntil] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const updateClock = () => setNow(Date.now());
    const interval = window.setInterval(updateClock, 100);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const activate = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "e" || event.repeat || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const activatedAt = Date.now();
      if (activatedAt < cooldownUntil) return;

      setActiveUntil(activatedAt + PIERCE_DURATION_MS);
      setCooldownUntil(activatedAt + PIERCE_COOLDOWN_MS);
      window.dispatchEvent(new CustomEvent("foodfps:pierce", {
        detail: { durationMs: PIERCE_DURATION_MS, damageMultiplier: 2.5, maxEnemies: 10, pushDistance: 5 },
      }));
    };
    window.addEventListener("keydown", activate);
    return () => window.removeEventListener("keydown", activate);
  }, [cooldownUntil]);

  const active = now < activeUntil;
  const cooldownRemaining = Math.max(0, cooldownUntil - now);
  const progress = active ? 100 : Math.max(0, 100 - (cooldownRemaining / PIERCE_COOLDOWN_MS) * 100);

  return (
    <div className="fixed bottom-28 left-1/2 z-[60] w-[min(360px,calc(100vw-3rem))] -translate-x-1/2 text-white" style={{ pointerEvents: "none" }}>
      <div className="mb-1 flex justify-between text-xs font-bold tracking-wider" style={{ color: active ? "#58f6ff" : "#ffffff" }}>
        <span>E · PIERCE</span>
        <span>{active ? "ACTIVE · 2.5× DAMAGE" : cooldownRemaining > 0 ? `RECHARGING · ${(cooldownRemaining / 1000).toFixed(1)}s` : "READY"}</span>
      </div>
      <div className="h-4 border border-cyan-300 bg-slate-950/85 p-0.5" style={{ boxShadow: active ? "0 0 14px #58f6ff" : "0 0 6px rgba(88,246,255,.45)" }}>
        <div className="h-full transition-[width] duration-100" style={{ width: `${progress}%`, background: active ? "linear-gradient(90deg, #58f6ff, #f5ff73)" : "#2589ae" }} />
      </div>
      <div className="mt-1 text-center text-[11px] text-white/80">Pierce up to 10 enemies · forward burst</div>
    </div>
  );
}
