import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { GameMode } from "@/pages/Index";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { X, Megaphone, Image, Check, X as XIcon, Loader2, Crown, Sparkles, Users, 
         Ban, Paintbrush, Coins, Gift, MessageCircle, Zap, Shield, GraduationCap, 
         Swords, Calculator, Trophy, Radio, Cake, Settings, Crosshair, Bot, Play, Square, Gamepad2, Truck, Lock, Eye, Code, Gavel } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { SkinEditor } from "./SkinEditor";
import { ClassCodePanel } from "./ClassCodePanel";
import { WeaponEditorPanel } from "./WeaponEditorPanel";
import { PreMadeUpdatesPanel } from "./PreMadeUpdatesPanel";
import { MathProblemsPanel } from "./MathProblemsPanel";
import { AbuseSchedulePanel } from "./AbuseSchedulePanel";
import { AntiCheatEditor } from "./AntiCheatEditor";
import { SusPanel } from "./SusPanel";
import { AdminLiveView } from "./AdminLiveView";
import { MacrosPanel } from "./MacrosPanel";
import { LiveEventsPanel } from "./LiveEventsPanel";
import { ImpersonationPanel } from "./ImpersonationPanel";
import { StaffTalk } from "./StaffTalk";
import { FakeRankAssignments } from "./FakeRankAssignments";
import { ServicePanel } from "./ServicePanel";
import { AuthOutageControls } from "./AuthOutageControls";
import { OWNER_ABUSE_EVENT_TYPES } from "@/lib/liveEvents";
import { Shooter1StaffPanel } from "@/features/shooter1/Shooter1StaffPanel";
import { DEFAULT_SHOOTER_SETTINGS, type ShooterSettings } from "@/features/shooter1/Shooter1Controls";
import { TruckCourtPanel } from "@/components/game/TruckCourt";

interface OwnerPanelProps {
  shooterSettings?: ShooterSettings;
  onShooterSettingsChange?: (settings: ShooterSettings) => void;
  open: boolean;
  onClose: () => void;
  onSetGameMode?: (mode: GameMode) => void;
  onJoinPlayer?: (mode: GameMode, roomCode: string) => void;
  onBackToMenu?: () => void;
  onOpenGlobalChat?: () => void;
  onOpenSocial?: () => void;
  onOpenMessages?: () => void;
  onOpenInventory?: () => void;
  onOpenProfile?: () => void;
  onOpenSkinsShop?: () => void;
  onOpenItemShop?: () => void;
  onOpenFoodPass?: () => void;
  onOpenLeaderboard?: () => void;
  onReopenOwnerPanel?: () => void;
  currentGameMode?: GameMode;
}

interface Ad {
  id: string;
  title: string;
  description: string;
  image_url: string | null;
  target_url: string;
  is_active: boolean;
  created_at: string;
}

interface AdSignup {
  id: string;
  user_id: string;
  username: string;
  ad_id: string | null;
  status: string;
  created_at: string;
}

interface IPBan {
  id: string;
  ip_address: string;
  reason: string | null;
  banned_at: string;
}

interface IPAccessLog {
  id: string;
  ip_address: string;
  first_seen: string;
  last_seen: string;
  request_count: number;
  last_user_agent: string | null;
}

interface ChatBannedUser {
  id: string;
  user_id: string;
  warning_count: number;
  is_chat_banned: boolean;
  username?: string;
}

interface UserProfile {
  user_id: string;
  username: string;
  total_score: number;
  ranked_rank: string | null;
  ranked_tier: number | null;
}

interface Broadcast {
  id: string;
  title: string;
  message: string;
  is_active: boolean;
  expires_at: string | null;
  show_on_first_login: boolean;
  created_at: string;
}

interface GameSettings {
  school_disabled: boolean;
  normal_disabled: boolean;
  ranked_disabled: boolean;
  school_disabled_message: string | null;
  normal_disabled_message: string | null;
  lobby_background: string;
  beta_preview_url: string | null;
  event_theme: string | null;
}

export const OwnerPanel = ({ shooterSettings = DEFAULT_SHOOTER_SETTINGS, onShooterSettingsChange, open, onClose, onSetGameMode, onJoinPlayer, onBackToMenu, onOpenGlobalChat, onOpenSocial, onOpenMessages, onOpenInventory, onOpenProfile, onOpenSkinsShop, onOpenItemShop, onOpenFoodPass, onOpenLeaderboard, onReopenOwnerPanel, currentGameMode }: OwnerPanelProps) => {
  const [activePlayers, setActivePlayers] = useState<any[]>([]);
  const [pendingGamemodes, setPendingGamemodes] = useState<any[]>([]);

  const [ads, setAds] = useState<Ad[]>([]);
  const [adSignups, setAdSignups] = useState<AdSignup[]>([]);
  const [ipBans, setIPBans] = useState<IPBan[]>([]);
  const [ipAccessLogs, setIPAccessLogs] = useState<IPAccessLog[]>([]);
  const [chatBannedUsers, setChatBannedUsers] = useState<ChatBannedUser[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [gameSettings, setGameSettings] = useState<GameSettings>({
    school_disabled: false,
    normal_disabled: false,
    ranked_disabled: false,
    school_disabled_message: null,
    normal_disabled_message: null,
    lobby_background: "default",
    beta_preview_url: null,
    event_theme: null
  });
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [userId, setUserId] = useState<string>("");

  // Create ad form
  const [adTitle, setAdTitle] = useState("");
  const [adDescription, setAdDescription] = useState("");
  const [adTargetUrl, setAdTargetUrl] = useState("");
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);

  // IP ban form
  const [banIP, setBanIP] = useState("");
  const [banReason, setBanReason] = useState("");

  // Currency gift form
  const [giftUsername, setGiftUsername] = useState("");
  const [giftCoins, setGiftCoins] = useState("");
  const [giftGems, setGiftGems] = useState("");
  const [giftGold, setGiftGold] = useState("");

  // Admin abuse
  const [abuseDuration, setAbuseDuration] = useState("5");

  // Score/Rank management
  const [selectedUser, setSelectedUser] = useState("");
  const [newScore, setNewScore] = useState("");
  const [newRank, setNewRank] = useState("");
  const [newTier, setNewTier] = useState("");

  // Broadcast form
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [broadcastDuration, setBroadcastDuration] = useState("60");
  const [broadcastFirstLogin, setBroadcastFirstLogin] = useState(false);

  // Mode disabled messages
  const [schoolDisabledMsg, setSchoolDisabledMsg] = useState("");
  const [normalDisabledMsg, setNormalDisabledMsg] = useState("");

  // AI Auto-Play
  const [aiGoal, setAiGoal] = useState("");
  const [aiPlaying, setAiPlaying] = useState(false);
  const [aiLog, setAiLog] = useState<string[]>([]);
  const [aiTimeLeft, setAiTimeLeft] = useState(0);
  const [aiCurrentAction, setAiCurrentAction] = useState("");
  const aiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Feature locks
  const [featureLocks, setFeatureLocks] = useState<any[]>([]);
  const [newLockKey, setNewLockKey] = useState("");
  const [newLockLabel, setNewLockLabel] = useState("");
  const [newLockRole, setNewLockRole] = useState("user");
  const [activeTab, setActiveTab] = useState("ads");

  useEffect(() => {
    if (open) {
      loadAll();
    }
  }, [open]);

  // Auto-refresh live players every 5 seconds when panel is open and on live-players tab
  useEffect(() => {
    if (!open) return;
    const interval = setInterval(() => {
      loadActivePlayers();
    }, 5000);
    return () => clearInterval(interval);
  }, [open]);

  const loadAll = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) setUserId(user.id);
    
    await Promise.all([
      loadAds(),
      loadAdSignups(),
      loadIPBans(),
      loadIPAccessLogs(),
      loadChatBannedUsers(),
      loadUsers(),
      loadBroadcasts(),
      loadGameSettings(),
      loadPendingGamemodes(),
      loadFeatureLocks(),
      loadActivePlayers()
    ]);
  };

  const loadActivePlayers = async () => {
    const recentCutoff = new Date(Date.now() - 15000).toISOString();
    const { data, error } = await supabase
      .from("active_players")
      .select("id, user_id, username, mode, room_code, last_seen, created_at")
      .gt("last_seen", recentCutoff)
      .order("last_seen", { ascending: false });

    if (error || !data) {
      setActivePlayers([]);
      return;
    }

    const normalizedPlayers = data.map((player: any) => ({
      id: player.user_id || player.id,
      user_id: player.user_id,
      username: player.username,
      mode: player.mode || "lobby",
      room_code: player.room_code || null,
      ip_address: player.ip_address || null,
      last_seen: player.last_seen,
      status: "active",
    }));

    setActivePlayers(normalizedPlayers);
  };

  const loadFeatureLocks = async () => {
    const { data } = await (supabase.from("feature_locks" as any) as any).select("*").order("label");
    if (data) setFeatureLocks(data);
  };

  const updateFeatureLock = async (featureKey: string, minRole: string) => {
    const { error } = await (supabase.from("feature_locks" as any) as any)
      .update({ min_role: minRole, updated_at: new Date().toISOString() })
      .eq("feature_key", featureKey);
    if (error) { toast.error("Failed to update lock"); return; }
    toast.success(`Updated ${featureKey} → min role: ${minRole}`);
    loadFeatureLocks();
  };

  const addFeatureLock = async () => {
    if (!newLockKey.trim() || !newLockLabel.trim()) { toast.error("Key and label required"); return; }
    const { error } = await (supabase.from("feature_locks" as any) as any).insert({
      feature_key: newLockKey.trim().toLowerCase().replace(/\s+/g, "_"),
      label: newLockLabel.trim(),
      min_role: newLockRole,
    });
    if (error) { toast.error("Failed to add lock (key may already exist)"); return; }
    toast.success("Feature lock added!");
    setNewLockKey(""); setNewLockLabel(""); setNewLockRole("user");
    loadFeatureLocks();
  };

  const deleteFeatureLock = async (featureKey: string) => {
    await (supabase.from("feature_locks" as any) as any).delete().eq("feature_key", featureKey);
    toast.success("Lock removed");
    loadFeatureLocks();
  };

  const loadPendingGamemodes = async () => {
    const { data } = await supabase
      .from("custom_gamemodes")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setPendingGamemodes(data);
  };

  const reviewGamemode = async (id: string, approve: boolean) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("custom_gamemodes").update({
      status: approve ? "approved" : "rejected",
      is_public: approve,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    }).eq("id", id);
    if (error) { toast.error("Failed to review gamemode"); return; }
    toast.success(approve ? "Gamemode approved!" : "Gamemode rejected");
    loadPendingGamemodes();
  };

  const deleteGamemode = async (id: string) => {
    const { error } = await supabase.from("custom_gamemodes").delete().eq("id", id);
    if (error) { toast.error("Failed to delete"); return; }
    toast.success("Gamemode deleted");
    loadPendingGamemodes();
  };

  const loadAds = async () => {
    const { data } = await supabase
      .from("ads")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (data) setAds(data);
  };

  const loadAdSignups = async () => {
    const { data } = await supabase
      .from("ad_signups")
      .select("*")
      .eq("status", "pending")
      .order("created_at", { ascending: false });
    
    if (data) setAdSignups(data);
  };

  const loadIPBans = async () => {
    const { data } = await supabase
      .from("ip_bans")
      .select("*")
      .order("banned_at", { ascending: false });
    
    if (data) setIPBans(data);
  };

  const loadIPAccessLogs = async () => {
    const { data } = await (supabase.from("ip_access_logs" as any) as any)
      .select("*")
      .order("last_seen", { ascending: false })
      .limit(200);

    if (data) setIPAccessLogs(data as IPAccessLog[]);
  };

  const loadChatBannedUsers = async () => {
    const { data: warnings } = await supabase
      .from("chat_warnings")
      .select("*")
      .eq("is_chat_banned", true);
    
    if (warnings && warnings.length > 0) {
      const userIds = warnings.map(w => w.user_id);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, username")
        .in("user_id", userIds);
      
      const profileMap = new Map(profiles?.map(p => [p.user_id, p.username]) || []);
      
      const enrichedWarnings = warnings.map(w => ({
        ...w,
        username: profileMap.get(w.user_id) || "Unknown User"
      }));
      
      setChatBannedUsers(enrichedWarnings);
    } else {
      setChatBannedUsers([]);
    }
  };

  const loadUsers = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("user_id, username, total_score, ranked_rank, ranked_tier")
      .order("username");
    
    if (data) setUsers(data);
  };

  const loadBroadcasts = async () => {
    const { data } = await supabase
      .from("broadcasts")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (data) setBroadcasts(data as Broadcast[]);
  };

  const loadGameSettings = async () => {
    const { data } = await supabase
      .from("game_settings")
      .select("*")
      .limit(1)
      .single();
    
    if (data) {
      setGameSettings({
        school_disabled: (data as any).school_disabled || false,
        normal_disabled: (data as any).normal_disabled || false,
        ranked_disabled: (data as any).ranked_disabled || false,
        school_disabled_message: (data as any).school_disabled_message || null,
        normal_disabled_message: (data as any).normal_disabled_message || null,
        lobby_background: (data as any).lobby_background || "default",
        beta_preview_url: (data as any).beta_preview_url || null,
        event_theme: (data as any).event_theme || null
      });
      setSchoolDisabledMsg((data as any).school_disabled_message || "");
      setNormalDisabledMsg((data as any).normal_disabled_message || "");
    }
  };

  const generateAdImage = async () => {
    if (!adTitle || !adDescription) {
      toast.error("Please enter title and description first");
      return;
    }

    setGenerating(true);
    try {
      const prompt = `Create a professional advertisement banner image for: "${adTitle}". Description: ${adDescription}. Style: modern, clean, eye-catching, suitable for a gaming website ad banner. 16:9 aspect ratio, vibrant colors.`;

      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-3-pro-image-preview",
          messages: [
            {
              role: "user",
              content: prompt
            }
          ],
          modalities: ["image", "text"]
        })
      });

      const data = await response.json();
      const imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

      if (imageUrl) {
        setGeneratedImageUrl(imageUrl);
        toast.success("Ad image generated!");
      } else {
        toast.error("Failed to generate image");
      }
    } catch (error) {
      console.error("Error generating ad image:", error);
      toast.error("Failed to generate image");
    } finally {
      setGenerating(false);
    }
  };

  const createAd = async () => {
    if (!adTitle || !adDescription || !adTargetUrl) {
      toast.error("Please fill in all fields");
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from("ads").insert({
        title: adTitle,
        description: adDescription,
        image_url: generatedImageUrl,
        target_url: adTargetUrl,
        created_by: user.id,
      });

      if (error) throw error;

      toast.success("Ad created successfully!");
      setAdTitle("");
      setAdDescription("");
      setAdTargetUrl("");
      setGeneratedImageUrl(null);
      loadAds();
    } catch (error) {
      console.error("Error creating ad:", error);
      toast.error("Failed to create ad");
    } finally {
      setLoading(false);
    }
  };

  const toggleAdStatus = async (ad: Ad) => {
    const { error } = await supabase
      .from("ads")
      .update({ is_active: !ad.is_active })
      .eq("id", ad.id);

    if (error) {
      toast.error("Failed to update ad");
    } else {
      toast.success(ad.is_active ? "Ad disabled" : "Ad enabled");
      loadAds();
    }
  };

  const deleteAd = async (ad: Ad) => {
    const { error } = await supabase
      .from("ads")
      .delete()
      .eq("id", ad.id);

    if (error) {
      toast.error("Failed to delete ad");
    } else {
      toast.success("Ad deleted");
      loadAds();
    }
  };

  const handleSignupReview = async (signup: AdSignup, approve: boolean) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error: updateError } = await supabase
      .from("ad_signups")
      .update({
        status: approve ? "approved" : "declined",
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", signup.id);

    if (updateError) {
      toast.error("Failed to process signup");
      return;
    }

    if (approve) {
      await supabase.from("ad_exemptions").insert({
        user_id: signup.user_id,
        granted_by: user.id,
      });
      toast.success(`${signup.username} approved - ads disabled for them`);
    } else {
      toast.success(`${signup.username} declined - ads remain active`);
    }

    loadAdSignups();
  };

  const addIPBan = async () => {
    if (!banIP.trim()) {
      toast.error("Please enter an IP address");
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from("ip_bans").insert({
      ip_address: banIP.trim(),
      banned_by: user.id,
      reason: banReason || null,
    });

    if (error) {
      toast.error("Failed to add IP ban");
    } else {
      toast.success("IP address banned");
      setBanIP("");
      setBanReason("");
      loadIPBans();
      loadIPAccessLogs();
    }
  };

  const removeIPBan = async (id: string) => {
    const { error } = await supabase.from("ip_bans").delete().eq("id", id);

    if (error) {
      toast.error("Failed to remove IP ban");
    } else {
      toast.success("IP ban removed");
      loadIPBans();
    }
  };

  const unbanFromChat = async (chatUserId: string) => {
    const { error } = await supabase
      .from("chat_warnings")
      .update({ is_chat_banned: false, warning_count: 0 })
      .eq("user_id", chatUserId);

    if (error) {
      toast.error("Failed to unban user");
    } else {
      toast.success("User unbanned from chat");
      loadChatBannedUsers();
    }
  };

  const giftCurrency = async () => {
    if (!giftUsername.trim()) {
      toast.error("Please enter a username");
      return;
    }

    const coins = parseInt(giftCoins) || 0;
    const gems = parseInt(giftGems) || 0;
    const gold = parseInt(giftGold) || 0;

    if (coins === 0 && gems === 0 && gold === 0) {
      toast.error("Please enter at least one currency amount");
      return;
    }

    setLoading(true);
    try {
      const { data: success, error } = await supabase.rpc("gift_currency", {
        _target_username: giftUsername.trim(),
        _coins: coins,
        _gems: gems,
        _gold: gold,
      });

      if (error) {
        console.error("Gift currency error:", error);
        toast.error("Failed to gift currency");
        return;
      }

      if (!success) {
        toast.error("User not found or permission denied");
        return;
      }

      toast.success(`Gifted ${coins} coins, ${gems} gems, ${gold} gold to ${giftUsername}`);
      setGiftUsername("");
      setGiftCoins("");
      setGiftGems("");
      setGiftGold("");
    } catch (error) {
      console.error("Gift currency error:", error);
      toast.error("Failed to gift currency");
    } finally {
      setLoading(false);
    }
  };

  const updateUserScore = async () => {
    if (!selectedUser) {
      toast.error("Please select a user");
      return;
    }

    const score = parseInt(newScore);
    if (isNaN(score)) {
      toast.error("Please enter a valid score");
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ total_score: score })
      .eq("user_id", selectedUser);

    if (error) {
      toast.error("Failed to update score");
    } else {
      toast.success("Score updated!");
      setNewScore("");
      loadUsers();
    }
  };

  const updateUserRank = async () => {
    if (!selectedUser) {
      toast.error("Please select a user");
      return;
    }

    const updateData: any = {};
    if (newRank) updateData.ranked_rank = newRank;
    if (newTier) updateData.ranked_tier = parseInt(newTier);

    if (Object.keys(updateData).length === 0) {
      toast.error("Please enter a rank or tier");
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update(updateData)
      .eq("user_id", selectedUser);

    if (error) {
      toast.error("Failed to update rank");
    } else {
      toast.success("Rank updated!");
      setNewRank("");
      setNewTier("");
      loadUsers();
    }
  };

  const createBroadcast = async () => {
    if (!broadcastMessage.trim()) {
      toast.error("Please enter a message");
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + parseInt(broadcastDuration));

    const { error } = await supabase.from("broadcasts").insert({
      title: broadcastTitle || "Announcement",
      message: broadcastMessage,
      created_by: user.id,
      expires_at: expiresAt.toISOString(),
      show_on_first_login: broadcastFirstLogin,
      is_active: true
    });

    if (error) {
      toast.error("Failed to create broadcast");
    } else {
      toast.success(`Broadcast created for ${broadcastDuration} minutes!`);
      setBroadcastTitle("");
      setBroadcastMessage("");
      setBroadcastDuration("60");
      setBroadcastFirstLogin(false);
      loadBroadcasts();
    }
  };

  const deleteBroadcast = async (id: string) => {
    const { error } = await supabase.from("broadcasts").delete().eq("id", id);
    
    if (error) {
      toast.error("Failed to delete broadcast");
    } else {
      toast.success("Broadcast deleted");
      loadBroadcasts();
    }
  };

  const toggleModeDisabled = async (mode: "school" | "normal" | "ranked", value: boolean) => {
    const updateData: any = {};
    updateData[`${mode}_disabled`] = value;
    
    if (mode === "school") {
      updateData.school_disabled_message = schoolDisabledMsg || "School mode is currently disabled";
    } else if (mode === "normal") {
      updateData.normal_disabled_message = normalDisabledMsg || "Normal accounts are currently disabled";
    }

    const { error } = await supabase
      .from("game_settings")
      .update(updateData)
      .not("id", "is", null);

    if (error) {
      toast.error("Failed to update settings");
    } else {
      toast.success(`${mode} mode ${value ? "disabled" : "enabled"}`);
      setGameSettings(prev => ({ ...prev, [`${mode}_disabled`]: value }));
    }
  };

  const activateAbuse = async (type: string, duration: number) => {
    if (!OWNER_ABUSE_EVENT_TYPES.includes(type as typeof OWNER_ABUSE_EVENT_TYPES[number])) {
      toast.error("Unsupported event type");
      return;
    }
    if (!Number.isSafeInteger(duration) || duration < 5 || duration > 24 * 60) {
      toast.error("Event duration must be between 5 minutes and 24 hours");
      return;
    }
    if (duration > 30 && !window.confirm(`Activate ${type} for ${duration} minutes?`)) return;
    if (!userId) {
      toast.error("Your account could not be verified");
      return;
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const { data: activeEvents, error: activeError } = await supabase
      .from("admin_abuse_events")
      .select("event_type")
      .eq("event_type", type)
      .eq("is_active", true)
      .gt("expires_at", nowIso);
    if (activeError) {
      toast.error("Could not verify active events");
      return;
    }
    if (activeEvents?.length) {
      toast.error("This event is already active");
      return;
    }
    const { data: recentEvents, error: cooldownError } = await supabase
      .from("admin_abuse_events")
      .select("id")
      .eq("event_type", type)
      .gt("created_at", new Date(now.getTime() - 5 * 60_000).toISOString())
      .limit(1);
    if (cooldownError) {
      toast.error("Could not verify event cooldown");
      return;
    }
    if (recentEvents?.length) {
      toast.error("Wait five minutes before activating this event again");
      return;
    }

    const expiresAt = new Date(now.getTime() + duration * 60_000 + 10_000);

    const { error } = await supabase.from("admin_abuse_events").insert({
      event_type: type,
      created_by: userId,
      expires_at: expiresAt.toISOString(),
      is_active: true,
    });

    if (error) {
      toast.error("Failed to activate");
    } else {
      toast.success(`${type} activated for ${duration} minutes!`);
    }
  };

  const disableAllAbuse = async () => {
    const { error } = await supabase
      .from("admin_abuse_events")
      .update({ is_active: false })
      .eq("is_active", true);

    if (error) {
      toast.error("Failed to disable abuse events");
    } else {
      toast.success("All abuse events disabled!");
    }
  };

  const GAME_MODE_MAP: Record<string, GameMode> = {
    "solo": "solo", "boss": "boss", "zombie": "zombie", "infection": "infection",
    "arena": "arena", "sniper": "sniper", "medic": "medic", "demolition": "demolition",
    "ctf": "ctf", "koth": "koth", "tag": "tag", "dodgeball": "dodgeball",
    "gungame": "gungame", "survival": "survival", "lms": "lms", "bounty": "bounty",
    "payload": "payload", "vip": "vip", "ranked": "ranked",
  };

  const AI_SOCIAL_POSTS = [
    "Just got a 15 kill streak in zombie mode! 🧟💀",
    "Arena mode is too easy for me 😎🔥",
    "Who wants to challenge me? I'm unstoppable! 💪",
    "This game is amazing! Best FPS ever! 🎮",
    "Just unlocked the railgun, it's insane! ⚡",
    "Boss mode defeated in record time! 🏆",
    "Sniper mode is my favorite, headshots all day 🎯",
    "New high score achieved! Can anyone beat me? 🤔",
  ];

  const AI_MESSAGES_SUBJECTS = [
    { subject: "GG!", content: "Great game today, keep it up!" },
    { subject: "Tips", content: "Try using the shotgun in close range, it's OP!" },
    { subject: "Challenge", content: "Meet me in arena mode, let's see who's better!" },
    { subject: "Thanks!", content: "Thanks for the great match earlier!" },
  ];

  const AI_SHOP_ITEMS = [
    { name: "Health Pack", cost: 50, type: "health_pack" },
    { name: "Speed Boost", cost: 75, type: "speed_boost" },
    { name: "Ammo Box", cost: 30, type: "ammo_box" },
    { name: "Shield Generator", cost: 100, type: "shield" },
  ];

  const AI_BIOS = [
    "🔥 Top ranked player | Fear the food! 🍔",
    "Arena champion since day one 💪🏆",
    "Sniper main. One shot, one kill. 🎯",
    "Grinding to Mythic rank! Almost there... ⭐",
    "Boss slayer extraordinaire 🐉💀",
    "I eat bullets for breakfast 🥣🔫",
    "The one and only food legend 🍕👑",
  ];

  const AI_RANK_NAMES = ["Rookie", "Iron", "Bronze", "Silver", "Gold", "Platinum", "Diamond", "Master", "Grandmaster", "Pro", "Legend", "Mythic"];

  const AI_ACTIONS = [
    "play_game", "play_game", "play_game", "post_social", "send_message",
    "buy_item", "redeem_code", "claim_reward", "switch_weapon", "play_game",
    "ranked_match", "ranked_match", "edit_bio", "claim_food_pass", "equip_skin",
    "change_loadout", "join_multiplayer",
  ];

  const startAiPlay = async () => {
    if (!aiGoal.trim()) {
      toast.error("Please describe what you want the AI to achieve");
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select("username, total_score")
      .eq("user_id", user.id)
      .single();

    const ownerUsername = profile?.username || "Owner";

    setAiPlaying(true);
    setAiLog([
      `🤖 AI Auto-Play started!`,
      `📋 Goal: "${aiGoal}"`,
      `👤 Playing as: ${ownerUsername}`,
      `⏱️ Duration: 5 minutes`,
      `─────────────────────`,
    ]);
    setAiTimeLeft(300);

    // Close the owner panel so user sees real UI
    onClose();

    aiTimerRef.current = setInterval(() => {
      setAiTimeLeft(prev => {
        if (prev <= 1) {
          stopAiPlay();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const runAiCycle = async () => {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) return;

      const action = AI_ACTIONS[Math.floor(Math.random() * AI_ACTIONS.length)];

      try {
        switch (action) {
          case "play_game": {
            const modeKeys = Object.keys(GAME_MODE_MAP);
            const modeKey = modeKeys[Math.floor(Math.random() * modeKeys.length)]!;
            const mode = GAME_MODE_MAP[modeKey];
            const scoreGain = Math.floor(Math.random() * 150) + 50;
            const kills = Math.floor(Math.random() * 10) + 1;
            const deaths = Math.floor(Math.random() * 3);
            const waves = Math.floor(Math.random() * 5) + 1;

            setAiCurrentAction(`🎮 Playing ${modeKey.toUpperCase()}...`);
            setAiLog(prev => [...prev.slice(-40), `🎮 Entering ${modeKey.toUpperCase()} mode...`]);

            // Actually navigate to the game mode
            onSetGameMode?.(mode!);

            await supabase.from("global_chat").insert({
              user_id: currentUser.id, username: ownerUsername,
              message: `Just joined ${modeKey} mode! Let's go! 🎮`,
            });

            await supabase.from("active_players").upsert({
              user_id: currentUser.id, username: ownerUsername,
              mode: modeKey, last_seen: new Date().toISOString(),
            }, { onConflict: "user_id" });

            await new Promise(r => setTimeout(r, 4000));
            setAiLog(prev => [...prev.slice(-40), `⚔️ ${kills} kills, ${deaths} deaths, ${waves} waves`]);

            const { data: prof } = await supabase.from("profiles").select("total_score").eq("user_id", currentUser.id).single();
            if (prof) {
              await supabase.from("profiles").update({ total_score: prof.total_score + scoreGain }).eq("user_id", currentUser.id);
            }

            const coins = Math.floor(scoreGain / 2);
            const gems = Math.floor(scoreGain / 10);
            const gold = Math.floor(scoreGain / 20);
            await supabase.rpc("add_player_currency", { _user_id: currentUser.id, _coins: coins, _gems: gems, _gold: gold });

            setAiLog(prev => [...prev.slice(-40), `✅ +${scoreGain} score, +${coins} coins, +${gems} gems`]);

            const chatMsgs = [`${kills} kills in ${modeKey}! 💀🔥`, `${scoreGain} score in ${modeKey}! 😤`, `GG! ${waves} waves 🏆`];
            await supabase.from("global_chat").insert({
              user_id: currentUser.id, username: ownerUsername,
              message: chatMsgs[Math.floor(Math.random() * chatMsgs.length)]!,
            });

            onBackToMenu?.();
            await new Promise(r => setTimeout(r, 1500));
            break;
          }

          case "post_social": {
            const postContent = AI_SOCIAL_POSTS[Math.floor(Math.random() * AI_SOCIAL_POSTS.length)];
            setAiCurrentAction(`📝 Posting to Food Media...`);
            setAiLog(prev => [...prev.slice(-40), `📝 Posting: "${postContent}"`]);
            onOpenSocial?.();
            await new Promise(r => setTimeout(r, 2000));
            const { data: socialPost } = await supabase.from("social_posts").insert({
              user_id: currentUser.id, username: ownerUsername,
              content: `[AI] ${postContent}`, is_approved: false, is_pending: true,
            }).select("id").single();
            if (socialPost) await supabase.functions.invoke("moderate-post", { body: { post_id: socialPost.id } });
            setAiLog(prev => [...prev.slice(-40), `✅ Post submitted for review!`]);
            await new Promise(r => setTimeout(r, 1500));
            break;
          }

          case "send_message": {
            const { data: randomUsers } = await supabase.from("profiles").select("user_id, username").neq("user_id", currentUser.id).limit(10);
            if (randomUsers && randomUsers.length > 0) {
              const target = randomUsers[Math.floor(Math.random() * randomUsers.length)]!;
              const msg = AI_MESSAGES_SUBJECTS[Math.floor(Math.random() * AI_MESSAGES_SUBJECTS.length)]!;
              setAiCurrentAction(`💌 Messaging ${target.username}...`);
              setAiLog(prev => [...prev.slice(-40), `💌 To ${target.username}: "${msg.subject}"`]);
              onOpenMessages?.();
              await new Promise(r => setTimeout(r, 2000));
              await supabase.from("messages").insert({
                from_user_id: currentUser.id, from_username: ownerUsername,
                to_user_id: target.user_id, to_username: target.username,
                subject: `[AI] ${msg.subject}`, content: msg.content,
              });
              setAiLog(prev => [...prev.slice(-40), `✅ Sent to ${target.username}!`]);
            } else {
              setAiLog(prev => [...prev.slice(-40), `⚠️ No players to message`]);
            }
            await new Promise(r => setTimeout(r, 1000));
            break;
          }

          case "buy_item": {
            const item = AI_SHOP_ITEMS[Math.floor(Math.random() * AI_SHOP_ITEMS.length)]!;
            setAiCurrentAction(`🛒 Buying ${item.name}...`);
            setAiLog(prev => [...prev.slice(-40), `🛒 Buying ${item.name} (${item.cost} coins)...`]);
            onOpenItemShop?.();
            await new Promise(r => setTimeout(r, 2000));
            const { data: currency } = await supabase.from("player_currencies").select("coins").eq("user_id", currentUser.id).single();
            if (currency && currency.coins >= item.cost) {
              await supabase.from("player_currencies").update({ coins: currency.coins - item.cost }).eq("user_id", currentUser.id);
              await supabase.from("player_inventory").insert({ user_id: currentUser.id, item_type: item.type, item_id: `ai_bought_${Date.now()}`, quantity: 1 });
              setAiLog(prev => [...prev.slice(-40), `✅ Purchased ${item.name}!`]);
            } else {
              setAiLog(prev => [...prev.slice(-40), `❌ Not enough coins`]);
            }
            await new Promise(r => setTimeout(r, 1000));
            break;
          }

          case "ranked_match": {
            const waves = Math.floor(Math.random() * 7) + 1;
            const kills = Math.floor(Math.random() * 25) + 5;
            const victory = waves >= 6;
            const rankIndex = Math.min(Math.floor(waves * 1.5), AI_RANK_NAMES.length - 1);
            const rank = AI_RANK_NAMES[rankIndex];
            const tier = Math.floor(Math.random() * 5) + 1;

            setAiCurrentAction(`🏅 RANKED MATCH`);
            setAiLog(prev => [...prev.slice(-40), `🏅 Entering RANKED...`]);
            onSetGameMode?.("ranked");
            await new Promise(r => setTimeout(r, 2000));

            for (let w = 1; w <= waves; w++) {
              setAiLog(prev => [...prev.slice(-40), `Wave ${w}/7...`]);
              await new Promise(r => setTimeout(r, 800));
            }

            await supabase.from("ranked_matches").insert({ user_id: currentUser.id, waves_completed: waves, enemies_killed: kills, victory, rank_earned: rank!, tier_earned: tier });
            await supabase.from("profiles").update({ ranked_rank: rank!, ranked_tier: tier }).eq("user_id", currentUser.id);

            const scoreGain = waves * 30 + kills * 5;
            const { data: prof2 } = await supabase.from("profiles").select("total_score").eq("user_id", currentUser.id).single();
            if (prof2) await supabase.from("profiles").update({ total_score: prof2.total_score + scoreGain }).eq("user_id", currentUser.id);
            await supabase.rpc("add_player_currency", { _user_id: currentUser.id, _coins: kills * 3, _gems: waves * 2, _gold: victory ? 10 : 0 });

            setAiLog(prev => [...prev.slice(-40), `✅ Rank: ${rank} ${tier} | +${scoreGain} score`]);
            onBackToMenu?.();
            await new Promise(r => setTimeout(r, 1500));
            break;
          }

          case "edit_bio": {
            const newBio = AI_BIOS[Math.floor(Math.random() * AI_BIOS.length)];
            setAiCurrentAction(`✏️ Editing profile...`);
            setAiLog(prev => [...prev.slice(-40), `✏️ Updating bio...`]);
            onOpenProfile?.();
            await new Promise(r => setTimeout(r, 2000));
            await supabase.from("profiles").update({ bio: newBio! }).eq("user_id", currentUser.id);
            setAiLog(prev => [...prev.slice(-40), `✅ Bio: "${newBio}"`]);
            await new Promise(r => setTimeout(r, 1000));
            break;
          }

          case "claim_food_pass": {
            setAiCurrentAction(`🎖️ Food Pass...`);
            setAiLog(prev => [...prev.slice(-40), `🎖️ Checking Food Pass...`]);
            onOpenFoodPass?.();
            await new Promise(r => setTimeout(r, 2000));
            const { data: fpProgress } = await supabase.from("food_pass_progress").select("*").eq("user_id", currentUser.id).maybeSingle();
            const currentTier = fpProgress?.current_tier || 0;
            const claimedTiers: number[] = (fpProgress?.claimed_tiers as number[]) || [];
            const nextTier = currentTier + 1;
            if (nextTier <= 500) {
              const newClaimed = [...claimedTiers, nextTier];
              if (fpProgress) {
                await supabase.from("food_pass_progress").update({ current_tier: nextTier, claimed_tiers: newClaimed }).eq("user_id", currentUser.id);
              } else {
                await supabase.from("food_pass_progress").insert({ user_id: currentUser.id, current_tier: nextTier, claimed_tiers: newClaimed });
              }
              const rewardCoins = nextTier * 5;
              await supabase.rpc("add_player_currency", { _user_id: currentUser.id, _coins: rewardCoins, _gems: Math.floor(nextTier / 5), _gold: Math.floor(nextTier / 10) });
              setAiLog(prev => [...prev.slice(-40), `🎉 Tier ${nextTier}! +${rewardCoins} coins`]);
            } else {
              setAiLog(prev => [...prev.slice(-40), `⚠️ Maxed at Tier 500`]);
            }
            await new Promise(r => setTimeout(r, 1000));
            break;
          }

          case "equip_skin": {
            setAiCurrentAction(`🎨 Skins...`);
            setAiLog(prev => [...prev.slice(-40), `🎨 Browsing skins...`]);
            onOpenSkinsShop?.();
            await new Promise(r => setTimeout(r, 2000));
            const { data: ownedSkins } = await supabase.from("player_owned_skins").select("skin_id").eq("user_id", currentUser.id).limit(10);
            if (ownedSkins && ownedSkins.length > 0) {
              const chosen = ownedSkins[Math.floor(Math.random() * ownedSkins.length)]!;
              const { data: skinInfo } = await supabase.from("player_skins").select("name, color").eq("id", chosen.skin_id).single();
              setAiLog(prev => [...prev.slice(-40), `✅ Equipped: ${skinInfo?.name || "Skin"}`]);
            } else {
              setAiLog(prev => [...prev.slice(-40), `⚠️ No skins`]);
            }
            await new Promise(r => setTimeout(r, 1000));
            break;
          }

          case "change_loadout": {
            const slotWeapons = ["pistol", "shotgun", "sniper", "minigun", "rpg", "katana"];
            const slotNum = Math.floor(Math.random() * 5) + 1;
            const weapon = slotWeapons[Math.floor(Math.random() * slotWeapons.length)];
            setAiCurrentAction(`🎒 Loadout...`);
            setAiLog(prev => [...prev.slice(-40), `🎒 Slot ${slotNum} → ${weapon}`]);
            onOpenInventory?.();
            await new Promise(r => setTimeout(r, 2000));
            const updateField: Record<string, string> = {};
            updateField[`slot_${slotNum}`] = weapon!;
            const { data: existingLoadout } = await supabase.from("equipped_loadout").select("id").eq("user_id", currentUser.id).maybeSingle();
            if (existingLoadout) {
              await supabase.from("equipped_loadout").update(updateField as { slot_1?: string }).eq("user_id", currentUser.id);
            } else {
              await supabase.from("equipped_loadout").insert({ user_id: currentUser.id, ...updateField });
            }
            setAiLog(prev => [...prev.slice(-40), `✅ Slot ${slotNum} = ${weapon}`]);
            await new Promise(r => setTimeout(r, 1000));
            break;
          }

          default: {
            setAiCurrentAction(`🔄 ${action}...`);
            setAiLog(prev => [...prev.slice(-40), `🔄 ${action}...`]);
            await new Promise(r => setTimeout(r, 1500));
            setAiLog(prev => [...prev.slice(-40), `✅ Done`]);
            break;
          }
        }
      } catch (error) {
        console.error("AI action error:", error);
        setAiLog(prev => [...prev.slice(-40), `❌ Error: ${error}`]);
      }
      setAiCurrentAction("");
    };

    setTimeout(runAiCycle, 2000);
    aiIntervalRef.current = setInterval(runAiCycle, 8000);

    toast.success("AI Auto-Play started! Watch your screen — it's playing for real!");
  };

  const stopAiPlay = () => {
    if (aiTimerRef.current) { clearInterval(aiTimerRef.current); aiTimerRef.current = null; }
    if (aiIntervalRef.current) { clearTimeout(aiIntervalRef.current); aiIntervalRef.current = null; }
    setAiPlaying(false);
    setAiTimeLeft(0);
    setAiCurrentAction("");
    setAiLog(prev => [...prev, "⏹️ AI Auto-Play stopped."]);
    onBackToMenu?.();
    onReopenOwnerPanel?.();
    toast.success("AI Auto-Play stopped!");
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-5xl h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b bg-gradient-to-r from-amber-500/20 to-yellow-500/20">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="flex items-center gap-2">
              <Crown className="w-6 h-6 text-yellow-500" />
              Owner Panel
            </DialogTitle>
            <Button
              size="sm"
              variant="outline"
              className="gap-2"
              onClick={() => {
                onSetGameMode?.("openworld");
                onClose();
              }}
            >
              <Gamepad2 className="w-4 h-4" />
              Launch Open World
            </Button>
          </div>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="mx-4 mt-2 flex-wrap h-auto gap-1">
            <TabsTrigger value="fake-ranks" className="gap-1 text-xs">Fake Ranks</TabsTrigger>
            <TabsTrigger value="liveevents" className="gap-1 text-xs"><Sparkles className="w-3 h-3" />Live Events</TabsTrigger>
            <TabsTrigger value="stafftalk" className="gap-1 text-xs">Staff Talk</TabsTrigger>
            <TabsTrigger value="impersonate" className="gap-1 text-xs"><Eye className="w-3 h-3" />Impersonate</TabsTrigger>
            <TabsTrigger value="service" className="gap-1 text-xs"><Settings className="w-3 h-3" />Service</TabsTrigger>
            <TabsTrigger value="auth-status" className="gap-1 text-xs">Sign-in Status</TabsTrigger>
            <TabsTrigger value="shooter1" className="gap-1 text-xs"><Crosshair className="w-3 h-3" />Shooter1</TabsTrigger>
            <TabsTrigger value="truckdriver" className="gap-1 text-xs"><Truck className="w-3 h-3" />Truck Driver</TabsTrigger>
            <TabsTrigger value="truck-court" className="gap-1 text-xs"><Gavel className="w-3 h-3" /> Court Review</TabsTrigger>
            <TabsTrigger value="ads" className="gap-1 text-xs">
              <Megaphone className="w-3 h-3" /> Ads
            </TabsTrigger>
            <TabsTrigger value="signups" className="gap-1 text-xs">
              <Users className="w-3 h-3" /> Signups ({adSignups.length})
            </TabsTrigger>
            <TabsTrigger value="ipban" className="gap-1 text-xs">
              <Ban className="w-3 h-3" /> IP Bans
            </TabsTrigger>
            <TabsTrigger value="chatbans" className="gap-1 text-xs">
              <MessageCircle className="w-3 h-3" /> Chat Bans
            </TabsTrigger>
            <TabsTrigger value="skins" className="gap-1 text-xs">
              <Paintbrush className="w-3 h-3" /> Skin Editor
            </TabsTrigger>
            <TabsTrigger value="weapons" className="gap-1 text-xs">
              <Swords className="w-3 h-3" /> Weapons
            </TabsTrigger>
            <TabsTrigger value="classes" className="gap-1 text-xs">
              <GraduationCap className="w-3 h-3" /> Classes
            </TabsTrigger>
            <TabsTrigger value="mathproblems" className="gap-1 text-xs">
              <Calculator className="w-3 h-3" /> Math
            </TabsTrigger>
            <TabsTrigger value="currency" className="gap-1 text-xs">
              <Coins className="w-3 h-3" /> Currency
            </TabsTrigger>
            <TabsTrigger value="leaderboard" className="gap-1 text-xs">
              <Trophy className="w-3 h-3" /> Leaderboard
            </TabsTrigger>
            <TabsTrigger value="broadcasts" className="gap-1 text-xs">
              <Radio className="w-3 h-3" /> Broadcasts
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-1 text-xs">
              <Settings className="w-3 h-3" /> Mode Settings
            </TabsTrigger>
            <TabsTrigger value="updates" className="gap-1 text-xs">
              <Sparkles className="w-3 h-3" /> Events
            </TabsTrigger>
            <TabsTrigger value="abuse" className="gap-1 text-xs">
              <Zap className="w-3 h-3" /> Admin Abuse
            </TabsTrigger>
            <TabsTrigger value="aimbot" className="gap-1 text-xs">
              <Crosshair className="w-3 h-3" /> Aimbot
            </TabsTrigger>
            <TabsTrigger value="anticheat" className="gap-1 text-xs">
              <Shield className="w-3 h-3" /> Anti-Cheat
            </TabsTrigger>
            <TabsTrigger value="sus" className="gap-1 text-xs"><Eye className="w-3 h-3" /> Sus</TabsTrigger>
            <TabsTrigger value="aiplay" className="gap-1 text-xs">
              <Bot className="w-3 h-3" /> AI Player
            </TabsTrigger>
            <TabsTrigger value="gamemodes" className="gap-1 text-xs">
              <Gamepad2 className="w-3 h-3" /> Custom Modes ({pendingGamemodes.filter(m => m.status === "pending").length})
            </TabsTrigger>
            <TabsTrigger value="background" className="gap-1 text-xs">
              <Image className="w-3 h-3" /> Background
            </TabsTrigger>
            <TabsTrigger value="feature-locks" className="gap-1 text-xs">
              <Lock className="w-3 h-3" /> Feature Locks
            </TabsTrigger>
            <TabsTrigger value="live-players" className="gap-1 text-xs">
              <Eye className="w-3 h-3" /> Live Players ({activePlayers.length})
            </TabsTrigger>
            <TabsTrigger value="session-monitor" className="gap-1 text-xs">
              <Eye className="w-3 h-3" /> Session Monitor
            </TabsTrigger>
            <TabsTrigger value="macros" className="gap-1 text-xs">
              <Code className="w-3 h-3" /> Macros
            </TabsTrigger>
            <TabsTrigger value="ai-manager" className="gap-1 text-xs">
              <Sparkles className="w-3 h-3" /> AI Manager
            </TabsTrigger>
          </TabsList>

          <ScrollArea className="flex-1 p-4">
            <TabsContent value="fake-ranks" className="mt-0"><FakeRankAssignments /></TabsContent>
            <TabsContent value="liveevents" className="mt-0"><LiveEventsPanel userId={userId} /></TabsContent>
            <TabsContent value="stafftalk" className="mt-0"><StaffTalk /></TabsContent>
            <TabsContent value="impersonate" className="mt-0"><ImpersonationPanel /></TabsContent>
            <TabsContent value="service" className="mt-0"><ServicePanel open onOpenChange={() => {}} embedded /></TabsContent>
            <TabsContent value="auth-status" className="mt-0"><AuthOutageControls /></TabsContent>
            <TabsContent value="shooter1" className="mt-0"><Shooter1StaffPanel role="owner" userId={userId} username="" settings={shooterSettings} onSettingsChange={next => onShooterSettingsChange?.(next)} onLaunch={() => { onSetGameMode?.("shooter1"); onClose(); }} /></TabsContent>
            <TabsContent value="truck-court" className="mt-0"><TruckCourtPanel userId={userId} ownerUsername="Owner" open={open && activeTab === "truck-court"} /></TabsContent>
            <TabsContent value="truckdriver" className="mt-0">
              <Card className="space-y-3 p-4">
                <div className="flex items-center gap-2">
                  <Truck className="h-5 w-5 text-sky-500" />
                  <h3 className="font-semibold">Truck Driver · 3D</h3>
                </div>
                <p className="text-sm text-muted-foreground">Launch the standalone freight simulator with contracts, cargo loading, traffic, weather, truck upgrades, fuel, and repairs.</p>
                <Button className="w-full" onClick={() => { onSetGameMode?.("truckdriver"); onClose(); }}>
                  <Play className="mr-2 h-4 w-4" /> Launch Truck Driver
                </Button>
              </Card>
            </TabsContent>
            {/* Ads Tab */}
            <TabsContent value="ads" className="mt-0 space-y-4">
              <Card className="p-4 space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-yellow-500" />
                  Create AI-Generated Ad
                </h3>
                
                <div className="space-y-3">
                  <div>
                    <Label>Ad Title</Label>
                    <Input
                      value={adTitle}
                      onChange={(e) => setAdTitle(e.target.value)}
                      placeholder="e.g., Join FoodFPS Today!"
                    />
                  </div>

                  <div>
                    <Label>Description</Label>
                    <Textarea
                      value={adDescription}
                      onChange={(e) => setAdDescription(e.target.value)}
                      placeholder="Describe what the ad should convey..."
                      rows={3}
                    />
                  </div>

                  <div>
                    <Label>Target URL</Label>
                    <Input
                      value={adTargetUrl}
                      onChange={(e) => setAdTargetUrl(e.target.value)}
                      placeholder="https://example.com"
                    />
                  </div>

                  <Button
                    onClick={generateAdImage}
                    disabled={generating || !adTitle || !adDescription}
                    className="w-full gap-2"
                    variant="outline"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Generating Image...
                      </>
                    ) : (
                      <>
                        <Image className="w-4 h-4" />
                        Generate Ad Image with AI
                      </>
                    )}
                  </Button>

                  {generatedImageUrl && (
                    <div className="space-y-2">
                      <Label>Generated Image</Label>
                      <img
                        src={generatedImageUrl}
                        alt="Generated ad"
                        className="w-full h-48 object-cover rounded-lg border"
                      />
                    </div>
                  )}

                  <Button
                    onClick={createAd}
                    disabled={loading || !adTitle || !adDescription || !adTargetUrl}
                    className="w-full"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        Creating...
                      </>
                    ) : (
                      "Create Ad"
                    )}
                  </Button>
                </div>
              </Card>

              <h3 className="font-semibold">Manage Ads</h3>
              {ads.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">No ads created yet</p>
              ) : (
                ads.map((ad) => (
                  <Card key={ad.id} className="p-4">
                    <div className="flex items-start gap-4">
                      {ad.image_url && (
                        <img src={ad.image_url} alt={ad.title} className="w-24 h-16 object-cover rounded" />
                      )}
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-medium">{ad.title}</h4>
                          <span className={`text-xs px-2 py-0.5 rounded ${ad.is_active ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}>
                            {ad.is_active ? "Active" : "Inactive"}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">{ad.description}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant={ad.is_active ? "destructive" : "default"} onClick={() => toggleAdStatus(ad)}>
                          {ad.is_active ? "Disable" : "Enable"}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => deleteAd(ad)}>
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </TabsContent>

            {/* Signups Tab */}
            <TabsContent value="signups" className="mt-0 space-y-4">
              {adSignups.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No pending signup requests</p>
                </div>
              ) : (
                adSignups.map((signup) => (
                  <Card key={signup.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-medium">{signup.username}</h4>
                        <p className="text-xs text-muted-foreground">
                          Requested {new Date(signup.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => handleSignupReview(signup, true)} className="gap-1 bg-green-600 hover:bg-green-700">
                          <Check className="w-4 h-4" /> Approve
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => handleSignupReview(signup, false)} className="gap-1">
                          <XIcon className="w-4 h-4" /> Decline
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </TabsContent>

            {/* IP Ban Tab */}
            <TabsContent value="ipban" className="mt-0 space-y-4">
              <Card className="p-4 space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Ban className="w-4 h-4 text-red-500" />
                  Add IP Ban
                </h3>
                <div className="space-y-3">
                  <div>
                    <Label>IP Address</Label>
                    <Input
                      value={banIP}
                      onChange={(e) => setBanIP(e.target.value)}
                      placeholder="e.g., 192.168.1.1"
                    />
                  </div>
                  <div>
                    <Label>Reason (optional)</Label>
                    <Input
                      value={banReason}
                      onChange={(e) => setBanReason(e.target.value)}
                      placeholder="Reason for ban"
                    />
                  </div>
                  <Button onClick={addIPBan} className="w-full" variant="destructive">
                    Ban IP Address
                  </Button>
                </div>
              </Card>

              <h3 className="font-semibold">Active IP Bans</h3>
              {ipBans.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">No IP bans</p>
              ) : (
                ipBans.map((ban) => (
                  <Card key={ban.id} className="p-3 flex items-center justify-between">
                    <div>
                      <p className="font-mono">{ban.ip_address}</p>
                      {ban.reason && <p className="text-xs text-muted-foreground">{ban.reason}</p>}
                    </div>
                    <Button size="sm" variant="outline" onClick={() => removeIPBan(ban.id)}>
                      Remove
                    </Button>
                  </Card>
                ))
              )}

              <div className="pt-2 flex items-center justify-between">
                <h3 className="font-semibold">Recent Incoming IPs</h3>
                <Button size="sm" variant="outline" onClick={loadIPAccessLogs}>Refresh</Button>
              </div>
              {ipAccessLogs.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">No incoming IP logs yet</p>
              ) : (
                ipAccessLogs.map((entry) => (
                  <Card key={entry.id} className="p-3 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono">{entry.ip_address}</p>
                        <p className="text-xs text-muted-foreground">Seen {entry.request_count} times</p>
                        <p className="text-xs text-muted-foreground">Last seen: {new Date(entry.last_seen).toLocaleString()}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          setBanIP(entry.ip_address);
                          setBanReason("Banned from incoming IP logs");
                          setActiveTab("ipban");
                        }}
                      >
                        Ban This IP
                      </Button>
                    </div>
                    {entry.last_user_agent && (
                      <p className="text-xs text-muted-foreground break-all">UA: {entry.last_user_agent}</p>
                    )}
                  </Card>
                ))
              )}
            </TabsContent>

            {/* Chat Bans Tab */}
            <TabsContent value="chatbans" className="mt-0 space-y-4">
              <h3 className="font-semibold">Chat Banned Users</h3>
              {chatBannedUsers.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">No chat banned users</p>
              ) : (
                chatBannedUsers.map((user) => (
                  <Card key={user.id} className="p-3 flex items-center justify-between">
                    <div>
                      <p className="font-medium">{user.username || "Unknown User"}</p>
                      <p className="text-xs text-muted-foreground">Warnings: {user.warning_count}</p>
                    </div>
                    <Button size="sm" onClick={() => unbanFromChat(user.user_id)}>
                      Unban
                    </Button>
                  </Card>
                ))
              )}
            </TabsContent>

            {/* Skin Editor Tab */}
            <TabsContent value="skins" className="mt-0">
              <SkinEditor onSave={() => toast.success("Skin added to shop!")} />
            </TabsContent>

            {/* Currency Tab */}
            <TabsContent value="currency" className="mt-0 space-y-4">
              <Card className="p-4 space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Gift className="w-4 h-4 text-primary" />
                  Gift Currency to User
                </h3>
                <div className="space-y-3">
                  <div>
                    <Label>Username</Label>
                    <Input
                      value={giftUsername}
                      onChange={(e) => setGiftUsername(e.target.value)}
                      placeholder="Enter username"
                      list="users-list"
                    />
                    <datalist id="users-list">
                      {users.map(u => (
                        <option key={u.user_id} value={u.username} />
                      ))}
                    </datalist>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <Label className="flex items-center gap-1">
                        <Coins className="w-3 h-3 text-yellow-500" /> Coins
                      </Label>
                      <Input
                        type="number"
                        value={giftCoins}
                        onChange={(e) => setGiftCoins(e.target.value)}
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <Label className="flex items-center gap-1">
                        <span className="text-purple-500">💎</span> Gems
                      </Label>
                      <Input
                        type="number"
                        value={giftGems}
                        onChange={(e) => setGiftGems(e.target.value)}
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <Label className="flex items-center gap-1">
                        <span className="text-amber-500">🪙</span> Gold
                      </Label>
                      <Input
                        type="number"
                        value={giftGold}
                        onChange={(e) => setGiftGold(e.target.value)}
                        placeholder="0"
                      />
                    </div>
                  </div>
                  <Button onClick={giftCurrency} className="w-full gap-2">
                    <Gift className="w-4 h-4" />
                    Gift Currency
                  </Button>
                </div>
              </Card>
            </TabsContent>

            {/* Leaderboard Management Tab */}
            <TabsContent value="leaderboard" className="mt-0 space-y-4">
              <Card className="p-4 space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-yellow-500" />
                  Manage User Score/Rank
                </h3>
                <div className="space-y-3">
                  <div>
                    <Label>Select User</Label>
                    <Select value={selectedUser} onValueChange={setSelectedUser}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a user" />
                      </SelectTrigger>
                      <SelectContent>
                        {users.map(u => (
                          <SelectItem key={u.user_id} value={u.user_id}>
                            {u.username} (Score: {u.total_score})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>New Score</Label>
                      <Input
                        type="number"
                        value={newScore}
                        onChange={(e) => setNewScore(e.target.value)}
                        placeholder="Enter new score"
                      />
                      <Button onClick={updateUserScore} className="w-full" size="sm">
                        Update Score
                      </Button>
                    </div>

                    <div className="space-y-2">
                      <Label>New Rank</Label>
                      <Select value={newRank} onValueChange={setNewRank}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select rank" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Bronze">Bronze</SelectItem>
                          <SelectItem value="Silver">Silver</SelectItem>
                          <SelectItem value="Gold">Gold</SelectItem>
                          <SelectItem value="Platinum">Platinum</SelectItem>
                          <SelectItem value="Diamond">Diamond</SelectItem>
                          <SelectItem value="Master">Master</SelectItem>
                          <SelectItem value="Grandmaster">Grandmaster</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input
                        type="number"
                        value={newTier}
                        onChange={(e) => setNewTier(e.target.value)}
                        placeholder="Tier (1-4)"
                        min="1"
                        max="4"
                      />
                      <Button onClick={updateUserRank} className="w-full" size="sm">
                        Update Rank
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            </TabsContent>

            {/* Broadcasts Tab */}
            <TabsContent value="broadcasts" className="mt-0 space-y-4">
              <Card className="p-4 space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Radio className="w-4 h-4 text-primary" />
                  Create Temporary Broadcast
                </h3>
                <div className="space-y-3">
                  <div>
                    <Label>Title</Label>
                    <Input
                      value={broadcastTitle}
                      onChange={(e) => setBroadcastTitle(e.target.value)}
                      placeholder="e.g., Server Maintenance"
                    />
                  </div>
                  <div>
                    <Label>Message</Label>
                    <Textarea
                      value={broadcastMessage}
                      onChange={(e) => setBroadcastMessage(e.target.value)}
                      placeholder="Enter broadcast message..."
                      rows={3}
                    />
                  </div>
                  <div>
                    <Label>Duration (minutes)</Label>
                    <Input
                      type="number"
                      value={broadcastDuration}
                      onChange={(e) => setBroadcastDuration(e.target.value)}
                      min="1"
                      max="1440"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={broadcastFirstLogin}
                      onCheckedChange={setBroadcastFirstLogin}
                    />
                    <Label>Show only on first login</Label>
                  </div>
                  <Button onClick={createBroadcast} className="w-full gap-2">
                    <Radio className="w-4 h-4" />
                    Create Broadcast
                  </Button>
                </div>
              </Card>

              <h3 className="font-semibold">Active Broadcasts</h3>
              {broadcasts.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">No active broadcasts</p>
              ) : (
                broadcasts.map((broadcast) => (
                  <Card key={broadcast.id} className="p-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-medium">{broadcast.title}</h4>
                        <p className="text-sm text-muted-foreground">{broadcast.message}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Expires: {broadcast.expires_at ? new Date(broadcast.expires_at).toLocaleString() : "Never"}
                          {broadcast.show_on_first_login && " • First login only"}
                        </p>
                      </div>
                      <Button size="sm" variant="destructive" onClick={() => deleteBroadcast(broadcast.id)}>
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </Card>
                ))
              )}
            </TabsContent>

            {/* Mode Settings Tab */}
            <TabsContent value="settings" className="mt-0 space-y-4">
              <Card className="p-4 space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  Disable Account Modes
                </h3>
                
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-secondary rounded-lg">
                    <div>
                      <p className="font-medium">Disable School Accounts</p>
                      <p className="text-xs text-muted-foreground">Block school/class mode access</p>
                    </div>
                    <Switch
                      checked={gameSettings.school_disabled}
                      onCheckedChange={(v) => toggleModeDisabled("school", v)}
                    />
                  </div>
                  {gameSettings.school_disabled && (
                    <div>
                      <Label>School Disabled Message</Label>
                      <Input
                        value={schoolDisabledMsg}
                        onChange={(e) => setSchoolDisabledMsg(e.target.value)}
                        placeholder="School mode is currently disabled"
                        onBlur={() => toggleModeDisabled("school", true)}
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between p-3 bg-secondary rounded-lg">
                    <div>
                      <p className="font-medium">Disable Normal Accounts</p>
                      <p className="text-xs text-muted-foreground">Block regular account access</p>
                    </div>
                    <Switch
                      checked={gameSettings.normal_disabled}
                      onCheckedChange={(v) => toggleModeDisabled("normal", v)}
                    />
                  </div>
                  {gameSettings.normal_disabled && (
                    <div>
                      <Label>Normal Disabled Message</Label>
                      <Input
                        value={normalDisabledMsg}
                        onChange={(e) => setNormalDisabledMsg(e.target.value)}
                        placeholder="Normal accounts are currently disabled"
                        onBlur={() => toggleModeDisabled("normal", true)}
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between p-3 bg-secondary rounded-lg">
                    <div>
                      <p className="font-medium">Disable Ranked Mode</p>
                      <p className="text-xs text-muted-foreground">Block ranked gameplay</p>
                    </div>
                    <Switch
                      checked={gameSettings.ranked_disabled}
                      onCheckedChange={(v) => toggleModeDisabled("ranked", v)}
                    />
                  </div>
                </div>
              </Card>

              {/* 2027 global event theme */}
              <Card className="relative overflow-hidden p-4 space-y-4 border-fuchsia-400/40 bg-gradient-to-br from-slate-950 via-violet-950 to-cyan-950">
                <div className="pointer-events-none absolute -right-8 -top-12 h-40 w-40 rounded-full bg-fuchsia-500/20 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-12 left-1/3 h-36 w-36 rounded-full bg-cyan-400/20 blur-3xl" />
                <div className="relative flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-black tracking-wide flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-fuchsia-300" />
                      NEW YEAR 2027
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">A full-screen neon countdown party for the whole FoodFPS lobby.</p>
                  </div>
                  <div className="rounded-xl border border-cyan-300/40 bg-gradient-to-br from-fuchsia-500/20 via-violet-500/20 to-cyan-400/20 px-3 py-2 text-center shadow-[0_0_25px_rgba(34,211,238,.15)]">
                    <div className="text-2xl font-black tracking-tighter bg-gradient-to-r from-fuchsia-300 via-yellow-200 to-cyan-300 bg-clip-text text-transparent">2027</div>
                    <div className="text-[9px] font-bold tracking-[.25em] text-cyan-200">LET'S GO</div>
                  </div>
                </div>
                <div className="relative rounded-xl border border-white/15 bg-black/30 p-3">
                  <div className="mb-3 flex flex-wrap gap-2 text-[10px] font-bold tracking-wider">
                    <span className="rounded-full bg-fuchsia-500/20 px-2 py-1 text-fuchsia-200">NEON FIREWORKS</span>
                    <span className="rounded-full bg-cyan-500/20 px-2 py-1 text-cyan-200">RAINBOW LIGHTS</span>
                    <span className="rounded-full bg-amber-500/20 px-2 py-1 text-amber-200">GOLD CONFETTI</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold">2027 Celebration Skin</p>
                      <p className="text-xs text-muted-foreground">
                        {gameSettings.event_theme === "new_years_2027" ? "LIVE GLOBALLY · Everyone sees the 2027 skin." : "Currently disabled. The regular FoodFPS look is showing."}
                      </p>
                    </div>
                    <Switch
                      checked={gameSettings.event_theme === "new_years_2027"}
                      onCheckedChange={async (enabled) => {
                        const nextTheme = enabled ? "new_years_2027" : null;
                        const { error } = await supabase
                          .from("game_settings")
                          .update({ event_theme: nextTheme } as any)
                          .eq("id", "00000000-0000-0000-0000-000000000001");
                        if (error) {
                          toast.error("Couldn't update the 2027 celebration skin");
                          return;
                        }
                        setGameSettings(prev => ({ ...prev, event_theme: nextTheme }));
                        toast.success(enabled ? "2027 CELEBRATION ACTIVATED FOR EVERYONE!" : "2027 celebration disabled");
                      }}
                    />
                  </div>
                </div>
              </Card>

              {/* Beta Preview URL */}
              <Card className="p-4 space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Play className="w-4 h-4" /> Beta Testing Preview URL
                </h3>
                <p className="text-xs text-muted-foreground">
                  Set a URL that beta testers will see embedded in the Beta Testing page. Use the Lovable preview URL to show unpublished changes, or any other hosted URL.
                </p>
                <Input
                  value={gameSettings.beta_preview_url || ""}
                  onChange={e => setGameSettings(prev => ({ ...prev, beta_preview_url: e.target.value || null }))}
                  placeholder="https://id-preview--xxxx.lovable.app"
                  className="text-xs"
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={async () => {
                    await supabase.from("game_settings").update({ beta_preview_url: gameSettings.beta_preview_url } as any).eq("id", "00000000-0000-0000-0000-000000000001");
                    toast.success("Beta preview URL saved!");
                  }}>Save URL</Button>
                  <Button size="sm" variant="destructive" onClick={async () => {
                    setGameSettings(prev => ({ ...prev, beta_preview_url: null }));
                    await supabase.from("game_settings").update({ beta_preview_url: null } as any).eq("id", "00000000-0000-0000-0000-000000000001");
                    toast.success("Beta preview URL cleared");
                  }}>Clear</Button>
                </div>
                {gameSettings.beta_preview_url && (
                  <div className="border border-border rounded-lg p-2">
                    <p className="text-[10px] text-muted-foreground mb-1">Current URL:</p>
                    <p className="text-xs text-primary break-all">{gameSettings.beta_preview_url}</p>
                  </div>
                )}
              </Card>
            </TabsContent>

            {/* Math Problems Tab */}
            <TabsContent value="mathproblems" className="mt-0">
              <MathProblemsPanel />
            </TabsContent>

            {/* Admin Abuse Tab */}
            <TabsContent value="abuse" className="mt-0 space-y-4">
              <Card className="p-4 space-y-4 border-rainbow bg-gradient-to-r from-red-500/10 via-yellow-500/10 to-blue-500/10">
                <h3 className="font-semibold flex items-center gap-2 text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-yellow-500 to-blue-500">
                  <Zap className="w-5 h-5 text-yellow-500" />
                  Ultimate Rainbow Mode
                </h3>
                <p className="text-sm text-muted-foreground">
                  Activates rainbow effects on EVERYTHING - UI, skins, enemies, background. Pure chaos!
                </p>
                <div className="space-y-3">
                  <div>
                    <Label>Duration (minutes)</Label>
                    <Input
                      type="number"
                      value={abuseDuration}
                      onChange={(e) => setAbuseDuration(e.target.value)}
                      min="1"
                      max="60"
                    />
                  </div>
                  <Button
                    onClick={() => activateAbuse("ultimate", parseInt(abuseDuration))}
                    className="w-full gap-2 bg-gradient-to-r from-red-500 via-yellow-500 to-blue-500 hover:from-red-600 hover:via-yellow-600 hover:to-blue-600"
                  >
                    <Zap className="w-4 h-4" />
                    Activate Ultimate Mode
                  </Button>
                </div>
              </Card>

              {/* Birthday Mode */}
              <Card className="p-4 space-y-4 border-pink-500/30 bg-gradient-to-r from-pink-500/10 to-purple-500/10">
                <h3 className="font-semibold flex items-center gap-2 text-pink-400">
                  <Cake className="w-5 h-5" />
                  Birthday Mode
                </h3>
                <p className="text-sm text-muted-foreground">
                  Celebrate with confetti, balloons, and birthday effects everywhere!
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    onClick={() => activateAbuse("birthday", 5)}
                    size="sm"
                    className="bg-pink-500 hover:bg-pink-600"
                  >
                    5 min
                  </Button>
                  <Button
                    onClick={() => activateAbuse("birthday", 15)}
                    size="sm"
                    className="bg-pink-500 hover:bg-pink-600"
                  >
                    15 min
                  </Button>
                  <Button
                    onClick={() => activateAbuse("birthday", 60)}
                    size="sm"
                    className="bg-pink-500 hover:bg-pink-600"
                  >
                    1 hour
                  </Button>
                </div>
              </Card>

              {/* Godmode for All */}
              <Card className="p-4 space-y-4 border-green-500/30 bg-green-500/10">
                <h3 className="font-semibold flex items-center gap-2 text-green-400">
                  <Shield className="w-5 h-5" />
                  Godmode for All
                </h3>
                <p className="text-sm text-muted-foreground">
                  Grant invincibility to all players temporarily.
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    onClick={() => activateAbuse("godmode_all", 5)}
                    size="sm"
                    variant="outline"
                    className="border-green-500 text-green-400"
                  >
                    5 min
                  </Button>
                  <Button
                    onClick={() => activateAbuse("godmode_all", 15)}
                    size="sm"
                    variant="outline"
                    className="border-green-500 text-green-400"
                  >
                    15 min
                  </Button>
                  <Button
                    onClick={() => activateAbuse("godmode_all", 30)}
                    size="sm"
                    variant="outline"
                    className="border-green-500 text-green-400"
                  >
                    30 min
                  </Button>
                </div>
              </Card>

              {/* Double Coins */}
              <Card className="p-4 space-y-4 border-yellow-500/30 bg-yellow-500/10">
                <h3 className="font-semibold flex items-center gap-2 text-yellow-400">
                  <Coins className="w-5 h-5" />
                  Double Coins Event
                </h3>
                <p className="text-sm text-muted-foreground">
                  All players earn double coins from matches!
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    onClick={() => activateAbuse("double_coins", 30)}
                    size="sm"
                    variant="outline"
                    className="border-yellow-500 text-yellow-400"
                  >
                    30 min
                  </Button>
                  <Button
                    onClick={() => activateAbuse("double_coins", 60)}
                    size="sm"
                    variant="outline"
                    className="border-yellow-500 text-yellow-400"
                  >
                    1 hour
                  </Button>
                  <Button
                    onClick={() => activateAbuse("double_coins", 120)}
                    size="sm"
                    variant="outline"
                    className="border-yellow-500 text-yellow-400"
                  >
                    2 hours
                  </Button>
                </div>
              </Card>

              {/* 100x Score */}
              <Card className="p-4 space-y-4 border-purple-500/30 bg-purple-500/10">
                <h3 className="font-semibold flex items-center gap-2 text-purple-400">
                  <Zap className="w-5 h-5" />
                  100x Score Event
                </h3>
                <p className="text-sm text-muted-foreground">
                  All players earn 100x score from every match!
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    onClick={() => activateAbuse("score_100x", 30)}
                    size="sm"
                    variant="outline"
                    className="border-purple-500 text-purple-400"
                  >
                    30 min
                  </Button>
                  <Button
                    onClick={() => activateAbuse("score_100x", 60)}
                    size="sm"
                    variant="outline"
                    className="border-purple-500 text-purple-400"
                  >
                    1 hour
                  </Button>
                  <Button
                    onClick={() => activateAbuse("score_100x", 120)}
                    size="sm"
                    variant="outline"
                    className="border-purple-500 text-purple-400"
                  >
                    2 hours
                  </Button>
                </div>
              </Card>

              {/* Scheduled Events */}
              <Card className="p-4 space-y-4">
                <h3 className="font-semibold">Schedule Events</h3>
                <AbuseSchedulePanel userId={userId} />
              </Card>

              {/* Disable All */}
              <Card className="p-4 space-y-4 border-destructive/30">
                <h3 className="font-semibold flex items-center gap-2 text-destructive">
                  <Shield className="w-5 h-5" />
                  Disable All Abuse Events
                </h3>
                <Button
                  onClick={disableAllAbuse}
                  variant="destructive"
                  className="w-full gap-2"
                >
                  <Zap className="w-4 h-4" />
                  Disable All Events
                </Button>
              </Card>
            </TabsContent>

            {/* Weapon Editor Tab */}
            <TabsContent value="weapons" className="mt-0">
              <WeaponEditorPanel />
            </TabsContent>

            {/* Class Codes Tab */}
            <TabsContent value="classes" className="mt-0">
              <ClassCodePanel />
            </TabsContent>

            {/* Pre-Made Updates Tab */}
            <TabsContent value="updates" className="mt-0">
              <PreMadeUpdatesPanel />
            </TabsContent>

            {/* Aimbot Tab */}
            <TabsContent value="aimbot" className="mt-0 space-y-4">
              <Card className="p-4 space-y-4 border-destructive/30 bg-destructive/5">
                <h3 className="font-semibold flex items-center gap-2">
                  <Crosshair className="w-5 h-5 text-destructive" />
                  Owner Aimbot (F9)
                </h3>
                <p className="text-sm text-muted-foreground">
                  Press <span className="font-mono text-primary">F9</span> during any game mode (2D or 3D) to toggle the aimbot. 
                  The AI will automatically aim at the nearest enemy and fire for you.
                </p>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <Crosshair className="w-4 h-4 text-destructive" />
                    <span>Auto-aims at nearest enemy (2D &amp; 3D)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-primary" />
                    <span>Auto-fires when locked on</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-accent" />
                    <span>Owner-only feature (not visible to other players)</span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground border-t border-border pt-2">
                  This feature is exclusive to owners and cannot be activated by admins or moderators.
                </p>
              </Card>
            </TabsContent>

            {/* Anti-Cheat Tab */}
            <TabsContent value="anticheat" className="mt-0 space-y-4">
              <AntiCheatEditor />
            </TabsContent>
            <TabsContent value="sus" className="mt-0"><SusPanel /></TabsContent>

            {/* AI Auto-Play Tab */}
            <TabsContent value="aiplay" className="mt-0 space-y-4">
              <Card className="p-4 space-y-4 border-primary/30 bg-primary/5">
                <h3 className="font-semibold flex items-center gap-2">
                  <Bot className="w-5 h-5 text-primary" />
                  AI Auto-Play
                </h3>
                <p className="text-sm text-muted-foreground">
                  Describe what you want to achieve and the AI will play for you for 5 minutes, 
                  earning score, kills, and currency across different game modes.
                </p>

                <div className="space-y-3">
                  <div>
                    <Label>Your Goal</Label>
                    <Textarea
                      value={aiGoal}
                      onChange={(e) => setAiGoal(e.target.value)}
                      placeholder="e.g. Get me to 10,000 score, focus on boss mode and zombie mode..."
                      disabled={aiPlaying}
                      className="min-h-[80px]"
                    />
                  </div>

                  <div className="flex gap-2">
                    {!aiPlaying ? (
                      <Button onClick={startAiPlay} className="gap-2">
                        <Play className="w-4 h-4" />
                        Start AI Auto-Play (5 min)
                      </Button>
                    ) : (
                      <Button onClick={stopAiPlay} variant="destructive" className="gap-2">
                        <Square className="w-4 h-4" />
                        Stop AI
                      </Button>
                    )}
                  </div>

                  {aiPlaying && (
                    <div className="flex items-center gap-2 text-sm font-mono text-primary">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Time remaining: {Math.floor(aiTimeLeft / 60)}:{(aiTimeLeft % 60).toString().padStart(2, '0')}
                    </div>
                  )}

                  {/* Current action indicator */}
                  {aiPlaying && aiCurrentAction && (
                    <div className="rounded-lg border border-primary/30 bg-primary/10 p-3 text-sm font-mono text-primary animate-pulse">
                      {aiCurrentAction}
                    </div>
                  )}

                  {/* Activity Log */}
                  {aiLog.length > 0 && (
                    <div className="bg-secondary/50 rounded-lg p-3 max-h-[200px] overflow-y-auto" ref={(el) => { if (el) el.scrollTop = el.scrollHeight; }}>
                      <h4 className="text-xs font-semibold text-muted-foreground mb-2">📊 Activity Log</h4>
                      {aiLog.map((log, i) => (
                        <p key={i} className={`text-xs font-mono py-0.5 ${
                          log.startsWith('✅') ? 'text-green-400' :
                          log.startsWith('❌') ? 'text-red-400' :
                          log.startsWith('⚠️') ? 'text-yellow-400' :
                          log.startsWith('🎮') || log.startsWith('🏅') ? 'text-blue-400' :
                          log.startsWith('💰') || log.startsWith('🎉') ? 'text-amber-400' :
                          log.startsWith('📝') || log.startsWith('💌') ? 'text-purple-400' :
                          log.startsWith('🛒') || log.startsWith('🎨') ? 'text-cyan-400' :
                          log.startsWith('🌐') || log.startsWith('🎒') ? 'text-emerald-400' :
                          'text-foreground/80'
                        }`}>{log}</p>
                      ))}
                    </div>
                  )}
                </div>

                <p className="text-xs text-muted-foreground border-t border-border pt-2">
                  This feature is exclusive to owners. Score and currency are added to your account in real-time.
                </p>
              </Card>
            </TabsContent>

            {/* Custom Gamemodes Approval Tab */}
            <TabsContent value="gamemodes" className="mt-0 space-y-4">
              <Card className="p-4 space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Gamepad2 className="w-5 h-5 text-primary" />
                  Custom Gamemode Submissions
                </h3>
                <p className="text-sm text-muted-foreground">Review and approve user-created gamemodes.</p>
              </Card>

              {pendingGamemodes.length === 0 ? (
                <Card className="p-8 text-center text-muted-foreground">
                  <Gamepad2 className="w-10 h-10 mx-auto mb-2 opacity-40" />
                  <p>No custom gamemodes submitted yet</p>
                </Card>
              ) : (
                <div className="space-y-3">
                  {pendingGamemodes.map(gm => (
                    <Card key={gm.id} className="p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-semibold">{gm.name}</h4>
                          <p className="text-xs text-muted-foreground">by {gm.creator_username} • /custom/{gm.slug}</p>
                        </div>
                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                          gm.status === "pending" ? "bg-yellow-500/20 text-yellow-400" :
                          gm.status === "approved" ? "bg-green-500/20 text-green-400" :
                          "bg-red-500/20 text-red-400"
                        }`}>{gm.status}</span>
                      </div>
                      {gm.description && <p className="text-sm text-muted-foreground">{gm.description}</p>}
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="bg-secondary rounded p-2">
                          <span className="text-muted-foreground">Player HP</span>
                          <div className="font-bold">{gm.player_health}</div>
                        </div>
                        <div className="bg-secondary rounded p-2">
                          <span className="text-muted-foreground">Enemy HP</span>
                          <div className="font-bold">{gm.enemy_health}</div>
                        </div>
                        <div className="bg-secondary rounded p-2">
                          <span className="text-muted-foreground">Max Enemies</span>
                          <div className="font-bold">{gm.max_enemies}</div>
                        </div>
                        <div className="bg-secondary rounded p-2">
                          <span className="text-muted-foreground">Weapons</span>
                          <div className="font-bold">{gm.allowed_weapons?.length || 0}</div>
                        </div>
                        <div className="bg-secondary rounded p-2">
                          <span className="text-muted-foreground">Speed</span>
                          <div className="font-bold">{gm.player_speed_mult}x / {gm.enemy_speed_mult}x</div>
                        </div>
                        <div className="bg-secondary rounded p-2">
                          <span className="text-muted-foreground">Score Mult</span>
                          <div className="font-bold">{gm.score_multiplier}x</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded" style={{ background: `linear-gradient(${gm.bg_color_top}, ${gm.bg_color_bottom})` }} />
                        <div className="w-6 h-6 rounded" style={{ backgroundColor: gm.enemy_color }} />
                        <span className="text-xs text-muted-foreground ml-1">BG + Enemy color</span>
                      </div>
                      <div className="flex gap-2">
                        {gm.status === "pending" && (
                          <>
                            <Button size="sm" onClick={() => reviewGamemode(gm.id, true)} className="gap-1">
                              <Check className="w-3 h-3" /> Approve
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => reviewGamemode(gm.id, false)} className="gap-1">
                              <XIcon className="w-3 h-3" /> Reject
                            </Button>
                          </>
                        )}
                        {gm.status === "approved" && (
                          <Button size="sm" variant="outline" onClick={() => reviewGamemode(gm.id, false)} className="gap-1">
                            <XIcon className="w-3 h-3" /> Revoke
                          </Button>
                        )}
                        <Button size="sm" variant="destructive" onClick={() => deleteGamemode(gm.id)} className="gap-1">
                          <X className="w-3 h-3" /> Delete
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Background Tab */}
            <TabsContent value="background" className="mt-0 space-y-4">
              <Card className="p-4 space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Image className="w-4 h-4" /> Lobby Background
                </h3>
                <p className="text-sm text-muted-foreground">Choose a preset or upload a custom image.</p>
                
                {/* Upload custom image */}
                <div className="space-y-2">
                  <Label>Upload Custom Background (PNG, JPG, WEBP, GIF)</Label>
                  <Input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 5 * 1024 * 1024) {
                        toast.error("File too large (max 5MB)");
                        return;
                      }
                      const ext = file.name.split('.').pop();
                      const fileName = `lobby-bg-${Date.now()}.${ext}`;
                      toast.loading("Uploading background...");
                      const { error: uploadError } = await supabase.storage
                        .from("lobby-backgrounds")
                        .upload(fileName, file, { upsert: true });
                      if (uploadError) {
                        toast.dismiss();
                        toast.error("Upload failed: " + uploadError.message);
                        return;
                      }
                      const { data: urlData } = supabase.storage
                        .from("lobby-backgrounds")
                        .getPublicUrl(fileName);
                      const imageUrl = urlData.publicUrl;
                      await supabase.from("game_settings").update({ lobby_background: imageUrl } as any).eq("id", "00000000-0000-0000-0000-000000000001");
                      setGameSettings(prev => ({ ...prev, lobby_background: imageUrl }));
                      toast.dismiss();
                      toast.success("Custom background uploaded!");
                    }}
                  />
                  {gameSettings.lobby_background.startsWith("http") && (
                    <div className="mt-2 rounded-lg overflow-hidden border border-primary/50">
                      <img src={gameSettings.lobby_background} alt="Current background" className="w-full h-24 object-cover" />
                      <p className="text-xs text-center text-primary p-1">Current custom background</p>
                    </div>
                  )}
                </div>

                {/* Preset backgrounds */}
                <Label>Or choose a preset</Label>
                <div className="grid grid-cols-3 gap-3">
                  {["default", "sunset", "forest", "ocean", "volcano", "space", "neon", "arctic", "desert"].map(bg => (
                    <button
                      key={bg}
                      onClick={async () => {
                        await supabase.from("game_settings").update({ lobby_background: bg } as any).eq("id", "00000000-0000-0000-0000-000000000001");
                        setGameSettings(prev => ({ ...prev, lobby_background: bg }));
                        toast.success(`Background changed to ${bg}`);
                      }}
                      className={`p-3 rounded-lg border text-sm font-medium capitalize transition-all ${
                        gameSettings.lobby_background === bg
                          ? "border-primary bg-primary/20 text-primary"
                          : "border-border bg-secondary/30 hover:border-primary/50"
                      }`}
                    >
                      {bg}
                    </button>
                  ))}
                </div>
              </Card>
            </TabsContent>

            {/* Feature Locks Tab */}
            <TabsContent value="feature-locks" className="mt-0 space-y-4">
              <Card className="p-4 space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Lock className="w-4 h-4" /> Feature Locks
                </h3>
                <p className="text-xs text-muted-foreground">
                  Set the minimum role required to access each feature. Users below the required role will see a locked indicator.
                </p>

                {/* Add new lock */}
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <Label className="text-xs">Key</Label>
                    <Input value={newLockKey} onChange={e => setNewLockKey(e.target.value)} placeholder="e.g. mode_ctf" className="h-8 text-xs" />
                  </div>
                  <div className="flex-1">
                    <Label className="text-xs">Label</Label>
                    <Input value={newLockLabel} onChange={e => setNewLockLabel(e.target.value)} placeholder="e.g. CTF Mode" className="h-8 text-xs" />
                  </div>
                  <div className="w-28">
                    <Label className="text-xs">Min Role</Label>
                    <Select value={newLockRole} onValueChange={setNewLockRole}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                       <SelectContent>
                        <SelectItem value="user">User</SelectItem>
                        <SelectItem value="beta_tester">Beta Tester</SelectItem>
                        <SelectItem value="moderator">Moderator</SelectItem>
                        <SelectItem value="teacher">Teacher</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                        <SelectItem value="owner">Owner</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button size="sm" className="h-8" onClick={addFeatureLock}>Add</Button>
                </div>

                {/* Existing locks */}
                <ScrollArea className="h-[350px]">
                  <div className="space-y-2 pr-2">
                    {featureLocks.map((lock: any) => (
                      <div key={lock.feature_key} className="flex items-center gap-2 p-2 rounded-lg bg-secondary/30">
                        <div className="flex-1">
                          <span className="text-sm font-medium">{lock.label}</span>
                          <span className="text-xs text-muted-foreground ml-2">({lock.feature_key})</span>
                        </div>
                        <Select value={lock.min_role} onValueChange={(val) => updateFeatureLock(lock.feature_key, val)}>
                          <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
                           <SelectContent>
                             <SelectItem value="user">User</SelectItem>
                             <SelectItem value="beta_tester">Beta Tester</SelectItem>
                             <SelectItem value="moderator">Moderator</SelectItem>
                             <SelectItem value="teacher">Teacher</SelectItem>
                             <SelectItem value="admin">Admin</SelectItem>
                             <SelectItem value="owner">Owner</SelectItem>
                           </SelectContent>
                        </Select>
                        <Button size="sm" variant="destructive" className="h-7 w-7 p-0" onClick={() => deleteFeatureLock(lock.feature_key)}>
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                    {featureLocks.length === 0 && (
                      <p className="text-center text-muted-foreground text-sm py-4">No feature locks configured</p>
                    )}
                  </div>
                </ScrollArea>
              </Card>
            </TabsContent>

            {/* Live Players Tab */}
            <TabsContent value="live-players" className="mt-0 space-y-4">
              <Card className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Eye className="w-4 h-4" />
                    Live Players
                  </h3>
                  <Button size="sm" variant="outline" onClick={loadActivePlayers}>
                    Refresh
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  See who is playing what mode right now. Click "Join" to jump into their session — even solo modes.
                </p>
                <ScrollArea className="h-[400px]">
                  <div className="space-y-2 pr-2">
                    {activePlayers.length === 0 && (
                      <p className="text-center text-muted-foreground text-sm py-8">No players online right now</p>
                    )}
                    {activePlayers.map((p: any) => (
                      <div key={p.id} className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center relative">
                            <Users className="w-4 h-4 text-primary" />
                            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-green-500 border-2 border-background" />
                          </div>
                          <div>
                            <p className="font-medium text-sm flex items-center gap-2">
                              {p.username}
                              <span className="text-[10px] bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded">ONLINE</span>
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Playing: <span className="text-primary font-semibold">{p.mode?.toUpperCase() || "LOBBY"}</span>
                            </p>
                            {p.ip_address && (
                              <p className="text-xs text-muted-foreground">
                                IP: <span className="font-mono text-orange-400">{p.ip_address}</span>
                              </p>
                            )}
                            {p.room_code && (
                              <p className="text-xs text-muted-foreground">
                                Party: <span className="font-mono text-amber-400">{p.room_code}</span>
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="destructive"
                            className="gap-1 text-xs"
                            onClick={() => {
                              const playerIP = p.ip_address || "";
                              setBanIP(playerIP);
                              setBanReason(`Banned from Live Players - ${p.username} was playing ${p.mode}`);
                              setActiveTab("ipban");
                              if (playerIP) {
                                toast.info(`IP ${playerIP} auto-filled for ${p.username}`);
                              } else {
                                toast.warning(`No IP found for ${p.username} — fill it manually`);
                              }
                            }}
                          >
                            <Ban className="w-3 h-3" /> Ban IP
                          </Button>
                          <Button
                            size="sm"
                            className="gap-1"
                            onClick={() => {
                              const playerMode = (p.mode || "solo") as GameMode;
                              const playerRoom = p.room_code || null;
                              if (onJoinPlayer) {
                                onJoinPlayer(playerMode, playerRoom || `owner-join-${Date.now()}`);
                                onClose();
                                toast.success(`Joining ${p.username}'s ${playerMode!.toUpperCase()} session!`);
                              }
                            }}
                          >
                            <Play className="w-3 h-3" /> Join
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </Card>
            </TabsContent>

            <TabsContent value="session-monitor" className="mt-0 space-y-4">
              <AdminLiveView />
            </TabsContent>

            <TabsContent value="macros" className="mt-0 space-y-4">
              <MacrosPanel />
            </TabsContent>
            <TabsContent value="ai-manager" className="mt-0 space-y-4">
              <AIManagerTab />
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

// AI Manager tab — owner types a plain-text command; it runs through the
// admin-ai edge function (which already has full DB read/write tool access)
// and the request+response are persisted to public.ai_manager_log so the
// owner has an audit trail of every AI action.
const AIManagerTab = () => {
  const [command, setCommand] = useState("");
  const [running, setRunning] = useState(false);
  const [logs, setLogs] = useState<Array<{ id: string; command: string; response: string | null; created_at: string }>>([]);

  const loadLogs = async () => {
    const { data } = await supabase.functions.invoke("secondary-store", { body: { action: "ai_log_list" } });
    if ((data as any)?.logs) setLogs((data as any).logs);
  };

  useEffect(() => { loadLogs(); }, []);

  const run = async () => {
    const text = command.trim();
    if (!text) { toast.error("Enter a command"); return; }
    setRunning(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data, error } = await supabase.functions.invoke("admin-ai", {
        body: { message: text, conversationHistory: [] },
      });
      if (error) throw error;
      const response: string = (data as any)?.response ?? "(no response)";

      await supabase.functions.invoke("secondary-store", {
        body: { action: "ai_log_insert", command: text, response },
      });

      toast.success("AI Manager: command executed");
      setCommand("");
      loadLogs();
    } catch (err: any) {
      toast.error(err?.message || "AI Manager failed");
    } finally {
      setRunning(false);
    }
  };

  const [migrating, setMigrating] = useState(false);
  const migrate = async () => {
    setMigrating(true);
    try {
      let total = 0;
      for (let i = 0; i < 1000; i++) {
        const { data, error } = await supabase.functions.invoke("secondary-store", { body: { action: "migrate" } });
        if (error) {
          // Show the real error text from the function instead of the generic status message.
          let detail = error.message;
          try {
            const ctx = (error as any).context;
            if (ctx && typeof ctx.json === "function") {
              const b = await ctx.json();
              detail = b?.error || b?.message || detail;
            }
          } catch { /* keep generic message */ }
          throw new Error(detail);
        }
        if ((data as any)?.error) throw new Error((data as any).error);
        const m = (data as any).moved ?? {};
        total += (m.session_recordings ?? 0) + (m.ai_manager_log ?? 0);
        if ((data as any).done) break;
      }
      toast.success(`Transfer complete: ${total} rows moved to the secondary database`);
      loadLogs();
    } catch (err: any) {
      toast.error(err?.message || "Transfer failed");
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div className="space-y-3">
      <Card className="p-4 space-y-2">
        <h3 className="font-semibold">Secondary Database Transfer</h3>
        <p className="text-xs text-muted-foreground">
          Moves all session recordings and AI Manager logs to the secondary database. Safe to re-run.
        </p>
        <Button onClick={migrate} disabled={migrating} size="sm">
          {migrating ? "Transferring..." : "Transfer to secondary database"}
        </Button>
      </Card>
      <Card className="p-4 space-y-3">
        <h3 className="font-semibold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" /> AI Game Manager
        </h3>
        <p className="text-xs text-muted-foreground">
          Plain-text commands. The AI can read/write any table — ban a user, reply to an appeal,
          warn/timeout a player from chat, grant admin abuse, post broadcasts, and more. Actions run
          on-demand and are logged below.
        </p>
        <Textarea
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          placeholder='e.g. "Warn any player from chat that used a slur in the last hour", or "Give johndoe godmode for 5 minutes", or "Reply to the newest ban appeal with a polite denial"'
          rows={3}
        />
        <Button onClick={run} disabled={running} className="gap-2">
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {running ? "Running…" : "Run AI Command"}
        </Button>
      </Card>

      <Card className="p-3">
        <h4 className="font-semibold text-sm mb-2">Recent AI Manager actions</h4>
        {logs.length === 0 && <p className="text-xs text-muted-foreground">No commands run yet.</p>}
        <div className="space-y-2 max-h-[420px] overflow-y-auto">
          {logs.map((l) => (
            <div key={l.id} className="text-xs bg-secondary/30 rounded p-2 space-y-1">
              <div className="text-muted-foreground">{new Date(l.created_at).toLocaleString()}</div>
              <div><span className="font-semibold text-primary">→</span> {l.command}</div>
              <div className="whitespace-pre-wrap"><span className="font-semibold text-accent">AI:</span> {l.response || "(no response)"}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
