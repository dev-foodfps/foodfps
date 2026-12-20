import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MATERIALS, POTIONS, type PotionStock } from "@/lib/potions";
import { toast } from "sonner";

// The generated types predate potion_action's nullable _item and _quantity arguments.
const potionArgs = (args: { _action: string; _item: string | null; _quantity?: number }) =>
  args as unknown as { _action: string; _item?: string };

export function usePotions() {
  const [stock, setStock] = useState<PotionStock | null>(null);
  const stockRef = useRef<PotionStock | null>(null);
  stockRef.current = stock;
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const action = useCallback(async (kind: string, item?: string, quantity = 1) => {
    const { data, error } = await supabase.rpc("potion_action", potionArgs({ _action: kind, _item: item ?? null, _quantity: quantity }));
    if (error) throw new Error(error.message);
    const next = data as unknown as PotionStock;
    setStock(next);
    setError("");
    window.dispatchEvent(new Event("potions-updated"));
    if (kind === "buy") window.dispatchEvent(new Event("currency-updated"));
    return next;
  }, []);
  const refresh = useCallback(async () => {
    const { data, error } = await supabase.rpc("potion_action", potionArgs({ _action: "status", _item: null }));
    if (error) { setError(error.message); return; }
    setError("");
    setStock(data as unknown as PotionStock);
  }, []);
  useEffect(() => {
    void refresh();
    const update = () => { void refresh(); };
    window.addEventListener("potions-updated", update);
    return () => window.removeEventListener("potions-updated", update);
  }, [refresh]);
  const run = useCallback(async (kind: string, item?: string, quantity = 1) => {
    if (busyRef.current) return null;
    busyRef.current = true;
    setBusy(true);
    try {
      const collectedMaterial = kind === "collect" ? MATERIALS.find(m => m.id === stockRef.current?.next_material) : undefined;
      const next = await action(kind, item, quantity);
      if (kind === "buy") {
        const material = MATERIALS.find(m => m.id === item);
        if (material) toast.success(`${material.icon} ${quantity} ${material.name} added to your workshop`);
      } else if (kind === "craft") {
        const potion = POTIONS.find(p => p.id === item);
        if (potion) toast.success(`${potion.name} potion crafted`);
      } else if (kind === "collect" && next) {
        toast.success(collectedMaterial ? `${collectedMaterial.icon} Collected ${collectedMaterial.name}` : "Material collected");
      }
      return next;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Potion action failed");
      return null;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [action]);
  return { stock, busy, error, run, refresh };
}
