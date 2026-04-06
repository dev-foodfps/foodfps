import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { ArrowLeft, User, Users, Shield, Gift, ShoppingBag, Heart, Swords, Lock, MessageSquare, Trophy, Zap } from "lucide-react";

interface TargetProfile {
  user_id: string;
  username: string;
  total_score: number;
  bio: string | null;
  avatar_url: string | null;
  status: string | null;
}

const DebugPanel = () => {
  const navigate = useNavigate();
  const [target, setTarget] = useState("");
  const [isGlobal, setIsGlobal] = useState(false);
  const [profile, setProfile] = useState<TargetProfile | null>(null);
  const [allProfiles, setAllProfiles] = useState<TargetProfile[]>([]);
  const [loading, setLoading] = useState(true);

  // Editable fields
  const [newScore, setNewScore] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newBio, setNewBio] = useState("");

  // Currency
  const [addCoins, setAddCoins] = useState("");
  const [addGems, setAddGems] = useState("");
  const [addGold, setAddGold] = useState("");

  // Health overrides (stored in sessionStorage for game to pick up)
  const [playerHealth, setPlayerHealth] = useState("");
  const [enemyHealth, setEnemyHealth] = useState("");

  // Feature lock per user
  const [featureLocks, setFeatureLocks] = useState<any[]>([]);
  const [userFeatureOverrides, setUserFeatureOverrides] = useState<Record<string, boolean>>({});

  // Anti-cheat
  const [antiCheatEnabled, setAntiCheatEnabled] = useState(true);

  // Daily rewards
  const [dailyRewards, setDailyRewards] = useState<any[]>([]);

  // Messages
  const [messages, setMessages] = useState<any[]>([]);

  // Shop items
  const [shopItems, setShopItems] = useState<any[]>([]);

  // Admin abuse events
  const [abuseEvents, setAbuseEvents] = useState<any[]>([]);

  useEffect(() => {
    const debugTarget = sessionStorage.getItem("debug_target");
    if (!debugTarget) {
      navigate("/auth");
      return;
    }
    const isAll = debugTarget === "@everyone";
    setIsGlobal(isAll);
    setTarget(debugTarget);
    loadData(debugTarget, isAll);
  }, [navigate]);

  const loadData = async (targetName: string, global: boolean) => {
    setLoading(true);
    try {
      if (global) {
        const { data } = await supabase.from("profiles").select("user_id, username, total_score, bio, avatar_url, status").limit(100);
        if (data) setAllProfiles(data);
      } else {
        const { data } = await supabase.from("profiles").select("user_id, username, total_score, bio, avatar_url, status").ilike("username", targetName).single();
        if (data) {
          setProfile(data);
          setNewScore(String(data.total_score));
          setNewUsername(data.username);
          setNewBio(data.bio || "");
          loadUserData(data.user_id);
        } else {
          toast.error("Player not found: " + targetName);
        }
      }

      // Load shared data
      const [featureRes, shopRes, abuseRes] = await Promise.all([
        (supabase.from("feature_locks" as any) as any).select("*"),
        supabase.from("shop_items").select("*"),
        supabase.from("admin_abuse_events").select("*").eq("is_active", true),
      ]);
      if (featureRes.data) setFeatureLocks(featureRes.data);
      if (shopRes.data) setShopItems(shopRes.data);
      if (abuseRes.data) setAbuseEvents(abuseRes.data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const loadUserData = async (userId: string) => {
    const [rewardsRes, messagesRes] = await Promise.all([
      supabase.from("daily_rewards").select("*").eq("user_id", userId).order("claimed_at", { ascending: false }).limit(20),
      supabase.from("messages").select("*").or(`from_user_id.eq.${userId},to_user_id.eq.${userId}`).order("created_at", { ascending: false }).limit(50),
    ]);
    if (rewardsRes.data) setDailyRewards(rewardsRes.data);
    if (messagesRes.data) setMessages(messagesRes.data);
  };

  const handleUpdateScore = async () => {
    if (!newScore) return;
    const score = parseInt(newScore);
    if (isNaN(score)) return;

    if (isGlobal) {
      const { error } = await supabase.from("profiles").update({ total_score: score } as any).neq("user_id", "00000000-0000-0000-0000-000000000000");
      if (error) toast.error(error.message);
      else toast.success(`Set all players' score to ${score}`);
    } else if (profile) {
      const { error } = await supabase.from("profiles").update({ total_score: score } as any).eq("user_id", profile.user_id);
      if (error) toast.error(error.message);
      else toast.success(`Score updated to ${score}`);
    }
  };

  const handleUpdateUsername = async () => {
    if (!newUsername.trim() || !profile) return;
    const { error } = await supabase.from("profiles").update({ username: newUsername.trim() } as any).eq("user_id", profile.user_id);
    if (error) toast.error(error.message);
    else toast.success("Username updated");
  };

  const handleGiftCurrency = async () => {
    const coins = parseInt(addCoins) || 0;
    const gems = parseInt(addGems) || 0;
    const gold = parseInt(addGold) || 0;
    if (coins === 0 && gems === 0 && gold === 0) return;

    if (isGlobal) {
      // Gift to all by fetching all user_ids
      const { data: profiles } = await supabase.from("profiles").select("user_id");
      if (profiles) {
        for (const p of profiles) {
          await supabase.rpc("add_player_currency", { _user_id: p.user_id, _coins: coins, _gems: gems, _gold: gold });
        }
        toast.success(`Gifted currency to ${profiles.length} players`);
      }
    } else if (profile) {
      const { data, error } = await supabase.rpc("add_player_currency", { _user_id: profile.user_id, _coins: coins, _gems: gems, _gold: gold });
      if (error) toast.error(error.message);
      else toast.success("Currency added");
    }
  };

  const handleSetHealthOverrides = () => {
    const ph = parseInt(playerHealth);
    const eh = parseInt(enemyHealth);
    if (!isNaN(ph)) sessionStorage.setItem("debug_player_health", String(ph));
    else sessionStorage.removeItem("debug_player_health");
    if (!isNaN(eh)) sessionStorage.setItem("debug_enemy_health", String(eh));
    else sessionStorage.removeItem("debug_enemy_health");

    if (isGlobal) {
      sessionStorage.setItem("debug_health_global", "true");
    } else if (profile) {
      sessionStorage.setItem("debug_health_target", profile.user_id);
      sessionStorage.removeItem("debug_health_global");
    }
    toast.success("Health overrides saved (applies next game)");
  };

  const handleToggleAntiCheat = async () => {
    if (!profile) return;
    const newVal = !antiCheatEnabled;
    setAntiCheatEnabled(newVal);
    // Store anti-cheat bypass in sessionStorage for the target
    sessionStorage.setItem(`debug_anticheat_${profile.user_id}`, newVal ? "on" : "off");
    toast.success(`Anti-cheat ${newVal ? "enabled" : "disabled"} for ${profile.username}`);
  };

  const handleToggleShopItem = async (itemId: string, currentActive: boolean) => {
    const { error } = await supabase.from("shop_items").update({ is_active: !currentActive }).eq("id", itemId);
    if (error) toast.error(error.message);
    else {
      setShopItems(prev => prev.map(i => i.id === itemId ? { ...i, is_active: !currentActive } : i));
      toast.success(`Shop item ${!currentActive ? "enabled" : "disabled"}`);
    }
  };

  const handleToggleAbuseEvent = async (eventId: string, currentActive: boolean) => {
    const { error } = await supabase.from("admin_abuse_events").update({ is_active: !currentActive }).eq("id", eventId);
    if (error) toast.error(error.message);
    else {
      setAbuseEvents(prev => prev.map(e => e.id === eventId ? { ...e, is_active: !currentActive } : e));
      toast.success(`Abuse event ${!currentActive ? "activated" : "deactivated"}`);
    }
  };

  const handleDeleteReward = async (rewardId: string) => {
    // We can't delete via RLS, but we can note it
    toast.info("Daily reward entries are read-only from debug panel");
  };

  const handleExit = () => {
    sessionStorage.removeItem("debug_target");
    navigate("/auth");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading debug panel...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Header */}
        <Card className="p-4 bg-card border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={handleExit}>
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div>
                <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
                  <Shield className="w-5 h-5 text-destructive" />
                  Debug Panel
                </h1>
                <p className="text-sm text-muted-foreground">
                  {isGlobal ? (
                    <span className="flex items-center gap-1"><Users className="w-4 h-4" /> Targeting: @everyone</span>
                  ) : (
                    <span className="flex items-center gap-1"><User className="w-4 h-4" /> Targeting: {profile?.username || target}</span>
                  )}
                </p>
              </div>
            </div>
            <Button variant="destructive" size="sm" onClick={handleExit}>Exit Debug</Button>
          </div>
        </Card>

        <Tabs defaultValue="profile" className="space-y-4">
          <TabsList className="flex flex-wrap gap-1 h-auto p-1">
            <TabsTrigger value="profile" className="gap-1 text-xs"><User className="w-3 h-3" />Profile</TabsTrigger>
            <TabsTrigger value="currency" className="gap-1 text-xs"><Gift className="w-3 h-3" />Currency</TabsTrigger>
            <TabsTrigger value="health" className="gap-1 text-xs"><Heart className="w-3 h-3" />Health</TabsTrigger>
            <TabsTrigger value="features" className="gap-1 text-xs"><Lock className="w-3 h-3" />Features</TabsTrigger>
            <TabsTrigger value="anticheat" className="gap-1 text-xs"><Shield className="w-3 h-3" />Anti-Cheat</TabsTrigger>
            <TabsTrigger value="messages" className="gap-1 text-xs"><MessageSquare className="w-3 h-3" />Messages</TabsTrigger>
            <TabsTrigger value="rewards" className="gap-1 text-xs"><Trophy className="w-3 h-3" />Rewards</TabsTrigger>
            <TabsTrigger value="shop" className="gap-1 text-xs"><ShoppingBag className="w-3 h-3" />Shop</TabsTrigger>
            <TabsTrigger value="abuse" className="gap-1 text-xs"><Zap className="w-3 h-3" />Abuse</TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Profile Settings</h2>
              {isGlobal ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">Set score for ALL {allProfiles.length} players</p>
                  <div className="flex gap-2">
                    <Input value={newScore} onChange={e => setNewScore(e.target.value)} placeholder="Score" className="bg-input border-border" />
                    <Button variant="gaming" onClick={handleUpdateScore}>Set All Scores</Button>
                  </div>
                </div>
              ) : profile ? (
                <div className="space-y-3">
                  <div className="p-3 bg-secondary/30 rounded-lg text-sm">
                    <p><strong>User ID:</strong> {profile.user_id}</p>
                    <p><strong>Current Score:</strong> {profile.total_score}</p>
                    <p><strong>Status:</strong> {profile.status || "unknown"}</p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-muted-foreground">Change Username</label>
                    <div className="flex gap-2">
                      <Input value={newUsername} onChange={e => setNewUsername(e.target.value)} className="bg-input border-border" />
                      <Button variant="gaming" size="sm" onClick={handleUpdateUsername}>Update</Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-muted-foreground">Change Score</label>
                    <div className="flex gap-2">
                      <Input value={newScore} onChange={e => setNewScore(e.target.value)} type="number" className="bg-input border-border" />
                      <Button variant="gaming" size="sm" onClick={handleUpdateScore}>Update</Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-muted-foreground">Change Password</label>
                    <p className="text-xs text-muted-foreground">Use the <a href="/adminpasswordreset" className="text-primary underline">Admin Password Reset</a> tool</p>
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground">Player not found</p>
              )}
            </Card>
          </TabsContent>

          {/* Currency Tab */}
          <TabsContent value="currency">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Currency</h2>
              <p className="text-sm text-muted-foreground">{isGlobal ? "Add currency to ALL players" : `Add currency to ${profile?.username}`}</p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs text-muted-foreground">Coins</label>
                  <Input value={addCoins} onChange={e => setAddCoins(e.target.value)} type="number" placeholder="0" className="bg-input border-border" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Gems</label>
                  <Input value={addGems} onChange={e => setAddGems(e.target.value)} type="number" placeholder="0" className="bg-input border-border" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Gold</label>
                  <Input value={addGold} onChange={e => setAddGold(e.target.value)} type="number" placeholder="0" className="bg-input border-border" />
                </div>
              </div>
              <Button variant="gaming" onClick={handleGiftCurrency}>Add Currency</Button>
            </Card>
          </TabsContent>

          {/* Health Tab */}
          <TabsContent value="health">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">In-Game Health Overrides</h2>
              <p className="text-xs text-muted-foreground">These override health values for the next game session{isGlobal ? " (all players)" : ""}.</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-muted-foreground">Player Health</label>
                  <Input value={playerHealth} onChange={e => setPlayerHealth(e.target.value)} type="number" placeholder="100" className="bg-input border-border" />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground">Enemy Health</label>
                  <Input value={enemyHealth} onChange={e => setEnemyHealth(e.target.value)} type="number" placeholder="100" className="bg-input border-border" />
                </div>
              </div>
              <Button variant="gaming" onClick={handleSetHealthOverrides}>Save Overrides</Button>
            </Card>
          </TabsContent>

          {/* Features Tab */}
          <TabsContent value="features">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Feature Locks</h2>
              <p className="text-xs text-muted-foreground">
                {isGlobal ? "These affect all players globally." : `Override feature access for ${profile?.username}.`}
              </p>
              {featureLocks.length === 0 ? (
                <p className="text-sm text-muted-foreground">No feature locks configured</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {featureLocks.map((lock: any) => (
                    <div key={lock.id} className="flex items-center justify-between p-2 bg-secondary/30 rounded">
                      <div>
                        <p className="text-sm font-medium text-foreground">{lock.label || lock.feature_key}</p>
                        <p className="text-xs text-muted-foreground">Min role: {lock.min_role}</p>
                      </div>
                      <Switch
                        checked={userFeatureOverrides[lock.feature_key] !== false}
                        onCheckedChange={(checked) => {
                          setUserFeatureOverrides(prev => ({ ...prev, [lock.feature_key]: checked }));
                          if (!isGlobal && profile) {
                            sessionStorage.setItem(`debug_feature_${profile.user_id}_${lock.feature_key}`, checked ? "open" : "locked");
                          } else {
                            sessionStorage.setItem(`debug_feature_global_${lock.feature_key}`, checked ? "open" : "locked");
                          }
                          toast.success(`${lock.feature_key} ${checked ? "unlocked" : "locked"}`);
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          {/* Anti-Cheat Tab */}
          <TabsContent value="anticheat">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Anti-Cheat</h2>
              {isGlobal ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-3 bg-secondary/30 rounded">
                    <span className="text-sm text-foreground">Disable Anti-Cheat Globally</span>
                    <Switch
                      checked={!antiCheatEnabled}
                      onCheckedChange={(checked) => {
                        setAntiCheatEnabled(!checked);
                        sessionStorage.setItem("debug_anticheat_global", checked ? "off" : "on");
                        toast.success(`Anti-cheat globally ${checked ? "disabled" : "enabled"}`);
                      }}
                    />
                  </div>
                </div>
              ) : profile ? (
                <div className="flex items-center justify-between p-3 bg-secondary/30 rounded">
                  <span className="text-sm text-foreground">Anti-Cheat for {profile.username}</span>
                  <Switch checked={antiCheatEnabled} onCheckedChange={handleToggleAntiCheat} />
                </div>
              ) : null}
            </Card>
          </TabsContent>

          {/* Messages Tab */}
          <TabsContent value="messages">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Messages</h2>
              {isGlobal ? (
                <p className="text-sm text-muted-foreground">Select a specific player to view messages</p>
              ) : messages.length === 0 ? (
                <p className="text-sm text-muted-foreground">No messages found</p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {messages.map((msg: any) => (
                    <div key={msg.id} className="p-2 bg-secondary/30 rounded text-sm">
                      <div className="flex justify-between">
                        <span className="font-medium text-foreground">{msg.from_username} → {msg.to_username}</span>
                        <span className="text-xs text-muted-foreground">{new Date(msg.created_at).toLocaleDateString()}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1"><strong>{msg.subject}:</strong> {msg.content.slice(0, 100)}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          {/* Rewards Tab */}
          <TabsContent value="rewards">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Daily Rewards</h2>
              {isGlobal ? (
                <p className="text-sm text-muted-foreground">Select a specific player to view rewards</p>
              ) : dailyRewards.length === 0 ? (
                <p className="text-sm text-muted-foreground">No rewards claimed</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {dailyRewards.map((r: any) => (
                    <div key={r.id} className="flex justify-between items-center p-2 bg-secondary/30 rounded text-sm">
                      <span className="text-foreground">{r.reward_type}: {r.reward_value}</span>
                      <span className="text-xs text-muted-foreground">{new Date(r.claimed_at).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          {/* Shop Tab */}
          <TabsContent value="shop">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Shop Items</h2>
              {shopItems.length === 0 ? (
                <p className="text-sm text-muted-foreground">No shop items</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {shopItems.map((item: any) => (
                    <div key={item.id} className="flex items-center justify-between p-2 bg-secondary/30 rounded">
                      <div>
                        <p className="text-sm font-medium text-foreground">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{item.item_type} · {item.price_coins}c / {item.price_gems}g / {item.price_gold}au</p>
                      </div>
                      <Switch checked={item.is_active} onCheckedChange={() => handleToggleShopItem(item.id, item.is_active)} />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          {/* Abuse Tab */}
          <TabsContent value="abuse">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Admin Abuse Events</h2>
              {abuseEvents.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active abuse events</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {abuseEvents.map((event: any) => (
                    <div key={event.id} className="flex items-center justify-between p-2 bg-secondary/30 rounded">
                      <div>
                        <p className="text-sm font-medium text-foreground">{event.event_type}</p>
                        <p className="text-xs text-muted-foreground">Expires: {new Date(event.expires_at).toLocaleString()}</p>
                      </div>
                      <Switch checked={event.is_active} onCheckedChange={() => handleToggleAbuseEvent(event.id, event.is_active)} />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default DebugPanel;
