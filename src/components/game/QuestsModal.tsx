import { useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Coins, Gem, Trophy, CheckCircle2, Clock, Target, BookOpen, Compass, Swords } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface QuestsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface Quest {
  id: string;
  name: string;
  description: string;
  quest_type: "daily" | "story" | "challenge" | "exploration";
  objective_type: string;
  objective_value: number;
  reward_xp: number;
  reward_coins: number;
  reward_gems: number;
  reward_gold: number;
  chain_id: string | null;
  chain_order: number;
}

interface PlayerQuest {
  id: string;
  quest_id: string;
  progress: number;
  completed: boolean;
  claimed: boolean;
  expires_at: string | null;
  quest: Quest;
}

const TYPE_ICON: Record<string, any> = {
  daily: Target,
  story: BookOpen,
  challenge: Swords,
  exploration: Compass,
};

const TYPE_LABEL: Record<string, string> = {
  daily: "Daily",
  story: "Story",
  challenge: "Challenge",
  exploration: "Exploration",
};

export const QuestsModal = ({ open, onOpenChange }: QuestsModalProps) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [quests, setQuests] = useState<PlayerQuest[]>([]);
  const [claiming, setClaiming] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      // Assign daily quests if needed
      await supabase.rpc("assign_daily_quests");

      // Auto-start any active story chain (first quest of each chain) if not present
      const { data: chainStarts } = await supabase
        .from("quests")
        .select("id, chain_id, chain_order")
        .not("chain_id", "is", null)
        .eq("chain_order", 1)
        .eq("active", true);

      if (chainStarts && chainStarts.length > 0) {
        const { data: existing } = await supabase
          .from("player_quests")
          .select("quest_id")
          .eq("user_id", user.id);
        const have = new Set((existing || []).map((e: any) => e.quest_id));
        const toInsert = chainStarts
          .filter((q: any) => !have.has(q.id))
          .map((q: any) => ({ user_id: user.id, quest_id: q.id }));
        if (toInsert.length > 0) {
          await supabase.from("player_quests").insert(toInsert);
        }
      }

      // Auto-start all challenge + exploration quests if not yet started
      const { data: extras } = await supabase
        .from("quests")
        .select("id")
        .in("quest_type", ["challenge", "exploration"])
        .eq("active", true);
      if (extras && extras.length > 0) {
        const { data: existing2 } = await supabase
          .from("player_quests")
          .select("quest_id")
          .eq("user_id", user.id);
        const have2 = new Set((existing2 || []).map((e: any) => e.quest_id));
        const toInsert2 = extras
          .filter((q: any) => !have2.has(q.id))
          .map((q: any) => ({ user_id: user.id, quest_id: q.id }));
        if (toInsert2.length > 0) {
          await supabase.from("player_quests").insert(toInsert2);
        }
      }

      // Fetch all player quests with their definitions
      const { data, error } = await supabase
        .from("player_quests")
        .select("id, quest_id, progress, completed, claimed, expires_at, quest:quests(*)")
        .eq("user_id", user.id)
        .order("completed", { ascending: true });

      if (error) throw error;
      setQuests((data as any[])?.filter((p) => p.quest) as PlayerQuest[]);
    } catch (e: any) {
      console.error("[QuestsModal] load error", e);
      toast.error(e.message || "Failed to load quests");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const claim = async (pq: PlayerQuest) => {
    setClaiming(pq.id);
    try {
      const { data, error } = await supabase.rpc("claim_quest_reward", { _player_quest_id: pq.id });
      if (error) throw error;
      const r = data as any;
      const parts: string[] = [];
      if (r?.reward_xp) parts.push(`+${r.reward_xp} XP`);
      if (r?.reward_coins) parts.push(`+${r.reward_coins} coins`);
      if (r?.reward_gems) parts.push(`+${r.reward_gems} gems`);
      if (r?.reward_gold) parts.push(`+${r.reward_gold} gold`);
      toast.success(`Reward claimed! ${parts.join(", ")}`);
      load();
    } catch (e: any) {
      toast.error(e.message || "Failed to claim");
    } finally {
      setClaiming(null);
    }
  };

  const filtered = (type: string) =>
    quests.filter((q) => q.quest.quest_type === type && (type === "daily" ? !q.claimed : true));

  const renderQuest = (pq: PlayerQuest) => {
    const q = pq.quest;
    const Icon = TYPE_ICON[q.quest_type] || Target;
    const pct = Math.min(100, Math.round((pq.progress / Math.max(1, q.objective_value)) * 100));
    const expiresIn = pq.expires_at
      ? Math.max(0, Math.floor((new Date(pq.expires_at).getTime() - Date.now()) / 3600000))
      : null;

    return (
      <div
        key={pq.id}
        className={`rounded-lg border p-4 space-y-2 ${
          pq.completed && !pq.claimed
            ? "border-primary bg-primary/10"
            : pq.claimed
            ? "border-muted bg-muted/30 opacity-60"
            : "border-border bg-card"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <Icon className="w-4 h-4 mt-1 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <div className="font-semibold flex items-center gap-2 flex-wrap">
                {q.name}
                {pq.completed && !pq.claimed && <Badge variant="default">Ready!</Badge>}
                {pq.claimed && <Badge variant="secondary">Claimed</Badge>}
              </div>
              <div className="text-xs text-muted-foreground">{q.description}</div>
            </div>
          </div>
          {expiresIn !== null && !pq.claimed && (
            <Badge variant="outline" className="shrink-0">
              <Clock className="w-3 h-3 mr-1" />
              {expiresIn}h
            </Badge>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span>
              {pq.progress} / {q.objective_value}
            </span>
            <span className="text-muted-foreground">{pct}%</span>
          </div>
          <Progress value={pct} className="h-2" />
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-3 text-xs flex-wrap">
            {q.reward_xp > 0 && (
              <span className="flex items-center gap-1 text-blue-400">
                <Trophy className="w-3 h-3" /> {q.reward_xp} XP
              </span>
            )}
            {q.reward_coins > 0 && (
              <span className="flex items-center gap-1 text-yellow-400">
                <Coins className="w-3 h-3" /> {q.reward_coins}
              </span>
            )}
            {q.reward_gems > 0 && (
              <span className="flex items-center gap-1 text-purple-400">
                <Gem className="w-3 h-3" /> {q.reward_gems}
              </span>
            )}
            {q.reward_gold > 0 && (
              <span className="flex items-center gap-1 text-amber-500">
                <Coins className="w-3 h-3" /> {q.reward_gold} gold
              </span>
            )}
          </div>
          {pq.completed && !pq.claimed && (
            <Button size="sm" onClick={() => claim(pq)} disabled={claiming === pq.id}>
              <CheckCircle2 className="w-3 h-3 mr-1" />
              Claim
            </Button>
          )}
        </div>
      </div>
    );
  };

  const renderTab = (type: string) => {
    const list = filtered(type);
    if (loading) return <div className="text-center text-muted-foreground py-8">Loading…</div>;
    if (list.length === 0)
      return (
        <div className="text-center text-muted-foreground py-8 text-sm">
          No {TYPE_LABEL[type]} quests right now.
        </div>
      );
    return <div className="space-y-3">{list.map(renderQuest)}</div>;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trophy className="w-5 h-5" />
            Quests
          </DialogTitle>
          <DialogDescription>Complete objectives to earn XP and currency rewards.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="daily" className="flex-1 flex flex-col min-h-0">
          <TabsList className="grid grid-cols-4 w-full">
            <TabsTrigger value="daily">Daily</TabsTrigger>
            <TabsTrigger value="story">Story</TabsTrigger>
            <TabsTrigger value="challenge">Challenge</TabsTrigger>
            <TabsTrigger value="exploration">Explore</TabsTrigger>
          </TabsList>
          <ScrollArea className="flex-1 min-h-0 mt-3 pr-3">
            <TabsContent value="daily" className="m-0">{renderTab("daily")}</TabsContent>
            <TabsContent value="story" className="m-0">{renderTab("story")}</TabsContent>
            <TabsContent value="challenge" className="m-0">{renderTab("challenge")}</TabsContent>
            <TabsContent value="exploration" className="m-0">{renderTab("exploration")}</TabsContent>
          </ScrollArea>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
