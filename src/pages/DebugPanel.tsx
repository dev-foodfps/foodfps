import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { toUserErrorMessage } from "@/lib/errorMessage";
import {
  ArrowLeft, User, Users, Shield, Gift, ShoppingBag, Heart, Swords, Lock,
  MessageSquare, Trophy, Zap, Ban, Crown, Package, Eye, Crosshair, Gauge
} from "lucide-react";

interface TargetProfile {
  user_id: string;
  username: string;
  total_score: number;
  bio: string | null;
  avatar_url: string | null;
  status: string | null;
  boss_level: number;
  ranked_rank: string | null;
  ranked_tier: number | null;
}

const ABUSE_EVENT_TYPES = [
  "ultimate_rainbow", "godmode_all", "double_coins", "chaos_mode",
  "birthday_mode", "speed_boost", "slow_motion", "giant_mode",
  "tiny_mode", "infinite_ammo", "one_shot_kill"
];

const ROLE_OPTIONS = ["user", "moderator", "teacher", "admin", "owner"] as const;

const DebugPanel = () => {
  const navigate = useNavigate();
  const [target, setTarget] = useState("");
  const [isGlobal, setIsGlobal] = useState(false);
  const [profile, setProfile] = useState<TargetProfile | null>(null);
  const [allProfiles, setAllProfiles] = useState<TargetProfile[]>([]);
  const [loading, setLoading] = useState(true);

  // Profile
  const [newScore, setNewScore] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newBio, setNewBio] = useState("");
  const [newBossLevel, setNewBossLevel] = useState("");

  // Currency
  const [addCoins, setAddCoins] = useState("");
  const [addGems, setAddGems] = useState("");
  const [addGold, setAddGold] = useState("");

  // Health overrides - stored in a global window bridge so GameCanvas picks them up
  const [playerHealthVal, setPlayerHealthVal] = useState(100);
  const [enemyHealthVal, setEnemyHealthVal] = useState(100);
  const [playerSpeed, setPlayerSpeed] = useState(1);
  const [enemySpeed, setEnemySpeed] = useState(1);
  const [maxEnemies, setMaxEnemies] = useState(10);
  const [spawnInterval, setSpawnInterval] = useState(2);
  const [godMode, setGodMode] = useState(false);
  const [infiniteAmmo, setInfiniteAmmo] = useState(false);
  const [scoreMultiplier, setScoreMultiplier] = useState(1);

  // Feature locks
  const [featureLocks, setFeatureLocks] = useState<any[]>([]);

  // Anti-cheat
  const [antiCheatEnabled, setAntiCheatEnabled] = useState(true);

  // Daily rewards / messages
  const [dailyRewards, setDailyRewards] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);

  // Shop items
  const [shopItems, setShopItems] = useState<any[]>([]);

  // Admin abuse
  const [abuseEvents, setAbuseEvents] = useState<any[]>([]);
  const [newAbuseType, setNewAbuseType] = useState(ABUSE_EVENT_TYPES[0]);
  const [abuseDuration, setAbuseDuration] = useState("30");

  // Bans
  const [banReason, setBanReason] = useState("");
  const [banHours, setBanHours] = useState("24");
  const [activeBan, setActiveBan] = useState<any>(null);

  // Roles
  const [currentRole, setCurrentRole] = useState<string>("user");

  // Inventory
  const [inventory, setInventory] = useState<any[]>([]);

  // Currencies display
  const [currencies, setCurrencies] = useState<any>(null);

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
        const { data } = await supabase.from("profiles").select("user_id, username, total_score, bio, avatar_url, status, boss_level, ranked_rank, ranked_tier").limit(100);
        if (data) setAllProfiles(data);
      } else {
        const { data } = await supabase.from("profiles").select("user_id, username, total_score, bio, avatar_url, status, boss_level, ranked_rank, ranked_tier").ilike("username", targetName).single();
        if (data) {
          setProfile(data);
          setNewScore(String(data.total_score));
          setNewUsername(data.username);
          setNewBio(data.bio || "");
          setNewBossLevel(String(data.boss_level));
          loadUserData(data.user_id);
        } else {
          toast.error("Player not found: " + targetName);
        }
      }

      // Load shared data
      const [featureRes, shopRes, abuseRes] = await Promise.all([
        (supabase.from("feature_locks" as any) as any).select("*"),
        supabase.from("shop_items").select("*"),
        supabase.from("admin_abuse_events").select("*").order("created_at", { ascending: false }).limit(50),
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
    const [rewardsRes, messagesRes, banRes, roleRes, inventoryRes, currencyRes] = await Promise.all([
      supabase.from("daily_rewards").select("*").eq("user_id", userId).order("claimed_at", { ascending: false }).limit(20),
      supabase.from("messages").select("*").or(`from_user_id.eq.${userId},to_user_id.eq.${userId}`).order("created_at", { ascending: false }).limit(50),
      supabase.rpc("get_ban_info", { _user_id: userId }),
      supabase.from("user_roles").select("role").eq("user_id", userId).single(),
      supabase.from("player_inventory").select("*").eq("user_id", userId),
      supabase.from("player_currencies").select("*").eq("user_id", userId).single(),
    ]);
    if (rewardsRes.data) setDailyRewards(rewardsRes.data);
    if (messagesRes.data) setMessages(messagesRes.data);
    if (banRes.data && (banRes.data as any[]).length > 0) setActiveBan((banRes.data as any[])[0]);
    else setActiveBan(null);
    if (roleRes.data) setCurrentRole(roleRes.data.role);
    else setCurrentRole("user");
    if (inventoryRes.data) setInventory(inventoryRes.data);
    if (currencyRes.data) setCurrencies(currencyRes.data);
  };

  // ---- Profile Actions ----
  const handleUpdateScore = async () => {
    const score = parseInt(newScore);
    if (isNaN(score)) return;
    if (isGlobal) {
      const { error } = await supabase.from("profiles").update({ total_score: score } as any).neq("user_id", "00000000-0000-0000-0000-000000000000");
      error ? toast.error(error.message) : toast.success(`All scores set to ${score}`);
    } else if (profile) {
      const { error } = await supabase.from("profiles").update({ total_score: score } as any).eq("user_id", profile.user_id);
      error ? toast.error(error.message) : toast.success(`Score → ${score}`);
    }
  };

  const handleUpdateUsername = async () => {
    if (!newUsername.trim() || !profile) return;
    const { error } = await supabase.from("profiles").update({ username: newUsername.trim() } as any).eq("user_id", profile.user_id);
    error ? toast.error(error.message) : toast.success("Username updated");
  };

  const handleUpdateBossLevel = async () => {
    const lvl = parseInt(newBossLevel);
    if (isNaN(lvl) || !profile) return;
    const { error } = await supabase.from("profiles").update({ boss_level: lvl } as any).eq("user_id", profile.user_id);
    error ? toast.error(error.message) : toast.success(`Boss level → ${lvl}`);
  };

  // ---- Currency ----
  const handleGiftCurrency = async () => {
    const coins = parseInt(addCoins) || 0;
    const gems = parseInt(addGems) || 0;
    const gold = parseInt(addGold) || 0;
    if (coins === 0 && gems === 0 && gold === 0) return;

    if (isGlobal) {
      const { data: profiles } = await supabase.from("profiles").select("user_id");
      if (profiles) {
        for (const p of profiles) {
          await supabase.rpc("add_player_currency", { _user_id: p.user_id, _coins: coins, _gems: gems, _gold: gold });
        }
        toast.success(`Gifted to ${profiles.length} players`);
      }
    } else if (profile) {
      const { error } = await supabase.rpc("add_player_currency", { _user_id: profile.user_id, _coins: coins, _gems: gems, _gold: gold });
      error ? toast.error(error.message) : toast.success("Currency added");
    }
  };

  const handleSetCurrency = async (field: "coins" | "gems" | "gold", value: string) => {
    if (!profile) return;
    const num = parseInt(value);
    if (isNaN(num)) return;
    const { error } = await supabase.from("player_currencies").update({ [field]: num } as any).eq("user_id", profile.user_id);
    if (error) toast.error(toUserErrorMessage(error));
    else {
      toast.success(`${field} set to ${num}`);
      setCurrencies((prev: any) => prev ? { ...prev, [field]: num } : prev);
    }
  };

  // ---- Health / Gameplay Overrides ----
  const applyGameplayOverrides = () => {
    const overrides = {
      playerHealth: playerHealthVal,
      enemyHealth: enemyHealthVal,
      playerSpeed,
      enemySpeed,
      maxEnemies,
      spawnInterval,
      godMode,
      infiniteAmmo,
      scoreMultiplier,
      targetUserId: isGlobal ? "global" : profile?.user_id || "",
    };
    sessionStorage.setItem("debug_gameplay_overrides", JSON.stringify(overrides));
    // Also set on window for immediate pickup by game loop
    (window as any).__debugGameplayOverrides = overrides;
    toast.success("Gameplay overrides applied (active now + next game)");
  };

  // ---- Ban / Unban ----
  const handleBanUser = async () => {
    if (!profile) return;
    const hours = parseInt(banHours) || 24;
    const { data: session } = await supabase.auth.getSession();
    const adminId = session?.session?.user?.id;
    if (!adminId) { toast.error("Not authenticated"); return; }

    const { error } = await supabase.from("bans").insert({
      user_id: profile.user_id,
      banned_by: adminId,
      hours,
      reason: banReason || "Banned via Debug Panel",
      expires_at: new Date(Date.now() + hours * 3600000).toISOString(),
    });
    error ? toast.error(error.message) : toast.success(`Banned for ${hours}h`);
    setActiveBan({ expires_at: new Date(Date.now() + hours * 3600000).toISOString(), reason: banReason, hours_remaining: hours });
  };

  const handleUnbanUser = async () => {
    if (!profile) return;
    const { error } = await supabase.from("bans").delete().eq("user_id", profile.user_id);
    error ? toast.error(error.message) : toast.success("Unbanned");
    setActiveBan(null);
  };

  // ---- Roles ----
  const handleSetRole = async (role: string) => {
    if (!profile) return;
    // Delete existing then insert
    await supabase.from("user_roles").delete().eq("user_id", profile.user_id);
    const { error } = await supabase.from("user_roles").insert({ user_id: profile.user_id, role: role as any });
    error ? toast.error(error.message) : toast.success(`Role → ${role}`);
    setCurrentRole(role);
  };

  // ---- Admin Abuse ----
  const handleTriggerAbuse = async () => {
    const { data: session } = await supabase.auth.getSession();
    const adminId = session?.session?.user?.id;
    if (!adminId) { toast.error("Not authenticated"); return; }
    const minutes = parseInt(abuseDuration) || 30;
    const { error } = await supabase.from("admin_abuse_events").insert({
      event_type: newAbuseType,
      created_by: adminId,
      is_active: true,
      expires_at: new Date(Date.now() + minutes * 60000).toISOString(),
      metadata: isGlobal ? { scope: "global" } : { scope: "user", target_user_id: profile?.user_id },
    });
    if (error) toast.error(toUserErrorMessage(error));
    else {
      toast.success(`${newAbuseType} activated for ${minutes}min`);
      // Refresh
      const { data } = await supabase.from("admin_abuse_events").select("*").order("created_at", { ascending: false }).limit(50);
      if (data) setAbuseEvents(data);
    }
  };

  const handleDeactivateAbuse = async (id: string) => {
    const { error } = await supabase.from("admin_abuse_events").update({ is_active: false }).eq("id", id);
    if (error) toast.error(toUserErrorMessage(error));
    else {
      setAbuseEvents(prev => prev.map(e => e.id === id ? { ...e, is_active: false } : e));
      toast.success("Deactivated");
    }
  };

  // ---- Shop ----
  const handleToggleShopItem = async (itemId: string, currentActive: boolean) => {
    const { error } = await supabase.from("shop_items").update({ is_active: !currentActive }).eq("id", itemId);
    if (error) toast.error(toUserErrorMessage(error));
    else {
      setShopItems(prev => prev.map(i => i.id === itemId ? { ...i, is_active: !currentActive } : i));
      toast.success(`Item ${!currentActive ? "enabled" : "disabled"}`);
    }
  };

  // ---- Feature locks ----
  const handleToggleFeatureLock = async (lock: any) => {
    // Toggle between 'user' (open) and 'owner' (locked)
    const newRole = lock.min_role === "user" ? "owner" : "user";
    const { error } = await (supabase.from("feature_locks" as any) as any).update({ min_role: newRole }).eq("id", lock.id);
    if (error) toast.error(toUserErrorMessage(error));
    else {
      setFeatureLocks(prev => prev.map(f => f.id === lock.id ? { ...f, min_role: newRole } : f));
      toast.success(`${lock.feature_key} → ${newRole}`);
    }
  };

  const handleExit = () => {
    sessionStorage.removeItem("debug_target");
    sessionStorage.removeItem("debug_gameplay_overrides");
    (window as any).__debugGameplayOverrides = null;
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
      <div className="max-w-5xl mx-auto space-y-4">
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
                    <span className="flex items-center gap-1"><Users className="w-4 h-4" /> @everyone ({allProfiles.length} players)</span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <User className="w-4 h-4" /> {profile?.username || target}
                      {activeBan && <span className="text-destructive ml-2">(BANNED)</span>}
                      <span className="ml-2 text-xs bg-primary/20 text-primary px-1.5 py-0.5 rounded">{currentRole}</span>
                    </span>
                  )}
                </p>
              </div>
            </div>
            <Button variant="destructive" size="sm" onClick={handleExit}>Exit</Button>
          </div>
        </Card>

        <Tabs defaultValue="profile" className="space-y-4">
          <TabsList className="flex flex-wrap gap-1 h-auto p-1">
            <TabsTrigger value="profile" className="gap-1 text-xs"><User className="w-3 h-3" />Profile</TabsTrigger>
            <TabsTrigger value="currency" className="gap-1 text-xs"><Gift className="w-3 h-3" />Currency</TabsTrigger>
            <TabsTrigger value="gameplay" className="gap-1 text-xs"><Gauge className="w-3 h-3" />Gameplay</TabsTrigger>
            <TabsTrigger value="ban" className="gap-1 text-xs"><Ban className="w-3 h-3" />Ban</TabsTrigger>
            <TabsTrigger value="roles" className="gap-1 text-xs"><Crown className="w-3 h-3" />Roles</TabsTrigger>
            <TabsTrigger value="features" className="gap-1 text-xs"><Lock className="w-3 h-3" />Features</TabsTrigger>
            <TabsTrigger value="anticheat" className="gap-1 text-xs"><Shield className="w-3 h-3" />Anti-Cheat</TabsTrigger>
            <TabsTrigger value="inventory" className="gap-1 text-xs"><Package className="w-3 h-3" />Inventory</TabsTrigger>
            <TabsTrigger value="abuse" className="gap-1 text-xs"><Zap className="w-3 h-3" />Abuse</TabsTrigger>
            <TabsTrigger value="shop" className="gap-1 text-xs"><ShoppingBag className="w-3 h-3" />Shop</TabsTrigger>
            <TabsTrigger value="messages" className="gap-1 text-xs"><MessageSquare className="w-3 h-3" />Messages</TabsTrigger>
            <TabsTrigger value="rewards" className="gap-1 text-xs"><Trophy className="w-3 h-3" />Rewards</TabsTrigger>
          </TabsList>

          {/* ============ PROFILE ============ */}
          <TabsContent value="profile">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Profile</h2>
              {isGlobal ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">Set score for ALL {allProfiles.length} players</p>
                  <div className="flex gap-2">
                    <Input value={newScore} onChange={e => setNewScore(e.target.value)} placeholder="Score" type="number" className="bg-input border-border" />
                    <Button onClick={handleUpdateScore}>Set All Scores</Button>
                  </div>
                </div>
              ) : profile ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 p-3 bg-secondary/30 rounded-lg text-sm">
                    <div><span className="text-muted-foreground">User ID:</span> <span className="font-mono text-xs text-foreground">{profile.user_id.slice(0, 8)}...</span></div>
                    <div><span className="text-muted-foreground">Score:</span> <span className="text-foreground">{profile.total_score}</span></div>
                    <div><span className="text-muted-foreground">Boss Lvl:</span> <span className="text-foreground">{profile.boss_level}</span></div>
                    <div><span className="text-muted-foreground">Ranked:</span> <span className="text-foreground">{profile.ranked_rank || "None"} T{profile.ranked_tier || 0}</span></div>
                    <div><span className="text-muted-foreground">Status:</span> <span className="text-foreground">{profile.status || "unknown"}</span></div>
                    <div><span className="text-muted-foreground">Role:</span> <span className="text-primary font-bold">{currentRole}</span></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Username</label>
                      <div className="flex gap-1">
                        <Input value={newUsername} onChange={e => setNewUsername(e.target.value)} className="bg-input border-border h-8 text-sm" />
                        <Button size="sm" className="h-8" onClick={handleUpdateUsername}>Set</Button>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Score</label>
                      <div className="flex gap-1">
                        <Input value={newScore} onChange={e => setNewScore(e.target.value)} type="number" className="bg-input border-border h-8 text-sm" />
                        <Button size="sm" className="h-8" onClick={handleUpdateScore}>Set</Button>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Boss Level</label>
                      <div className="flex gap-1">
                        <Input value={newBossLevel} onChange={e => setNewBossLevel(e.target.value)} type="number" className="bg-input border-border h-8 text-sm" />
                        <Button size="sm" className="h-8" onClick={handleUpdateBossLevel}>Set</Button>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Password</label>
                      <Button size="sm" className="h-8 w-full" variant="outline" onClick={() => window.open("/adminpasswordreset", "_blank")}>
                        Reset Password
                      </Button>
                    </div>
                  </div>
                </div>
              ) : <p className="text-muted-foreground">Player not found</p>}
            </Card>
          </TabsContent>

          {/* ============ CURRENCY ============ */}
          <TabsContent value="currency">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Currency</h2>
              {!isGlobal && currencies && (
                <div className="grid grid-cols-3 gap-2 p-3 bg-secondary/30 rounded-lg text-sm">
                  <div className="text-center">
                    <p className="text-muted-foreground text-xs">Coins</p>
                    <p className="text-foreground font-bold">{currencies.coins}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-muted-foreground text-xs">Gems</p>
                    <p className="text-foreground font-bold">{currencies.gems}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-muted-foreground text-xs">Gold</p>
                    <p className="text-foreground font-bold">{currencies.gold}</p>
                  </div>
                </div>
              )}
              <p className="text-xs text-muted-foreground font-bold">Add Currency</p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs text-muted-foreground">+ Coins</label>
                  <Input value={addCoins} onChange={e => setAddCoins(e.target.value)} type="number" placeholder="0" className="bg-input border-border h-8 text-sm" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">+ Gems</label>
                  <Input value={addGems} onChange={e => setAddGems(e.target.value)} type="number" placeholder="0" className="bg-input border-border h-8 text-sm" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">+ Gold</label>
                  <Input value={addGold} onChange={e => setAddGold(e.target.value)} type="number" placeholder="0" className="bg-input border-border h-8 text-sm" />
                </div>
              </div>
              <Button onClick={handleGiftCurrency} className="w-full">Add Currency</Button>

              {!isGlobal && profile && (
                <>
                  <p className="text-xs text-muted-foreground font-bold mt-4">Set Exact Currency</p>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <Input defaultValue={currencies?.coins || 0} type="number" className="bg-input border-border h-8 text-sm" id="set-coins" />
                      <Button size="sm" className="w-full h-7 text-xs" onClick={() => handleSetCurrency("coins", (document.getElementById("set-coins") as HTMLInputElement).value)}>Set Coins</Button>
                    </div>
                    <div className="space-y-1">
                      <Input defaultValue={currencies?.gems || 0} type="number" className="bg-input border-border h-8 text-sm" id="set-gems" />
                      <Button size="sm" className="w-full h-7 text-xs" onClick={() => handleSetCurrency("gems", (document.getElementById("set-gems") as HTMLInputElement).value)}>Set Gems</Button>
                    </div>
                    <div className="space-y-1">
                      <Input defaultValue={currencies?.gold || 0} type="number" className="bg-input border-border h-8 text-sm" id="set-gold" />
                      <Button size="sm" className="w-full h-7 text-xs" onClick={() => handleSetCurrency("gold", (document.getElementById("set-gold") as HTMLInputElement).value)}>Set Gold</Button>
                    </div>
                  </div>
                </>
              )}
            </Card>
          </TabsContent>

          {/* ============ GAMEPLAY ============ */}
          <TabsContent value="gameplay">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground flex items-center gap-2"><Crosshair className="w-4 h-4" /> In-Game Overrides</h2>
              <p className="text-xs text-muted-foreground">These change actual gameplay values. Applied immediately via game bridge.</p>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground">Player HP: {playerHealthVal}</label>
                  <Slider min={1} max={10000} step={10} value={[playerHealthVal]} onValueChange={v => setPlayerHealthVal(v[0])} />
                </div>
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground">Enemy HP: {enemyHealthVal}</label>
                  <Slider min={1} max={10000} step={10} value={[enemyHealthVal]} onValueChange={v => setEnemyHealthVal(v[0])} />
                </div>
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground">Player Speed: {playerSpeed.toFixed(1)}x</label>
                  <Slider min={0.1} max={5} step={0.1} value={[playerSpeed]} onValueChange={v => setPlayerSpeed(v[0])} />
                </div>
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground">Enemy Speed: {enemySpeed.toFixed(1)}x</label>
                  <Slider min={0.1} max={5} step={0.1} value={[enemySpeed]} onValueChange={v => setEnemySpeed(v[0])} />
                </div>
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground">Max Enemies: {maxEnemies}</label>
                  <Slider min={1} max={100} step={1} value={[maxEnemies]} onValueChange={v => setMaxEnemies(v[0])} />
                </div>
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground">Spawn Interval: {spawnInterval.toFixed(1)}s</label>
                  <Slider min={0.1} max={10} step={0.1} value={[spawnInterval]} onValueChange={v => setSpawnInterval(v[0])} />
                </div>
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground">Score Mult: {scoreMultiplier.toFixed(1)}x</label>
                  <Slider min={0.1} max={100} step={0.1} value={[scoreMultiplier]} onValueChange={v => setScoreMultiplier(v[0])} />
                </div>
              </div>

              <div className="flex flex-wrap gap-4">
                <div className="flex items-center gap-2">
                  <Switch checked={godMode} onCheckedChange={setGodMode} />
                  <span className="text-sm text-foreground">God Mode</span>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={infiniteAmmo} onCheckedChange={setInfiniteAmmo} />
                  <span className="text-sm text-foreground">Infinite Ammo</span>
                </div>
              </div>

              <div className="flex gap-2">
                <Button onClick={applyGameplayOverrides} className="flex-1">Apply Overrides</Button>
                <Button variant="destructive" onClick={() => {
                  setPlayerHealthVal(100); setEnemyHealthVal(100); setPlayerSpeed(1); setEnemySpeed(1);
                  setMaxEnemies(10); setSpawnInterval(2); setGodMode(false); setInfiniteAmmo(false); setScoreMultiplier(1);
                  sessionStorage.removeItem("debug_gameplay_overrides");
                  (window as any).__debugGameplayOverrides = null;
                  toast.success("Reset to defaults");
                }}>Reset</Button>
              </div>
            </Card>
          </TabsContent>

          {/* ============ BAN ============ */}
          <TabsContent value="ban">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground flex items-center gap-2"><Ban className="w-4 h-4" /> Ban Management</h2>
              {isGlobal ? (
                <p className="text-sm text-muted-foreground">Select a specific player to manage bans</p>
              ) : profile ? (
                <>
                  {activeBan ? (
                    <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-lg space-y-2">
                      <p className="text-sm text-destructive font-bold">⚠️ Currently Banned</p>
                      <p className="text-xs text-muted-foreground">Reason: {activeBan.reason || "No reason"}</p>
                      <p className="text-xs text-muted-foreground">Expires: {new Date(activeBan.expires_at).toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground">Hours remaining: {Math.max(0, Math.round(activeBan.hours_remaining))}</p>
                      <Button variant="outline" size="sm" onClick={handleUnbanUser}>Unban Player</Button>
                    </div>
                  ) : (
                    <p className="text-sm text-primary">✓ Not currently banned</p>
                  )}
                  <div className="space-y-2">
                    <label className="text-xs text-muted-foreground">Ban Duration (hours)</label>
                    <Input value={banHours} onChange={e => setBanHours(e.target.value)} type="number" className="bg-input border-border h-8 text-sm" />
                    <label className="text-xs text-muted-foreground">Reason</label>
                    <Input value={banReason} onChange={e => setBanReason(e.target.value)} placeholder="Reason..." className="bg-input border-border h-8 text-sm" />
                    <div className="flex gap-2">
                      <Button variant="destructive" onClick={handleBanUser}>Ban Player</Button>
                      <Button variant="destructive" onClick={() => { setBanHours("87600"); handleBanUser(); }}>Permaban (10yr)</Button>
                    </div>
                  </div>
                </>
              ) : null}
            </Card>
          </TabsContent>

          {/* ============ ROLES ============ */}
          <TabsContent value="roles">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground flex items-center gap-2"><Crown className="w-4 h-4" /> Role Management</h2>
              {isGlobal ? (
                <p className="text-sm text-muted-foreground">Select a specific player to change roles</p>
              ) : profile ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">Current role: <span className="font-bold text-primary">{currentRole}</span></p>
                  <div className="grid grid-cols-5 gap-2">
                    {ROLE_OPTIONS.map(role => (
                      <Button
                        key={role}
                        variant={currentRole === role ? "default" : "outline"}
                        size="sm"
                        className="text-xs"
                        onClick={() => handleSetRole(role)}
                      >
                        {role}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : null}
            </Card>
          </TabsContent>

          {/* ============ FEATURES ============ */}
          <TabsContent value="features">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Feature Locks</h2>
              <p className="text-xs text-muted-foreground">Toggle features between open (user) and locked (owner-only)</p>
              {featureLocks.length === 0 ? (
                <p className="text-sm text-muted-foreground">No feature locks configured</p>
              ) : (
                <ScrollArea className="max-h-60">
                  <div className="space-y-2">
                    {featureLocks.map((lock: any) => (
                      <div key={lock.id} className="flex items-center justify-between p-2 bg-secondary/30 rounded">
                        <div>
                          <p className="text-sm font-medium text-foreground">{lock.label || lock.feature_key}</p>
                          <p className="text-xs text-muted-foreground">Min role: {lock.min_role}</p>
                        </div>
                        <Switch
                          checked={lock.min_role === "user"}
                          onCheckedChange={() => handleToggleFeatureLock(lock)}
                        />
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </Card>
          </TabsContent>

          {/* ============ ANTI-CHEAT ============ */}
          <TabsContent value="anticheat">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Anti-Cheat</h2>
              {isGlobal ? (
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
              ) : profile ? (
                <div className="flex items-center justify-between p-3 bg-secondary/30 rounded">
                  <span className="text-sm text-foreground">Anti-Cheat for {profile.username}</span>
                  <Switch
                    checked={antiCheatEnabled}
                    onCheckedChange={() => {
                      const newVal = !antiCheatEnabled;
                      setAntiCheatEnabled(newVal);
                      sessionStorage.setItem(`debug_anticheat_${profile.user_id}`, newVal ? "on" : "off");
                      toast.success(`Anti-cheat ${newVal ? "enabled" : "disabled"}`);
                    }}
                  />
                </div>
              ) : null}
            </Card>
          </TabsContent>

          {/* ============ INVENTORY ============ */}
          <TabsContent value="inventory">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground flex items-center gap-2"><Package className="w-4 h-4" /> Inventory</h2>
              {isGlobal ? (
                <p className="text-sm text-muted-foreground">Select a specific player to view inventory</p>
              ) : inventory.length === 0 ? (
                <p className="text-sm text-muted-foreground">No items in inventory</p>
              ) : (
                <ScrollArea className="max-h-60">
                  <div className="space-y-2">
                    {inventory.map((item: any) => (
                      <div key={item.id} className="flex items-center justify-between p-2 bg-secondary/30 rounded">
                        <div>
                          <p className="text-sm font-medium text-foreground">{item.item_id}</p>
                          <p className="text-xs text-muted-foreground">{item.item_type} · qty: {item.quantity} · {item.is_equipped ? "Equipped" : "Stored"}</p>
                        </div>
                        <div className="flex gap-1">
                          <Button size="sm" variant="outline" className="h-6 text-xs px-2" onClick={async () => {
                            await supabase.from("player_inventory").update({ is_equipped: !item.is_equipped }).eq("id", item.id);
                            setInventory(prev => prev.map(i => i.id === item.id ? { ...i, is_equipped: !item.is_equipped } : i));
                            toast.success(item.is_equipped ? "Unequipped" : "Equipped");
                          }}>
                            {item.is_equipped ? "Unequip" : "Equip"}
                          </Button>
                          <Button size="sm" variant="destructive" className="h-6 text-xs px-2" onClick={async () => {
                            await supabase.from("player_inventory").delete().eq("id", item.id);
                            setInventory(prev => prev.filter(i => i.id !== item.id));
                            toast.success("Removed");
                          }}>
                            Del
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </Card>
          </TabsContent>

          {/* ============ ABUSE ============ */}
          <TabsContent value="abuse">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground flex items-center gap-2"><Zap className="w-4 h-4" /> Admin Abuse Events</h2>
              <div className="space-y-2">
                <label className="text-xs text-muted-foreground">Event Type</label>
                <select
                  className="w-full bg-input border border-border rounded-md h-8 text-sm px-2 text-foreground"
                  value={newAbuseType}
                  onChange={e => setNewAbuseType(e.target.value)}
                >
                  {ABUSE_EVENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <label className="text-xs text-muted-foreground">Duration (minutes)</label>
                <Input value={abuseDuration} onChange={e => setAbuseDuration(e.target.value)} type="number" className="bg-input border-border h-8 text-sm" />
                <Button onClick={handleTriggerAbuse} className="w-full">
                  <Zap className="w-3 h-3 mr-1" /> Activate {isGlobal ? "(Global)" : `(${profile?.username})`}
                </Button>
              </div>

              {abuseEvents.length > 0 && (
                <ScrollArea className="max-h-48">
                  <div className="space-y-2">
                    {abuseEvents.map((event: any) => (
                      <div key={event.id} className="flex items-center justify-between p-2 bg-secondary/30 rounded">
                        <div>
                          <p className="text-sm font-medium text-foreground">{event.event_type}</p>
                          <p className="text-xs text-muted-foreground">
                            {event.is_active ? "🟢 Active" : "⚫ Inactive"} · Expires: {new Date(event.expires_at).toLocaleString()}
                          </p>
                        </div>
                        {event.is_active && (
                          <Button size="sm" variant="destructive" className="h-6 text-xs" onClick={() => handleDeactivateAbuse(event.id)}>Stop</Button>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </Card>
          </TabsContent>

          {/* ============ SHOP ============ */}
          <TabsContent value="shop">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Shop Items</h2>
              {shopItems.length === 0 ? (
                <p className="text-sm text-muted-foreground">No shop items</p>
              ) : (
                <ScrollArea className="max-h-60">
                  <div className="space-y-2">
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
                </ScrollArea>
              )}
            </Card>
          </TabsContent>

          {/* ============ MESSAGES ============ */}
          <TabsContent value="messages">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Messages</h2>
              {isGlobal ? (
                <p className="text-sm text-muted-foreground">Select a specific player to view messages</p>
              ) : messages.length === 0 ? (
                <p className="text-sm text-muted-foreground">No messages</p>
              ) : (
                <ScrollArea className="max-h-80">
                  <div className="space-y-2">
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
                </ScrollArea>
              )}
            </Card>
          </TabsContent>

          {/* ============ REWARDS ============ */}
          <TabsContent value="rewards">
            <Card className="p-4 bg-card border-border space-y-4">
              <h2 className="font-bold text-foreground">Daily Rewards</h2>
              {isGlobal ? (
                <p className="text-sm text-muted-foreground">Select a specific player to view rewards</p>
              ) : dailyRewards.length === 0 ? (
                <p className="text-sm text-muted-foreground">No rewards claimed</p>
              ) : (
                <ScrollArea className="max-h-60">
                  <div className="space-y-2">
                    {dailyRewards.map((r: any) => (
                      <div key={r.id} className="flex justify-between items-center p-2 bg-secondary/30 rounded text-sm">
                        <span className="text-foreground">{r.reward_type}: {r.reward_value}</span>
                        <span className="text-xs text-muted-foreground">{new Date(r.claimed_at).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default DebugPanel;
