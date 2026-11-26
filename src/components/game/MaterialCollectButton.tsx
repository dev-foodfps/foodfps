import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { usePotions } from "@/hooks/usePotions";
import { MATERIALS } from "@/lib/potions";
import { currentMaterialTracker, pickMaterialSpot, touchesMaterial } from "@/lib/materialSpot";

// Materials pop up at a random spot on the map in 2D modes; walking onto it collects it.
// Modes without a registered map (e.g. 3D) keep the collect button.
export function MaterialCollectButton() {
  const { stock, busy, run } = usePotions();
  const [seconds, setSeconds] = useState(20);
  const [playing, setPlaying] = useState(false);
  const [screen, setScreen] = useState<{ left: number; top: number } | null>(null);
  const [onMap, setOnMap] = useState(false);
  const readyAtRef = useRef(0);
  const spotRef = useRef<{ x: number; y: number; material: string } | null>(null);
  const collectingRef = useRef(false);
  const retryAtRef = useRef(0);
  const runRef = useRef(run);
  runRef.current = run;

  useEffect(() => {
    if (!stock) return;
    const remaining = Math.max(0, Date.parse(stock.next_collect_at) - Date.parse(stock.server_now));
    readyAtRef.current = performance.now() + remaining;
    if (spotRef.current && spotRef.current.material !== stock.next_material) spotRef.current = null;
    const tick = () => {
      setSeconds(Math.max(0, Math.ceil((readyAtRef.current - performance.now()) / 1000)));
      const tracked = currentMaterialTracker()?.canvasRef.current;
      setPlaying(tracked?.isConnected ? tracked.getBoundingClientRect().width > 0 : Array.from(document.querySelectorAll("canvas")).some(c => c.getBoundingClientRect().width > 0 && c.getBoundingClientRect().left >= 0));
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [stock]);

  useEffect(() => {
    if (!stock) return;
    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      const t = currentMaterialTracker();
      const canvas = t?.canvasRef.current;
      const player = t?.playerRef.current;
      if (!t || !canvas || !player || !canvas.isConnected) { setOnMap(false); setScreen(null); return; }
      setOnMap(true);
      const now = performance.now();
      if (!spotRef.current && now >= readyAtRef.current) {
        spotRef.current = { ...pickMaterialSpot(canvas.width, canvas.height, player.x, player.y), material: stock.next_material };
      }
      const spot = spotRef.current;
      if (!spot) { setScreen(null); return; }
      const rect = canvas.getBoundingClientRect();
      const left = rect.left + spot.x * (rect.width / canvas.width);
      const top = rect.top + spot.y * (rect.height / canvas.height);
      setScreen(prev => prev && Math.abs(prev.left - left) < 0.5 && Math.abs(prev.top - top) < 0.5 ? prev : { left, top });
      const alive = player.hp === undefined || player.hp > 0;
      if (alive && !collectingRef.current && now >= retryAtRef.current && touchesMaterial(player.x, player.y, player.r ?? 20, spot.x, spot.y)) {
        collectingRef.current = true;
        void runRef.current("collect").then(ok => {
          if (ok) { if (spotRef.current === spot) spotRef.current = null; }
          else retryAtRef.current = performance.now() + 3000;
        }).finally(() => { collectingRef.current = false; });
      }
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [stock]);

  if (!stock || !playing) return null;
  const material = MATERIALS.find(m => m.id === stock.next_material);
  if (onMap) {
    return <>
      {screen && <div className="pointer-events-none fixed z-40 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center" style={{ left: screen.left, top: screen.top }} aria-label={`${material?.name} on the map`}>
        <span className="text-[10px] font-bold text-foreground drop-shadow">{material?.name}</span>
        <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-primary bg-background/40 text-2xl animate-pulse">{material?.icon}</span>
      </div>}
      {!screen && <div className="pointer-events-none fixed bottom-28 left-4 z-50 rounded-md border border-border bg-secondary px-3 py-1 text-sm text-secondary-foreground shadow-lg">
        <span aria-hidden="true">{material?.icon}</span> Next material in {seconds}s
      </div>}
    </>;
  }
  return <div className="fixed bottom-28 left-4 z-50 max-w-[calc(100vw-2rem)]">
    <Button variant="secondary" disabled={busy || seconds > 0} onClick={() => void run("collect")} className="gap-2 border border-border shadow-lg" aria-label="Collect material">
      <span aria-hidden="true">{material?.icon}</span>{seconds > 0 ? `Material in ${seconds}s` : `Collect ${material?.name}`}
    </Button>
  </div>;
}
