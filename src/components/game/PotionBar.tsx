import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { POTIONS, type PotionId, type PotionStock } from "@/lib/potions";

export function PotionBar({ alive, stock, busy, remaining, onDrink }: { alive: boolean; stock: PotionStock | null; busy: boolean; remaining: Record<PotionId, number>; onDrink: (id: PotionId) => Promise<void> }) {
  const empty = !!stock && POTIONS.every(p => !stock.potions[p.id]);
  return <div className="pointer-events-none fixed inset-x-2 bottom-[21rem] z-40 sm:bottom-40" aria-label="Potions inventory">
    <div className="pointer-events-auto mx-auto max-w-lg space-y-1 rounded-xl border border-border bg-card/95 p-2 shadow-2xl backdrop-blur">
    <div className="grid grid-cols-3 gap-2">
      {POTIONS.map(p => {
        const seconds = remaining[p.id];
        const active = seconds > 0;
        const count = stock?.potions[p.id] ?? 0;
        return <Button key={p.id} variant="outline" className={`relative h-auto min-h-[4.5rem] flex-col items-start gap-1 overflow-hidden px-2 py-2 text-left sm:min-h-20 sm:flex-row sm:items-center sm:gap-2 sm:px-3 ${active ? `bg-secondary ${p.className}` : ""}`} disabled={!alive || busy || !stock || count < 1 || active} onClick={() => void onDrink(p.id)} aria-label={`Drink ${p.name}`} aria-pressed={active} title={`${p.description} Press ${p.hotkey} to drink.`}>
          <FlaskConical className={`h-5 w-5 shrink-0 ${p.className}`} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-1 text-xs font-semibold sm:text-sm"><span className="truncate">{p.name}</span><span className="shrink-0">×{count}</span></span>
            <span className="block text-[10px] text-muted-foreground sm:text-xs">{active ? `${seconds}s remaining` : p.effect}</span>
          </span>
          <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:block">{p.hotkey}</kbd>
          {active && <span className="absolute inset-x-0 bottom-0 h-1 bg-muted" aria-hidden="true"><span className={`block h-full transition-[width] duration-500 ${p.fillClassName}`} style={{ width: `${Math.min(100, Math.max(0, seconds / p.duration * 100))}%` }} /></span>}
        </Button>;
      })}
    </div>
    <p className="text-center text-xs text-muted-foreground" aria-live="polite">{empty ? "Your potion belt is empty — craft potions in the Potions area." : "Tap a potion or press 6 / 7 / 8 to drink."}</p>
    </div>
  </div>;
}
