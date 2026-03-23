import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface FeatureLock {
  feature_key: string;
  min_role: string;
  label: string;
}

const ROLE_HIERARCHY: Record<string, number> = {
  user: 0,
  beta_tester: 1,
  moderator: 2,
  teacher: 3,
  admin: 4,
  owner: 5,
};

export const useFeatureLocks = () => {
  const [locks, setLocks] = useState<FeatureLock[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLocks = async () => {
    const { data } = await (supabase.from("feature_locks" as any) as any).select("feature_key, min_role, label");
    if (data) setLocks(data);
    setLoading(false);
  };

  useEffect(() => {
    loadLocks();
  }, []);

  const isLocked = (featureKey: string, userRole: string): boolean => {
    const lock = locks.find((l) => l.feature_key === featureKey);
    if (!lock) return false; // no lock = open to all
    const userLevel = ROLE_HIERARCHY[userRole] ?? 0;
    const requiredLevel = ROLE_HIERARCHY[lock.min_role] ?? 0;
    return userLevel < requiredLevel;
  };

  const getLock = (featureKey: string): FeatureLock | undefined => {
    return locks.find((l) => l.feature_key === featureKey);
  };

  return { locks, loading, isLocked, getLock, refetch: loadLocks };
};
