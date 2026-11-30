import { useEffect, useState } from "react";
import { FlaskConical, ShoppingCart, Hammer, RotateCcw } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MATERIALS, POTIONS, canCraftPotion, potionIngredients } from "@/lib/potions";
import { usePotions } from "@/hooks/usePotions";
import { supabase } from "@/integrations/supabase/client";

function Workshop() {
  const { stock, busy, error, run, refresh } = usePotions();
  const [quantity, setQuantity] = useState(10);
  const [canBuyThousand, setCanBuyThousand] = useState(false);
  useEffect(() => {
    void supabase.from("player_currencies").select("coins,gems,gold").maybeSingle().then(({ data }) => {
      setCanBuyThousand(!!data && data.coins >= 1_000_000 && data.gems >= 1_000_000 && data.gold >= 1_000_000);
    });
  }, []);
  return <div className="space-y-4">
    {error ? <div className="space-y-2"><p className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={() => void refresh()}>Retry</Button></div> : !stock ? <p className="text-muted-foreground">Loading materials…</p> : <>
      <div className="grid grid-cols-3 gap-2" aria-label="Material inventory">
        {MATERIALS.map(m => <div key={m.id} className="rounded-md border border-border bg-muted/30 px-2 py-3 text-center"><span className="block text-xl" aria-hidden="true">{m.icon}</span><span className="block truncate text-xs text-muted-foreground">{m.name}</span><strong className="text-lg">{stock.materials[m.id]}</strong></div>)}
      </div>
      <Tabs defaultValue="craft">
        <TabsList className="grid w-full grid-cols-2"><TabsTrigger value="craft">Craft Potions</TabsTrigger><TabsTrigger value="buy">Buy Materials</TabsTrigger></TabsList>
        <TabsContent value="craft" className="space-y-3">
          {POTIONS.map(p => {
            const ingredients = potionIngredients(stock.materials, p.id);
            const ready = canCraftPotion(stock.materials, p.id);
            const missing = ingredients.filter(i => i.missing > 0);
            return <div key={p.id} className="rounded-lg border border-border bg-card/50 p-3">
              <div className="flex items-start gap-3">
                <div className="rounded-md border border-border bg-muted/40 p-2"><FlaskConical className={`h-8 w-8 shrink-0 ${p.className}`} /></div>
                <div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{p.name}</h3><span className="rounded bg-muted px-2 py-0.5 text-xs">Owned ×{stock.potions[p.id]}</span></div><p className={`text-sm font-medium ${p.className}`}>{p.effect}</p><p className="mt-1 text-xs text-muted-foreground">{p.description}</p></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {ingredients.map(i => <span key={i.id} className={`rounded border px-2 py-1 text-xs ${i.missing > 0 ? "border-destructive/40 text-destructive" : "border-accent/40 text-accent"}`}>{i.icon} {i.name} {i.owned}/{i.required}</span>)}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className={`text-xs ${ready ? "text-accent" : "text-muted-foreground"}`} aria-live="polite">{ready ? "All ingredients ready" : `Missing ${missing.map(i => `${i.missing} ${i.name}`).join(" · ")}`}</p>
                <Button size="sm" variant="secondary" disabled={busy || !ready} onClick={() => void run("craft", p.id)} aria-label={`Craft ${p.name}`}><Hammer className="mr-1 h-4 w-4" />{busy ? "Working…" : "Craft"}</Button>
              </div>
            </div>;
          })}
        </TabsContent>
        <TabsContent value="buy" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">Buy amount:</span>
            {[1, 10].map(amount => <Button key={amount} type="button" size="sm" variant={quantity === amount ? "default" : "outline"} aria-pressed={quantity === amount} onClick={() => setQuantity(amount)}>{amount}</Button>)}
            <Button type="button" size="sm" variant={quantity === 1000 ? "default" : "outline"} aria-pressed={quantity === 1000} disabled={!canBuyThousand} onClick={() => setQuantity(1000)}>1,000</Button>
            {!canBuyThousand && <span className="text-xs text-muted-foreground">1,000 requires 1M coins, gems, and gold.</span>}
          </div>
          {MATERIALS.map(m => <div key={m.id} className="flex items-center gap-3 rounded-lg border border-border p-3"><span className="text-2xl" aria-hidden="true">{m.icon}</span><div className="min-w-0 flex-1"><h3 className="font-semibold">{m.name} <span className="text-xs font-normal text-muted-foreground">Owned ×{stock.materials[m.id]}</span></h3><p className="text-sm text-muted-foreground">{m.coins * quantity} coins for {quantity} ({m.coins} each)</p></div><Button size="sm" variant="secondary" disabled={busy} onClick={() => void run("buy", m.id, quantity)} aria-label={`Buy ${quantity} ${m.name}`}><ShoppingCart className="mr-1 h-4 w-4" />Buy {quantity}</Button></div>)}
        </TabsContent>
      </Tabs>
    </>}
  </div>;
}

export function PotionsArea({ open, onClose }: { open: boolean; onClose: () => void; onPlay?: () => void }) {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [accessError, setAccessError] = useState("");
  const [accessAttempt, setAccessAttempt] = useState(0);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setAllowed(null);
    setAccessError("");
    void supabase.rpc("can_try_potions").then(({ data, error }) => {
      if (cancelled) return;
      if (error) { setAccessError(error.message); return; }
      setAllowed(data === true);
    });
    return () => { cancelled = true; };
  }, [open, accessAttempt]);
  return <Dialog modal={false} open={open} onOpenChange={next => { if (!next) onClose(); }}>
    <DialogContent className="max-h-[85dvh] max-w-xl overflow-y-auto">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><FlaskConical className="h-6 w-6 text-primary" />Potions <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">NEW</span></DialogTitle></DialogHeader>
      {accessError ? <div className="space-y-3 text-center"><p className="text-sm text-destructive">The workshop could not be loaded. {accessError}</p><Button variant="outline" className="gap-2" onClick={() => setAccessAttempt(v => v + 1)}><RotateCcw className="h-4 w-4" />Try again</Button></div> : allowed === null ? <p className="text-muted-foreground">Checking access…</p> : allowed ? <Workshop /> : <p className="text-center text-lg font-semibold">Sign in to craft Potions.</p>}
    </DialogContent>
  </Dialog>;
}
