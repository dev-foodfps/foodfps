import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Ensures the special "admin_gun" weapon is always present in a mode's
 * unlocked-weapons list, but only for users with admin or owner roles.
 *
 * The `unlockedWeapons` array is also passed in so that if some other code
 * (like loading the saved loadout from the DB) replaces the list AFTER mount,
 * we re-inject `admin_gun` automatically.
 *
 * Usage:
 *   const [unlockedWeapons, setUnlockedWeapons] = useState<Weapon[]>(["pistol"]);
 *   useAdminGunUnlock(unlockedWeapons, setUnlockedWeapons);
 */
export function useAdminGunUnlock(
  unlockedWeapons: any[],
  setUnlockedWeapons: (updater: (prev: any[]) => any[]) => void,
) {
  const isAdminRef = useRef<boolean | null>(null);

  // 1. Check role exactly once per mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) { isAdminRef.current = false; return; }
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .in("role", ["owner", "admin"]);
      if (cancelled) return;
      isAdminRef.current = !!(data && data.length > 0);
      if (isAdminRef.current) {
        setUnlockedWeapons((prev) =>
          prev.includes("admin_gun") ? prev : [...prev, "admin_gun"],
        );
      }
    })();
    return () => { cancelled = true; };
  }, [setUnlockedWeapons]);

  // 2. Re-inject admin_gun any time the list changes and we know the user is
  //    an admin (e.g. after loadUserProgress overwrites the list from the DB).
  useEffect(() => {
    if (isAdminRef.current === true && !unlockedWeapons.includes("admin_gun")) {
      setUnlockedWeapons((prev) =>
        prev.includes("admin_gun") ? prev : [...prev, "admin_gun"],
      );
    }
  }, [unlockedWeapons, setUnlockedWeapons]);
}
