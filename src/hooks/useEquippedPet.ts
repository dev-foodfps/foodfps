import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getPetById, initPetRegistry, subscribePetRegistry, type Pet } from "@/utils/petRegistry";

/**
 * Returns the currently equipped Pet (or null) for the logged-in user.
 * Stays in sync via realtime + petRegistry updates.
 */
export const useEquippedPet = (): Pet | null => {
  const [petId, setPetId] = useState<string | null>(null);
  const [pet, setPet] = useState<Pet | null>(null);

  useEffect(() => {
    let cancelled = false;
    let userId: string | null = null;
    let channel: any = null;

    const load = async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      userId = auth.user.id;

      await initPetRegistry();

      const { data } = await supabase
        .from("equipped_pet" as any)
        .select("pet_id")
        .eq("user_id", userId)
        .maybeSingle();
      if (cancelled) return;
      setPetId((data as any)?.pet_id ?? null);

      channel = supabase
        .channel(`equipped_pet_${userId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "equipped_pet", filter: `user_id=eq.${userId}` },
          (payload: any) => {
            const row = payload.new || payload.old;
            setPetId(row?.pet_id ?? null);
          }
        )
        .subscribe();
    };

    load();
    const unsub = subscribePetRegistry(() => {
      setPetId((id) => id);
    });

    return () => {
      cancelled = true;
      unsub();
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (!petId) {
      setPet(null);
      return;
    }
    const p = getPetById(petId);
    if (p) {
      setPet(p);
    } else {
      // registry may still be loading; subscribe once
      const unsub = subscribePetRegistry(() => {
        const px = getPetById(petId);
        if (px) {
          setPet(px);
          unsub();
        }
      });
      return unsub;
    }
  }, [petId]);

  return pet;
};
