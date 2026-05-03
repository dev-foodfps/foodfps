import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Adds the special "admin_gun" weapon to a mode's unlocked-weapons list
 * as soon as it mounts, but ONLY for users with the admin or owner role.
 *
 * Usage inside a game mode:
 *   const [unlockedWeapons, setUnlockedWeapons] = useState<Weapon[]>(["pistol"]);
 *   useAdminGunUnlock(setUnlockedWeapons);
 *
 * The setter is typed as `any` because every mode has its own narrow `Weapon`
 * union — passing the literal "admin_gun" through is safe because every mode's
 * Weapon union already includes "admin_gun".
 */
export function useAdminGunUnlock(
  setUnlockedWeapons: (updater: (prev: any[]) => any[]) => void,
) {
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .in("role", ["owner", "admin"]);
      if (cancelled) return;
      if (data && data.length > 0) {
        setUnlockedWeapons((prev) =>
          prev.includes("admin_gun") ? prev : [...prev, "admin_gun"],
        );
      }
    })();
    return () => { cancelled = true; };
  }, [setUnlockedWeapons]);
}
