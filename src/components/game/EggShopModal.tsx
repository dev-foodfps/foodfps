import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  initPetRegistry,
  getPetByKey,
  getAllPets,
  RARITY_COLORS,
  RARITY_LABELS,
  type Pet,
  type PetRarity,
} from "@/utils/petRegistry";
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
      { rarity: "legendary", pct: 0.995 },
      { rarity: "dragon", pct: 0.005 },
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
      { rarity: "legendary", pct: 4.95 },
      { rarity: "dragon", pct: 0.05 },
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
      { rarity: "legendary", pct: 14.85 },
      { rarity: "dragon", pct: 0.15 },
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
      { rarity: "legendary", pct: 54.6 },
      { rarity: "dragon", pct: 0.4 },
    ],
  },
  {
    tier: "diamond",
    name: "Diamond Egg",
    cost: { gold: 25 },
    color: "#B9F2FF",
    odds: [
      { rarity: "epic", pct: 20 },
      { rarity: "legendary", pct: 79.5 },
      { rarity: "dragon", pct: 0.5 },
    ],
  },
];

// ─── Spinning wheel reveal ──────────────────────────────────────────────────
// Cycles through every active pet rapidly (Mario-Party / CS:GO crate style)
// and decelerates onto the actual rolled pet.

interface WheelProps {
  finalPet: Pet;
  onDone: () => void;
}

const SpinningWheel = ({ finalPet, onDone }: WheelProps) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [done, setDone] = useState(false);
  const allPets = useRef<Pet[]>(getAllPets());
  const startedAt = useRef<number>(performance.now());

  useEffect(() => {
    if (allPets.current.length === 0) {
      // Registry not loaded; just show final
      setDone(true);
      const t = setTimeout(onDone, 1200);
      return () => clearTimeout(t);
    }

    const finalIdx = allPets.current.findIndex((p) => p.id === finalPet.id);
    const safeFinalIdx = finalIdx >= 0 ? finalIdx : 0;
    let raf = 0;
    let stopped = false;

    const TOTAL_MS = 2600; // total spin duration
    const tick = (): void | (() => void) => {
      if (stopped) return;
      const elapsed = performance.now() - startedAt.current;
      const t = Math.min(1, elapsed / TOTAL_MS);
      // Ease-out cubic: starts fast, slows to a stop
      const eased = 1 - Math.pow(1 - t, 3);
      // Total cycles to spin through (~6 full passes of the pet list)
      const totalSteps = allPets.current.length * 6 + safeFinalIdx;
      const stepsDone = Math.floor(eased * totalSteps);
      const idx = stepsDone % allPets.current.length;
      setCurrentIndex(idx);

      if (t >= 1) {
        // snap exactly to the final pet
        setCurrentIndex(safeFinalIdx);
        setDone(true);
        const t2 = setTimeout(onDone, 1500);
        return () => clearTimeout(t2);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
    };
  }, [finalPet, onDone]);

  const shown = allPets.current[currentIndex] || finalPet;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm"
      onClick={() => done && onDone()}
    >
      <Card
        className="p-8 text-center max-w-sm transition-all duration-300"
        style={{
          borderColor: RARITY_COLORS[shown.rarity],
          borderWidth: 3,
          boxShadow: done
            ? `0 0 60px ${RARITY_COLORS[shown.rarity]}, 0 0 120px ${RARITY_COLORS[shown.rarity]}80`
            : `0 0 30px ${RARITY_COLORS[shown.rarity]}80`,
          transform: done ? "scale(1.1)" : "scale(1)",
        }}
      >
        <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2">
          {done ? "🎉 You got" : "Hatching..."}
        </div>
        <div
          className="text-7xl mb-3 transition-transform"
          style={{
            transform: done ? "scale(1.2) rotate(0deg)" : "scale(1)",
            filter: `drop-shadow(0 0 12px ${RARITY_COLORS[shown.rarity]})`,
          }}
        >
          {shown.emoji}
        </div>
        <div className="text-2xl font-bold mb-2">{shown.name}</div>
        <Badge
          style={{ background: RARITY_COLORS[shown.rarity] }}
          className="text-white text-sm"
        >
          {RARITY_LABELS[shown.rarity]}
        </Badge>
        {done && (
          <p className="text-xs text-muted-foreground mt-4 animate-pulse">
            Click anywhere to close
          </p>
        )}
      </Card>
    </div>
  );
};

export const EggShopModal = ({ open, onOpenChange }: EggShopModalProps) => {
  const [hatching, setHatching] = useState<EggTier | null>(null);
  const [dragonsClaimed, setDragonsClaimed] = useState<number>(0);
  const [currencies, setCurrencies] = useState({ coins: 0, gems: 0, gold: 0 });
  const [reveal, setReveal] = useState<Pet | null>(null);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      await initPetRegistry();
      void loadDragonCount();
      void loadCurrencies();
      void grantAllPetsIfOwner();
    })();
  }, [open]);

  // Owners automatically receive every active pet.
  const grantAllPetsIfOwner = async () => {
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", auth.user.id);
      const isOwner = (roles || []).some((r: any) => r.role === "owner");
      if (!isOwner) return;
      const { data, error } = await supabase.rpc("grant_all_pets_to_owner" as any);
      if (error) {
        console.warn("grant_all_pets_to_owner error", error);
        return;
      }
      const granted = Number(data) || 0;
      if (granted > 0) {
        toast.success(`👑 Owner unlock: ${granted} new pets added`);
      }
    } catch (e) {
      console.warn("grant owner pets failed", e);
    }
  };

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
        setReveal(pet);
        if (pet.rarity === "dragon") {
          // Re-fetch count to reflect the new claim (skipped for owners server-side).
          void loadDragonCount();
        }
      } else {
        toast.success(`Hatched ${petKey}!`);
      }
      await loadCurrencies();
    } catch (e: any) {
      toast.error(e?.message || "Hatch failed");
    } finally {
      setHatching(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] h-[85vh] overflow-hidden flex flex-col">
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

        <ScrollArea className="flex-1 min-h-0 pr-2">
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
          <SpinningWheel
            finalPet={reveal}
            onDone={() => {
              if (reveal.rarity === "dragon") {
                toast.success(`🐉 You hatched the ${reveal.name} (DRAGON)!`);
              } else {
                toast.success(`Hatched ${reveal.name} (${RARITY_LABELS[reveal.rarity]})`);
              }
              setReveal(null);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
