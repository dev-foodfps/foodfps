import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Gift, Gem, Coins, Star, Shield, Swords, Trophy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface DailyRewardsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface Reward {
  type: string;
  value: string;
  label: string;
  icon: React.ReactNode;
  color: string;
}

const DAILY_REWARDS: Reward[] = [
  { type: "coins", value: "100", label: "100 Coins", icon: <Coins className="w-6 h-6" />, color: "text-yellow-500" },
  { type: "gems", value: "10", label: "10 Gems", icon: <Gem className="w-6 h-6" />, color: "text-purple-500" },
  { type: "godmode", value: "5", label: "5 Min Godmode", icon: <Shield className="w-6 h-6" />, color: "text-blue-500" },
  { type: "coins", value: "250", label: "250 Coins", icon: <Coins className="w-6 h-6" />, color: "text-yellow-500" },
  { type: "all_guns", value: "5", label: "5 Min All Guns", icon: <Swords className="w-6 h-6" />, color: "text-red-500" },
  { type: "gems", value: "25", label: "25 Gems", icon: <Gem className="w-6 h-6" />, color: "text-purple-500" },
  { type: "gold", value: "5", label: "5 Gold", icon: <Star className="w-6 h-6" />, color: "text-amber-500" },
];

export const DailyRewards = ({ open, onOpenChange }: DailyRewardsProps) => {
  const [currentDay, setCurrentDay] = useState(0);
  const [canClaim, setCanClaim] = useState(false);
  const [lastClaimed, setLastClaimed] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  // Paid boosts: upgrade doubles today's reward (300 coins); skip claims the next day now (25 gems).
  const [upgraded, setUpgraded] = useState(false);

  useEffect(() => {
    if (open) {
      setUpgraded(false);
      loadRewardStatus();
    }
  }, [open]);

  const loadRewardStatus = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase.rpc("daily_reward_status");
      if (error) throw error;
      const status = data as { day: number; can_claim: boolean; upgraded: boolean };
      setCurrentDay(status.day); setCanClaim(status.can_claim); setUpgraded(status.upgraded);
    } catch (error) {
      console.error("Error loading rewards:", error);
    } finally {
      setLoading(false);
    }
  };

  const claimReward = async (skip = false) => {
    if (claiming) return;
    setClaiming(true);
    try {
      const { data, error } = await supabase.rpc("claim_daily_reward", { _skip: skip });
      if (error) throw error;
      const reward = data as { type: string; value: number; day: number };
      toast.success(`Claimed ${reward.value} ${reward.type}!`);
      setCanClaim(false); setUpgraded(false); setCurrentDay(reward.day);
      window.dispatchEvent(new Event("currency-updated"));
    } catch { toast.error("Failed to claim reward"); }
    finally { setClaiming(false); }
  };

  const buyBoost = async (kind: "upgrade" | "skip") => {
    const { data, error } = await supabase.rpc("buy_daily_reward_boost", { _kind: kind });
    if (error || !data) {
      toast.error(kind === "upgrade" ? "You need 300 Coins to upgrade" : "You need 25 Gems to skip");
      return false;
    }
    return true;
  };

  const upgradeReward = async () => {
    if (upgraded || claiming) return;
    if (await buyBoost("upgrade")) {
      setUpgraded(true);
      toast.success("Reward upgraded to 2x!");
    }
  };

  const skipToNext = () => claimReward(true);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-primary" />
            Daily Rewards
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-7 gap-2">
              {DAILY_REWARDS.map((reward, index) => (
                <Card
                  key={index}
                  className={`p-2 flex flex-col items-center justify-center text-center aspect-square ${
                    index === currentDay && canClaim
                      ? "border-primary bg-primary/10 ring-2 ring-primary"
                      : index < currentDay || (index === currentDay && !canClaim)
                      ? "bg-secondary/50 opacity-60"
                      : "bg-secondary/30"
                  }`}
                >
                  <span className="text-xs text-muted-foreground mb-1">Day {index + 1}</span>
                  <div className={reward.color}>{reward.icon}</div>
                  <span className="text-[10px] mt-1 font-medium">{reward.label.split(" ")[0]}</span>
                  {(index < currentDay || (index === currentDay && !canClaim)) && (
                    <Trophy className="w-3 h-3 text-green-500 mt-1" />
                  )}
                </Card>
              ))}
            </div>

            {canClaim ? (
              <Button
                className="w-full"
                onClick={() => claimReward()}
                disabled={claiming}
              >
                {claiming ? "Claiming..." : `Claim Day ${currentDay + 1} Reward: ${DAILY_REWARDS[currentDay]!.label}${upgraded ? " (2x)" : ""}`}
              </Button>
            ) : null}
            {canClaim && (
              <Button variant="outline" className="w-full" onClick={upgradeReward} disabled={upgraded || claiming}>
                {upgraded ? "Upgraded to 2x ✓" : "Upgrade to 2x reward · 300 Coins"}
              </Button>
            )}
            {!canClaim && (
              <Button variant="outline" className="w-full" onClick={skipToNext} disabled={claiming}>
                {claiming ? "Claiming..." : `Skip the wait · claim Day ${currentDay + 1} now · 25 Gems`}
              </Button>
            )}
            {canClaim ? null : (
              <div className="text-center py-4">
                <p className="text-muted-foreground">Come back tomorrow for your next reward!</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Current streak: Day {currentDay + 1}
                </p>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
