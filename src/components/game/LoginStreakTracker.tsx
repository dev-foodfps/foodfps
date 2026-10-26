import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Flame, Trophy, Calendar, Star, Gift } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface LoginStreakTrackerProps {
  userId: string;
  username: string;
}

export const LoginStreakTracker = ({ userId, username }: LoginStreakTrackerProps) => {
  const [showWelcomeBack, setShowWelcomeBack] = useState(false);
  const [streak, setStreak] = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);
  const [totalLogins, setTotalLogins] = useState(0);
  const [bonusEarned, setBonusEarned] = useState<string | null>(null);

  useEffect(() => {
    trackLogin();
  }, [userId]);

  const trackLogin = async () => {
    try {
      const { data, error } = await supabase.rpc("track_login_reward");
      if (error) throw error;
      const result = data as { current_streak: number; longest_streak: number; total_logins: number; new_login: boolean; coins: number; gems: number; gold: number; first_login: boolean };
      setStreak(result.current_streak); setLongestStreak(result.longest_streak); setTotalLogins(result.total_logins);
      if (result.new_login) {
        setShowWelcomeBack(true);
        setBonusEarned(result.first_login ? "Welcome to FoodFPS! 🎉" : `+${result.coins} Coins, +${result.gems} Gems, +${result.gold} Gold`);
      }
    } catch (error) {
      console.error("Error tracking login streak:", error);
    }
  };

  return (
    <Dialog open={showWelcomeBack} onOpenChange={setShowWelcomeBack}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-center justify-center">
            <Flame className="w-5 h-5 text-orange-500" />
            Welcome Back, {username}!
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <Card className="p-3">
              <Flame className="w-5 h-5 text-orange-500 mx-auto mb-1" />
              <p className="text-xl font-bold">{streak}</p>
              <p className="text-[10px] text-muted-foreground">Day Streak</p>
            </Card>
            <Card className="p-3">
              <Trophy className="w-5 h-5 text-amber-500 mx-auto mb-1" />
              <p className="text-xl font-bold">{longestStreak}</p>
              <p className="text-[10px] text-muted-foreground">Best Streak</p>
            </Card>
            <Card className="p-3">
              <Calendar className="w-5 h-5 text-primary mx-auto mb-1" />
              <p className="text-xl font-bold">{totalLogins}</p>
              <p className="text-[10px] text-muted-foreground">Total Logins</p>
            </Card>
          </div>

          {bonusEarned && (
            <div className="bg-primary/10 border border-primary/30 rounded-lg p-3 text-center">
              <Gift className="w-5 h-5 text-primary mx-auto mb-1" />
              <p className="text-sm font-semibold">{bonusEarned}</p>
            </div>
          )}

          <div className="text-center text-xs text-muted-foreground">
            <p>🔥 Play every day to build your streak!</p>
            <p className="mt-1">Every 3 days: 💎 Gems • Every 7 days: ⭐ Gold</p>
          </div>

          <Button className="w-full" onClick={() => setShowWelcomeBack(false)}>
            Let's Play!
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
