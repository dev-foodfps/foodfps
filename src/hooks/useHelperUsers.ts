import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
const cache = new Set<string>();
const listeners = new Set<() => void>();
const pending = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
const flush = async () => {
  timer = null;
  const ids = [...pending];
  pending.clear();
  if (!ids.length) return;
  const { data, error } = await (supabase as any).rpc("get_helper_users", { _user_ids: ids });
  if (error) return;
  (data || []).forEach((row: { user_id: string }) => cache.add(row.user_id));
  listeners.forEach(listener => listener());
};
export const useHelperUsers = (userIds: (string | null | undefined)[]) => {
  const [, setTick] = useState(0);
  const key = [...new Set(userIds.filter(Boolean) as string[])].sort().join(",");
  useEffect(() => {
    const listener = () => setTick(value => value + 1);
    listeners.add(listener);
    key.split(",").filter(Boolean).forEach(id => { if (!cache.has(id)) pending.add(id); });
    if (pending.size && !timer) timer = setTimeout(flush, 50);
    return () => { listeners.delete(listener); };
  }, [key]);
  return (userId?: string | null) => !!userId && cache.has(userId);
};
