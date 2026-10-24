import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { GUNS, GUN_RARITY_CONFIG } from "./weaponCatalog";
import { shooterGunPrice, canAfford, type ShooterCurrency } from "./pricing";

const ICON: Record<ShooterCurrency, string> = { coins: "🪙", gems: "💎", gold: "🥇" };
const ERRORS: Record<string, string> = { not_enough: "Not enough currency", already_owned: "You already own this gun", not_for_sale: "This gun can't be bought", not_signed_in: "Please sign in" };

export function useShooterOwnedGuns(userId: string) {
  const [owned, setOwned] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    const { data } = await supabase.from("shooter1_owned_guns").select("gun_id").eq("user_id", userId);
    setOwned((data || []).map(r => r.gun_id));
    setLoading(false);
  }, [userId]);
  useEffect(() => { reload(); }, [reload]);
  return { owned, loading, reload };
}

export function Shooter1Shop({ userId, owned, onPurchased, mode }: { userId: string; owned: string[]; onPurchased: () => void; mode: "shop" | "inventory" }) {
  const [wallet, setWallet] = useState<Record<ShooterCurrency, number>>({ coins: 0, gems: 0, gold: 0 });
  const [busy, setBusy] = useState<string | null>(null);
  const loadWallet = useCallback(async () => {
    const { data } = await supabase.from("player_currencies").select("coins,gems,gold").eq("user_id", userId).maybeSingle();
    setWallet({ coins: data?.coins ?? 0, gems: data?.gems ?? 0, gold: data?.gold ?? 0 });
  }, [userId]);
  useEffect(() => { loadWallet(); }, [loadWallet]);

  const buy = async (gunId: string) => {
    setBusy(gunId);
    const { data, error } = await supabase.rpc("buy_shooter1_gun", { _gun_id: gunId });
    setBusy(null);
    const res = data as { ok: boolean; error?: string } | null;
    if (error || !res?.ok) { toast.error(ERRORS[res?.error || ""] || "Purchase failed"); return; }
    toast.success("Gun purchased!");
    await loadWallet();
    onPurchased();
  };

  const list = mode === "inventory" ? GUNS.filter(g => owned.includes(g.id)) : GUNS.filter(g => shooterGunPrice(g));
  return <div className="space-y-4">
    <div className="flex gap-4 text-sm font-semibold">{(["coins", "gems", "gold"] as const).map(c => <span key={c}>{ICON[c]} {wallet[c]}</span>)}</div>
    {mode === "inventory" && list.length === 0 && <p className="text-muted-foreground">You don't own any Shooter1 guns yet. Buy some in the Shop.</p>}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.map(g => {
      const price = shooterGunPrice(g);
      const has = owned.includes(g.id);
      return <div key={g.id} className="rounded-lg border border-border bg-card p-3 space-y-2">
        <div className="flex items-center justify-between gap-2"><span className="font-semibold">{g.icon} {g.name}</span><Badge variant="outline" style={{ borderColor: GUN_RARITY_CONFIG[g.rarity].color, color: GUN_RARITY_CONFIG[g.rarity].color }}>{g.rarity}</Badge></div>
        <p className="text-xs text-muted-foreground">DMG {g.damage} · {g.fireRate}/s · Ammo {g.ammoCapacity} · Reload {g.reloadTime}s</p>
        {mode === "shop" && price && <Button size="sm" className="w-full" disabled={has || busy === g.id || !canAfford(wallet, g)} onClick={() => buy(g.id)}>
          {has ? "Owned" : `Buy ${ICON[price.currency]} ${price.price}`}
        </Button>}
      </div>;
    })}</div>
  </div>;
}
