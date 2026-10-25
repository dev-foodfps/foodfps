import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Shared cache of each player's highest non-user rank (server-resolved via get_display_ranks). */
const cache = new Map<string, string | null>();
const listeners = new Set<() => void>();
const pending = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;

const flush = async () => {
  timer = null;
  const ids = [...pending];
  pending.clear();
  if (ids.length === 0) return;
  const { data, error } = await supabase.rpc("get_display_ranks", { _user_ids: ids });
  if (error) { ids.forEach(id => cache.delete(id)); return; }
  ids.forEach(id => cache.set(id, null));
  (data || []).forEach((r: { user_id: string; rank: string }) => cache.set(r.user_id, r.rank));
  listeners.forEach(l => l());
};

const request = (ids: string[]) => {
  let added = false;
  ids.forEach(id => {
    if (id && !cache.has(id) && !pending.has(id)) { pending.add(id); added = true; }
  });
  if (added && !timer) timer = setTimeout(flush, 50);
};

export const RANK_LABELS: Record<string, string> = {
  fake_admin: "FAKE ADMIN",
  fake_owner: "FAKE OWNER",
  owner: "OWNER", admin: "ADMIN", teacher: "TEACHER", moderator: "MOD", creator: "CREATOR", beta_tester: "BETA",
};

export const useDisplayRanks = (userIds: (string | null | undefined)[]) => {
  const [, setTick] = useState(0);
  const key = [...new Set(userIds.filter(Boolean) as string[])].sort().join(",");
  useEffect(() => {
    const l = () => setTick(t => t + 1);
    listeners.add(l);
    request(key ? key.split(",") : []);
    return () => { listeners.delete(l); };
  }, [key]);
  return (userId?: string | null): string | null => (userId ? cache.get(userId) ?? null : null);
};
