import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { PotionStock } from "@/lib/potions";
import { toast } from "sonner";

export function usePotions() {
  const [stock, setStock] = useState<PotionStock | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const action = useCallback(async (kind: string, item?: string) => {
    const { data, error } = await supabase.rpc("potion_action", { _action: kind, _item: item ?? null });
    if (error) throw new Error(error.message);
    const next = data as unknown as PotionStock;
    setStock(next);
    setError("");
    window.dispatchEvent(new Event("potions-updated"));
    if (kind === "buy") window.dispatchEvent(new Event("currency-updated"));
    return next;
  }, []);
  const refresh = useCallback(async () => {
    const { data, error } = await supabase.rpc("potion_action", { _action: "status", _item: null });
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
  const run = async (kind: string, item?: string) => {
    if (busy) return null;
    setBusy(true);
    try { return await action(kind, item); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Potion action failed"); return null; }
    finally { setBusy(false); }
  };
  return { stock, busy, error, run, refresh };
}