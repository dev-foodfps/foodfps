import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { initPetRegistry, getPetByKey, RARITY_COLORS, RARITY_LABELS, type PetRarity } from "@/utils/petRegistry";
import { Egg, Coins, Gem, Award } from "lucide-react";

interface EggShopModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type EggTier = "wood" | "bronze" | "silver" | "gold" | "diamond";

interface EggDef {
  tier: EggTier;
  name: string;
  cost: { coins?: number; gems?: number; gold?: number };
  color: string;
  odds: Array<{ rarity: PetRarity; pct: number }>;
}

const EGGS: EggDef[] = [
  {
    tier: "wood",
    name: "Wood Egg",
    cost: { coins: 200 },
    color: "#8B4513",
    odds: [
      { rarity: "common", pct: 70 },
      { rarity: "rare", pct: 25 },
      { rarity: "epic", pct: 4 },
      { rarity: "legendary", pct: 0.9 },
      { rarity: "dragon", pct: 0.1 },
    ],
  },
  {
    tier: "bronze",
    name: "Bronze Egg",
    cost: { coins: 1000 },
    color: "#CD7F32",
    odds: [
      { rarity: "common", pct: 40 },
      { rarity: "rare", pct: 40 },
      { rarity: "epic", pct: 15 },
      { rarity: "legendary", pct: 4 },
      { rarity: "dragon", pct: 1 },
    ],
  },
  {
    tier: "silver",
    name: "Silver Egg",
    cost: { gems: 50 },
    color: "#C0C0C0",
    odds: [
      { rarity: "common", pct: 15 },
      { rarity: "rare", pct: 35 },
      { rarity: "epic", pct: 35 },
      { rarity: "legendary", pct: 12 },
      { rarity: "dragon", pct: 3 },
    ],
  },
  {
    tier: "gold",
    name: "Gold Egg",
    cost: { gems: 200 },
    color: "#FFD700",
    odds: [
      { rarity: "rare", pct: 10 },
      { rarity: "epic", pct: 35 },
      { rarity: "legendary", pct: 47 },
      { rarity: "dragon", pct: 8 },
    ],
  },
  {
    tier: "diamond",
    name: "Diamond Egg",
    cost: { gold: 25 },
    color: "#B9F2FF",
    odds: [
      { rarity: "epic", pct: 20 },
      { rarity: "legendary", pct: 71 },
      { rarity: "dragon", pct: 9 },
    ],
  },
];

export const EggShopModal = ({ open, onOpenChange }: EggShopModalProps) => {
  const [hatching, setHatching] = useState<EggTier | null>(null);
  const [dragonsClaimed, setDragonsClaimed] = useState<number>(0);
  const [currencies, setCurrencies] = useState({ coins: 0, gems: 0, gold: 0 });
  const [reveal, setReveal] = useState<{ name: string; emoji: string; rarity: PetRarity } | null>(null);

  useEffect(() => {
    if (!open) return;
    initPetRegistry();
    void loadDragonCount();
    void loadCurrencies();
  }, [open]);

  const loadDragonCount = async () => {
    const { count } = await supabase
      .from("dragon_claims" as any)
      .select("*", { count: "exact", head: true });
    setDragonsClaimed(count ?? 0);
  };

  const loadCurrencies = async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const { data } = await supabase
      .from("player_currencies")
      .select("coins,gems,gold")
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (data) setCurrencies({ coins: data.coins, gems: data.gems, gold: data.gold });
  };

  const canAfford = (egg: EggDef) =>
    currencies.coins >= (egg.cost.coins || 0) &&
    currencies.gems >= (egg.cost.gems || 0) &&
    currencies.gold >= (egg.cost.gold || 0);

  const hatch = async (egg: EggDef) => {
    if (!canAfford(egg)) {
      toast.error("Not enough currency");
      return;
    }
    setHatching(egg.tier);
    try {
      const { data, error } = await supabase.rpc("hatch_egg" as any, { _egg_tier: egg.tier });
      if (error) {
        toast.error(error.message || "Hatch failed");
        return;
      }
      const petKey = data as string;
      const pet = getPetByKey(petKey);
      if (pet) {
        setReveal({ name: pet.name, emoji: pet.emoji, rarity: pet.rarity });
        if (pet.rarity === "dragon") {
          toast.success(`🐉 You hatched a DRAGON! Only ${5 - (dragonsClaimed + 1)} remain.`);
        } else {
          toast.success(`Hatched ${pet.name} (${RARITY_LABELS[pet.rarity]})`);
        }
      } else {
        toast.success(`Hatched ${petKey}!`);
      }
      await loadDragonCount();
      await loadCurrencies();
    } catch (e: any) {
      toast.error(e?.message || "Hatch failed");
    } finally {
      setHatching(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Egg className="w-5 h-5" /> Pet Eggs
          </DialogTitle>
          <DialogDescription>
            Hatch eggs to collect pets. The rarer the egg, the better your odds — but Dragon is always under 10%.
            <br />
            <span className="text-destructive font-semibold">
              🐉 Dragons claimed worldwide: {dragonsClaimed} / 5
            </span>
            {dragonsClaimed >= 5 && (
              <span className="block text-xs text-muted-foreground mt-1">
                All 5 Dragons have been claimed. Dragon rolls now downgrade to Legendary.
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 text-sm pb-2 border-b">
          <span className="flex items-center gap-1"><Coins className="w-4 h-4 text-amber-500" /> {currencies.coins}</span>
          <span className="flex items-center gap-1"><Gem className="w-4 h-4 text-cyan-400" /> {currencies.gems}</span>
          <span className="flex items-center gap-1"><Award className="w-4 h-4 text-yellow-400" /> {currencies.gold}</span>
        </div>

        <ScrollArea className="flex-1 pr-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-3">
            {EGGS.map((egg) => (
              <Card key={egg.tier} className="p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-2xl border-2"
                      style={{ borderColor: egg.color, background: `${egg.color}30` }}
                    >
                      🥚
                    </div>
                    <div>
                      <h3 className="font-bold">{egg.name}</h3>
                      <p className="text-xs text-muted-foreground">
                        {egg.cost.coins ? `${egg.cost.coins} coins` : ""}
                        {egg.cost.gems ? `${egg.cost.gems} gems` : ""}
                        {egg.cost.gold ? `${egg.cost.gold} gold` : ""}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {egg.odds.map((o) => (
                    <Badge
                      key={o.rarity}
                      variant="outline"
                      className="text-[10px]"
                      style={{ borderColor: RARITY_COLORS[o.rarity], color: RARITY_COLORS[o.rarity] }}
                    >
                      {RARITY_LABELS[o.rarity]} {o.pct}%
                    </Badge>
                  ))}
                </div>
                <Button
                  onClick={() => hatch(egg)}
                  disabled={!canAfford(egg) || hatching !== null}
                >
                  {hatching === egg.tier ? "Hatching..." : "Hatch"}
                </Button>
              </Card>
            ))}
          </div>
        </ScrollArea>

        {reveal && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm"
            onClick={() => setReveal(null)}
          >
            <Card
              className="p-8 text-center animate-in zoom-in-95 max-w-sm"
              style={{
                borderColor: RARITY_COLORS[reveal.rarity],
                borderWidth: 3,
                boxShadow: `0 0 40px ${RARITY_COLORS[reveal.rarity]}`,
              }}
            >
              <div className="text-6xl mb-3">{reveal.emoji}</div>
              <div className="text-2xl font-bold mb-1">{reveal.name}</div>
              <Badge style={{ background: RARITY_COLORS[reveal.rarity] }} className="text-white">
                {RARITY_LABELS[reveal.rarity]}
              </Badge>
              <p className="text-xs text-muted-foreground mt-3">Click anywhere to close</p>
            </Card>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
