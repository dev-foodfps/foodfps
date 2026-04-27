import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  initPetRegistry,
  getPetById,
  RARITY_COLORS,
  RARITY_LABELS,
  type Pet,
  type PetRarity,
} from "@/utils/petRegistry";
import { Check, X, PawPrint } from "lucide-react";

interface PetInventoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const RARITY_ORDER: PetRarity[] = ["dragon", "legendary", "epic", "rare", "common"];

export const PetInventoryModal = ({ open, onOpenChange }: PetInventoryModalProps) => {
  const [owned, setOwned] = useState<Pet[]>([]);
  const [equippedId, setEquippedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void load();
  }, [open]);

  const load = async () => {
    setLoading(true);
    try {
      await initPetRegistry();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      setUserId(auth.user.id);

      // Owners auto-receive every pet (idempotent on the server).
      try {
        const { data: roles } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", auth.user.id);
        const isOwner = (roles || []).some((r: any) => r.role === "owner");
        if (isOwner) {
          await supabase.rpc("grant_all_pets_to_owner" as any);
        }
      } catch (e) {
        console.warn("owner pet grant skipped", e);
      }

      const [{ data: ownedRows }, { data: equipped }] = await Promise.all([
        supabase.from("player_pets" as any).select("pet_id").eq("user_id", auth.user.id),
        supabase
          .from("equipped_pet" as any)
          .select("pet_id")
          .eq("user_id", auth.user.id)
          .maybeSingle(),
      ]);

      const pets = ((ownedRows || []) as any[])
        .map((r) => getPetById(r.pet_id))
        .filter((p): p is Pet => !!p);
      setOwned(pets);
      setEquippedId((equipped as any)?.pet_id ?? null);
    } finally {
      setLoading(false);
    }
  };

  const equip = async (pet: Pet | null) => {
    if (!userId) return;
    const { error } = await supabase
      .from("equipped_pet" as any)
      .upsert({ user_id: userId, pet_id: pet?.id ?? null, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) {
      toast.error(error.message);
      return;
    }
    setEquippedId(pet?.id ?? null);
    toast.success(pet ? `Equipped ${pet.name}` : "Pet unequipped");
  };

  const grouped = useMemo(() => {
    const g: Record<PetRarity, Pet[]> = { dragon: [], legendary: [], epic: [], rare: [], common: [] };
    for (const p of owned) g[p.rarity].push(p);
    return g;
  }, [owned]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PawPrint className="w-5 h-5" /> My Pets
          </DialogTitle>
          <DialogDescription>
            Equip one pet to fight alongside you in matches. Dragon equips with 5 hotkey moves (1-5).
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between py-2 border-b">
          <span className="text-sm text-muted-foreground">
            Owned: <strong>{owned.length}</strong>
          </span>
          {equippedId && (
            <Button size="sm" variant="outline" onClick={() => equip(null)}>
              <X className="w-3 h-3 mr-1" /> Unequip
            </Button>
          )}
        </div>

        <ScrollArea className="flex-1 pr-2">
          {loading ? (
            <div className="text-center py-12 text-muted-foreground">Loading...</div>
          ) : owned.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              You don't own any pets yet. Hatch eggs in the shop!
            </div>
          ) : (
            <div className="py-3 space-y-4">
              {RARITY_ORDER.map((rarity) =>
                grouped[rarity].length === 0 ? null : (
                  <div key={rarity}>
                    <h3
                      className="text-sm font-bold mb-2 uppercase tracking-wide"
                      style={{ color: RARITY_COLORS[rarity] }}
                    >
                      {RARITY_LABELS[rarity]}
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {grouped[rarity].map((pet) => {
                        const isEquipped = equippedId === pet.id;
                        return (
                          <Card
                            key={pet.id}
                            className="p-3 flex flex-col gap-2"
                            style={{
                              borderColor: isEquipped ? RARITY_COLORS[rarity] : undefined,
                              borderWidth: isEquipped ? 2 : 1,
                              boxShadow: isEquipped ? `0 0 12px ${RARITY_COLORS[rarity]}80` : undefined,
                            }}
                          >
                            <div className="flex items-center gap-2">
                              <div
                                className="w-10 h-10 rounded-full flex items-center justify-center text-xl border-2"
                                style={{
                                  borderColor: RARITY_COLORS[rarity],
                                  background: `${pet.color}30`,
                                }}
                              >
                                {pet.emoji}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="font-bold text-sm truncate">{pet.name}</div>
                                <Badge
                                  variant="outline"
                                  className="text-[9px] px-1 py-0"
                                  style={{
                                    borderColor: RARITY_COLORS[rarity],
                                    color: RARITY_COLORS[rarity],
                                  }}
                                >
                                  {RARITY_LABELS[rarity]}
                                </Badge>
                              </div>
                            </div>
                            <p className="text-[10px] text-muted-foreground line-clamp-2 min-h-[28px]">
                              {pet.description}
                            </p>
                            {pet.rarity === "dragon" && pet.move_data.moves && (
                              <div className="text-[10px] space-y-0.5">
                                {pet.move_data.moves.map((m) => (
                                  <div key={m.key} className="truncate">
                                    <span className="font-bold" style={{ color: m.color }}>
                                      {m.slot}.
                                    </span>{" "}
                                    {m.name}
                                  </div>
                                ))}
                              </div>
                            )}
                            {pet.rarity !== "dragon" && (
                              <div className="text-[10px] text-muted-foreground">
                                DMG {pet.damage} · RoF {pet.fire_rate}/s · Range {pet.attack_range}
                              </div>
                            )}
                            <Button
                              size="sm"
                              variant={isEquipped ? "secondary" : "default"}
                              disabled={isEquipped}
                              onClick={() => equip(pet)}
                            >
                              {isEquipped ? (
                                <>
                                  <Check className="w-3 h-3 mr-1" /> Equipped
                                </>
                              ) : (
                                "Equip"
                              )}
                            </Button>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};
