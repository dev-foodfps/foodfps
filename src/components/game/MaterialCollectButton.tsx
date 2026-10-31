import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { usePotions } from "@/hooks/usePotions";
import { MATERIALS } from "@/lib/potions";

export function MaterialCollectButton() {
  const { stock, busy, run } = usePotions();
  const [seconds, setSeconds] = useState(20);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!stock) return;
    const remaining = Math.max(0, Date.parse(stock.next_collect_at) - Date.parse(stock.server_now));
    const target = performance.now() + remaining;
    const tick = () => {
      setSeconds(Math.max(0, Math.ceil((target - performance.now()) / 1000)));
      setPlaying(Array.from(document.querySelectorAll("canvas")).some(c => c.getBoundingClientRect().width > 0 && c.getBoundingClientRect().left >= 0));
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [stock]);
  if (!stock || !playing) return null;
  const material = MATERIALS.find(m => m.id === stock.next_material);
  return <div className="fixed bottom-28 left-4 z-50 max-w-[calc(100vw-2rem)]">
    <Button variant="secondary" disabled={busy || seconds > 0} onClick={() => void run("collect")} className="gap-2 border border-border shadow-lg" aria-label="Collect material">
      <span aria-hidden="true">{material?.icon}</span>{seconds > 0 ? `Material in ${seconds}s` : `Collect ${material?.name}`}
    </Button>
  </div>;
}