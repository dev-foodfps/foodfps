import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Pause, Play, Home, Scroll, Gift, CheckCircle } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import type { Quest } from "../types";
import { getQuests, claimQuest } from "../localStore";

interface PauseMenuProps {
  coins: number;
  onResume: () => void;
  onBackToMenu: () => void;
  onCoinsUpdate: (newCoins: number) => void;
}

export const PauseMenu = ({ coins, onResume, onBackToMenu, onCoinsUpdate }: PauseMenuProps) => {
  const [quests, setQuests] = useState<Quest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchQuests();
  }, []);

  const fetchQuests = () => {
    setQuests(getQuests().filter((q) => q.status === "active" || q.status === "completed"));
    setLoading(false);
  };

  const claimReward = (quest: Quest) => {
    if (quest.status !== "completed") return;
    const { coins: newCoins } = claimQuest(quest.id);
    onCoinsUpdate(newCoins);
    toast({
      title: "Reward Claimed!",
      description: `You received ${quest.coin_reward} coins!`,
    });
    fetchQuests();
  };

  const formatProgress = (type: string, current: number, target: number) => {
    if (type === "survive_time") {
      const formatTime = (s: number) => {
        const mins = Math.floor(s / 60);
        const secs = s % 60;
        return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
      };
      return `${formatTime(current)} / ${formatTime(target)}`;
    }
    return `${current}/${getObjectiveLabel(type, target)}`;
  };

  const getObjectiveLabel = (type: string, target: number) => {
    switch (type) {
      case "kills":
        return `${target} kills`;
      case "damage":
        return `${target} damage`;
      case "survive_time":
        return `${target}s`;
      case "collect_coins":
        return `${target} coins`;
      default:
        return target.toString();
    }
  };

  const activeQuests = quests.filter((q) => q.status === "active");
  const completedQuests = quests.filter((q) => q.status === "completed");

  return (
    <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="flex items-center justify-center gap-2 text-2xl">
            <Pause className="w-6 h-6" />
            Game Paused
          </CardTitle>
          <div className="flex items-center justify-center gap-2 text-lg mt-2">
            <span>🪙</span>
            <span className="font-bold text-yellow-500">{coins}</span>
            <span className="text-muted-foreground text-sm">coins</span>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Quest Summary */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Scroll className="w-4 h-4" /> Your Quests
            </h3>

            {loading ? (
              <div className="text-center py-4 text-muted-foreground text-sm">Loading...</div>
            ) : quests.length === 0 ? (
              <div className="text-center py-4 text-muted-foreground text-sm">
                No active quests right now.
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {completedQuests.map((quest) => (
                  <div
                    key={quest.id}
                    className="p-2 bg-green-500/20 border border-green-500/50 rounded-lg"
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-green-500" />
                        <span className="text-sm font-medium text-green-400">{quest.title}</span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => claimReward(quest)}
                        className="h-7 text-xs bg-green-600 hover:bg-green-700 text-white"
                      >
                        <Gift className="w-3 h-3 mr-1" /> Claim 🪙{quest.coin_reward}
                      </Button>
                    </div>
                  </div>
                ))}
                {activeQuests.map((quest) => (
                  <div key={quest.id} className="p-2 bg-muted/50 border border-border rounded-lg">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-sm font-medium">{quest.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatProgress(
                            quest.objective_type,
                            quest.objective_current,
                            quest.objective_target
                          )}
                        </div>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        🪙 {quest.coin_reward}
                      </Badge>
                    </div>
                    <div className="h-1.5 bg-secondary rounded-full overflow-hidden mt-2">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{
                          width: `${Math.min(100, (quest.objective_current / quest.objective_target) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2">
            <Button onClick={onResume} className="w-full" size="lg">
              <Play className="w-5 h-5 mr-2" /> Resume Game
            </Button>
            <Button onClick={onBackToMenu} variant="outline" className="w-full">
              <Home className="w-4 h-4 mr-2" /> Back to Menu
            </Button>
          </div>

          <div className="text-center text-xs text-muted-foreground">Press ESC to resume</div>
        </CardContent>
      </Card>
    </div>
  );
};
