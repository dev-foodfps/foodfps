import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { POTIONS, type PotionId } from "@/lib/potions";
import { usePotions } from "@/hooks/usePotions";

export function PotionBar({ alive, remaining, onDrink }: { alive: boolean; remaining: Record<PotionId, number>; onDrink: (id: PotionId, consume: () => Promise<boolean>) => Promise<void> }) {
  const { stock, busy, run } = usePotions();
  return <div className="flex flex-wrap justify-center gap-2 border-b border-border pb-3" aria-label="Potions inventory">
    {POTIONS.map(p => <Button key={p.id} variant="outline" className="h-auto min-h-14 gap-2 text-left" disabled={!alive || busy || !stock?.potions[p.id] || remaining[p.id] > 0} onClick={() => void onDrink(p.id, async () => !!await run("consume", p.id))} aria-label={`Drink ${p.name}`}>
      <FlaskConical className={`h-5 w-5 ${p.className}`} /><span><span className="block text-sm">{p.name} ×{stock?.potions[p.id] ?? 0}</span><span className="block text-xs text-muted-foreground">{remaining[p.id] > 0 ? `${remaining[p.id]}s active` : p.effect}</span></span>
    </Button>)}
  </div>;
}