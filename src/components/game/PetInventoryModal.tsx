import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { toUserErrorMessage } from "@/lib/errorMessage";
import {
  initPetRegistry,
  getPetById,
  RARITY_COLORS,
  RARITY_LABELS,
  type Pet,
  type PetRarity,
} from "@/utils/petRegistry";
import { Check, X, PawPrint, ArrowUp, Coins } from "lucide-react";

interface PetInventoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const RARITY_ORDER: PetRarity[] = ["dragon", "legendary", "epic", "rare", "common"];
const MAX_LEVEL = 10;

// Upgrade cost = 200 coins × current level (matches RPC).
const upgradeCost = (level: number) => 200 * level;
// Damage multiplier scales linearly: L1=1.0×, L10=2.8×.
const levelMultiplier = (level: number) => 1 + (Math.max(1, level) - 1) * 0.2;

export const PetInventoryModal = ({ open, onOpenChange }: PetInventoryModalProps) => {
  const [owned, setOwned] = useState<Pet[]>([]);
  const [equippedId, setEquippedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [coins, setCoins] = useState<number>(0);
  const [upgradingId, setUpgradingId] = useState<string | null>(null);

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

      const [{ data: ownedRows }, { data: equipped }, { data: upgRows }, { data: cur }] = await Promise.all([
        supabase.from("player_pets" as any).select("pet_id").eq("user_id", auth.user.id),
        supabase
          .from("equipped_pet" as any)
          .select("pet_id")
          .eq("user_id", auth.user.id)
          .maybeSingle(),
        supabase.from("pet_upgrades" as any).select("pet_id, level").eq("user_id", auth.user.id),
        supabase.from("player_currencies").select("coins").eq("user_id", auth.user.id).maybeSingle(),
      ]);

      const pets = ((ownedRows || []) as any[])
        .map((r) => getPetById(r.pet_id))
        .filter((p): p is Pet => !!p);
      setOwned(pets);
      setEquippedId((equipped as any)?.pet_id ?? null);

      const lvMap: Record<string, number> = {};
      ((upgRows || []) as any[]).forEach((r) => { lvMap[r.pet_id] = r.level; });
      setLevels(lvMap);
      setCoins((cur as any)?.coins ?? 0);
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
      toast.error(toUserErrorMessage(error));
      return;
    }
    setEquippedId(pet?.id ?? null);
    toast.success(pet ? `Equipped ${pet.name}` : "Pet unequipped");
  };

  const upgrade = async (pet: Pet) => {
    const currentLv = levels[pet.id] ?? 1;
    if (currentLv >= MAX_LEVEL) {
      toast.info("Already max level");
      return;
    }
    const cost = upgradeCost(currentLv);
    if (coins < cost) {
      toast.error(`Need ${cost} coins`);
      return;
    }
    setUpgradingId(pet.id);
    try {
      const { data, error } = await supabase.rpc("upgrade_pet" as any, { _pet_id: pet.id });
      if (error) {
        toast.error(error.message || "Upgrade failed");
        return;
      }
      const newLv = (data as number) || currentLv + 1;
      setLevels((m) => ({ ...m, [pet.id]: newLv }));
      setCoins((c) => c - cost);
      toast.success(`${pet.name} → Lv ${newLv}`);
    } finally {
      setUpgradingId(null);
    }
  };

  const grouped = useMemo(() => {
    const g: Record<PetRarity, Pet[]> = { dragon: [], legendary: [], epic: [], rare: [], common: [] };
    for (const p of owned) g[p.rarity].push(p);
    return g;
  }, [owned]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PawPrint className="w-5 h-5" /> My Pets
          </DialogTitle>
          <DialogDescription>
            Equip one pet to fight alongside you. Upgrade pets with coins for more damage and durability. Dragon equips with 5 hotkey moves (1-5).
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between py-2 border-b text-sm">
          <span className="text-muted-foreground">
            Owned: <strong>{owned.length}</strong>
          </span>
          <span className="flex items-center gap-1">
            <Coins className="w-4 h-4 text-amber-500" /> {coins}
          </span>
          {equippedId && (
            <Button size="sm" variant="outline" onClick={() => equip(null)}>
              <X className="w-3 h-3 mr-1" /> Unequip
            </Button>
          )}
        </div>

        <ScrollArea className="flex-1 min-h-0 pr-2">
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {grouped[rarity].map((pet) => {
                        const isEquipped = equippedId === pet.id;
                        const lv = levels[pet.id] ?? 1;
                        const isMax = lv >= MAX_LEVEL;
                        const cost = upgradeCost(lv);
                        const upgrading = upgradingId === pet.id;
                        const dmgEffective = Math.round(pet.damage * levelMultiplier(lv));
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
                                className="w-10 h-10 rounded-full flex items-center justify-center text-xl border-2 relative"
                                style={{
                                  borderColor: RARITY_COLORS[rarity],
                                  background: `${pet.color}30`,
                                }}
                              >
                                {pet.emoji}
                                <span
                                  className="absolute -top-1 -right-1 text-[8px] font-bold px-1 rounded-full"
                                  style={{ background: RARITY_COLORS[rarity], color: "white", lineHeight: 1.2 }}
                                >
                                  {lv}
                                </span>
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
                                  {RARITY_LABELS[rarity]} · Lv {lv}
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
                                DMG {dmgEffective} · RoF {pet.fire_rate}/s · Range {pet.attack_range}
                              </div>
                            )}
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant={isEquipped ? "secondary" : "default"}
                                disabled={isEquipped}
                                onClick={() => equip(pet)}
                                className="flex-1"
                              >
                                {isEquipped ? (
                                  <>
                                    <Check className="w-3 h-3 mr-1" /> Equipped
                                  </>
                                ) : (
                                  "Equip"
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isMax || upgrading || coins < cost}
                                onClick={() => upgrade(pet)}
                                title={isMax ? "Max level" : `Upgrade for ${cost} coins`}
                                className="flex-1"
                              >
                                <ArrowUp className="w-3 h-3 mr-1" />
                                {isMax ? "MAX" : upgrading ? "..." : `${cost}c`}
                              </Button>
                            </div>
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
