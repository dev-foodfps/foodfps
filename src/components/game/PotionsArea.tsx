import { useEffect, useState } from "react";
import { FlaskConical, Play, ShoppingCart, Hammer } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MATERIALS, POTIONS, canCraftPotion } from "@/lib/potions";
import { usePotions } from "@/hooks/usePotions";
import { supabase } from "@/integrations/supabase/client";
import { PotionsWatchButton } from "./PotionsWatchButton";

function Workshop({ onPlay }: { onPlay: () => void }) {
  const { stock, busy, error, run, refresh } = usePotions();
  return <div className="space-y-4">
    <Button className="w-full gap-2" onClick={onPlay}><Play className="h-4 w-4" />Play Potions · Beta</Button>
    {error ? <div className="space-y-2"><p className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={() => void refresh()}>Retry</Button></div> : !stock ? <p className="text-muted-foreground">Loading materials…</p> : <>
      <div className="flex flex-wrap gap-3 border-y border-border py-3">
        {MATERIALS.map(m => <span key={m.id} className="text-sm">{m.icon} {m.name} <strong>{stock.materials[m.id]}</strong></span>)}
      </div>
      <Tabs defaultValue="craft">
        <TabsList className="grid w-full grid-cols-2"><TabsTrigger value="craft">Craft Potions</TabsTrigger><TabsTrigger value="buy">Buy Materials</TabsTrigger></TabsList>
        <TabsContent value="craft" className="space-y-3">
          {POTIONS.map(p => <div key={p.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
            <FlaskConical className={`h-8 w-8 shrink-0 ${p.className}`} />
            <div className="min-w-0 flex-1"><h3 className="font-semibold">{p.name} <span className="text-xs text-muted-foreground">×{stock.potions[p.id]}</span></h3><p className="text-sm text-muted-foreground">{p.effect}</p><p className="text-xs text-muted-foreground">{MATERIALS.filter(m => p.recipe[m.id] > 0).map(m => `${p.recipe[m.id]} ${m.name}`).join(" + ")}</p></div>
            <Button size="sm" variant="secondary" disabled={busy || !canCraftPotion(stock.materials, p.id)} onClick={() => void run("craft", p.id)} aria-label={`Craft ${p.name}`}><Hammer className="mr-1 h-4 w-4" />Craft</Button>
          </div>)}
        </TabsContent>
        <TabsContent value="buy" className="space-y-3">
          {MATERIALS.map(m => <div key={m.id} className="flex items-center gap-3 rounded-lg border border-border p-3"><span className="text-2xl" aria-hidden="true">{m.icon}</span><div className="min-w-0 flex-1"><h3 className="font-semibold">{m.name}</h3><p className="text-sm text-muted-foreground">{m.coins} coins each</p></div><Button size="sm" variant="secondary" disabled={busy} onClick={() => void run("buy", m.id)} aria-label={`Buy ${m.name}`}><ShoppingCart className="mr-1 h-4 w-4" />Buy</Button></div>)}
        </TabsContent>
      </Tabs>
    </>}
  </div>;
}

export function PotionsArea({ open, onClose, onPlay }: { open: boolean; onClose: () => void; onPlay: () => void }) {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [watching, setWatching] = useState(false);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setAllowed(null);
    supabase.rpc("can_try_potions").then(({ data }) => { if (!cancelled) setAllowed(data === true); });
    return () => { cancelled = true; };
  }, [open]);
  return <Dialog modal={false} open={open} onOpenChange={next => { if (!next && !watching) onClose(); }}>
    <DialogContent className="max-h-[85dvh] max-w-xl overflow-y-auto">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><FlaskConical className="h-6 w-6 text-primary" />Potions</DialogTitle></DialogHeader>
      {allowed === null ? <p className="text-muted-foreground">Checking access…</p> : allowed ? <Workshop onPlay={onPlay} /> : <p className="text-center text-xl font-semibold">Coming soon…</p>}
      <PotionsWatchButton onWatchingChange={setWatching}>Watch teaser</PotionsWatchButton>
    </DialogContent>
  </Dialog>;
}