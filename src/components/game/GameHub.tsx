import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  User,
  Store,
  MessageCircle,
  Sparkles,
  Utensils,
  Gamepad2,
  Palette,
  Gift,
  Coins,
  Trophy,
  Settings,
  FlaskConical,
  Mail,
  Globe,
  Ticket,
  CalendarDays,
  Backpack,
  Package,
  Crown,
  Shield,
  LogOut,
  GraduationCap,
  Users,
  Lock as LockIcon,
  Gavel,
  ScrollText,
  Award,
  Hammer,
  Film,
  UserPlus,
  MoreHorizontal,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PotionsArea } from "./PotionsArea";
import { OPEN_POTIONS_EVENT } from "@/lib/potionsLaunch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type MenuItem = { key: string; icon: any; label: string; onClick: () => void; badge?: number; lockKey?: string };
const RECENT_MENU_KEY = "foodfps_hub_recent_menu";
import { supabase } from "@/integrations/supabase/client";
import { useFeatureLocks } from "@/hooks/useFeatureLocks";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { GameMode } from "@/pages/Index";

interface GameHubProps {
  username: string;
  onModeSelect: (mode: GameMode, roomCode?: string, timedMinutes?: number) => void;
  soloDisabled?: boolean | undefined;
  bossDisabled?: boolean | undefined;
  isClassMode?: boolean | undefined;
  unreadMessages: number;
  unreadUpdates: number;
  isAdmin: boolean;
  isFakeAdmin?: boolean | undefined;
  isFakeOwner?: boolean | undefined;
  isOwner: boolean;
  isTeacher: boolean;
  isModerator: boolean;
  isBetaTester: boolean;
  isCreator?: boolean | undefined;
  onShowCreatorPanel?: () => void;
  onShowMessages: () => void;
  onShowUpdates: () => void;
  onShowSocial: () => void;
  onShowSkinsShop: () => void;
  onShowLeaderboard: () => void;
  onShowDailyRewards: () => void;
  onShowBetaPanel: () => void;
  onShowSettings: () => void;
  onShowGlobalChat: () => void;
  onShowRedeemCodes: () => void;
  onShowEventSchedule: () => void;
  onShowFoodPass: () => void;
  onShowProfile: () => void;
  onShowRanked: () => void;
  onShowInventory?: () => void;
  onShowItemShop?: () => void;
  onShowGamemodeCreator?: () => void;
  onShowMysteryBox?: () => void;
  onShowEggShop?: () => void;
  onShowPetInventory?: () => void;
  onShowQuests?: () => void;
  onShowClips?: () => void;
  onShowFriends?: () => void;
  onShowAdminPanel: () => void;
  onShowOwnerPanel: () => void;
  onShowTeacherPanel: () => void;
  onShowModPanel: () => void;
  onShowParty?: () => void;
  partyCode?: string | null | undefined;
  partyMemberCount?: number | undefined;
  onLogout: () => void;
}

const LOBBY_BACKGROUNDS: Record<string, string> = {
  default: "radial-gradient(circle at top, hsl(222 60% 20%), hsl(222 47% 13%) 55%)",
  sunset: "linear-gradient(135deg, #1a1a2e 0%, #16213e 30%, #0f3460 60%, #e94560 100%)",
  forest: "linear-gradient(135deg, #0b3d0b 0%, #1a472a 40%, #2d6a4f 70%, #40916c 100%)",
  ocean: "linear-gradient(135deg, #0a1628 0%, #0d2137 30%, #134e6f 60%, #1a936f 100%)",
  volcano: "linear-gradient(135deg, #1a0000 0%, #3d0000 30%, #8b0000 60%, #ff4500 100%)",
  space: "linear-gradient(135deg, #000011 0%, #0a0a2e 30%, #1a0533 60%, #2d1b69 100%)",
  neon: "linear-gradient(135deg, #0d0221 0%, #150734 30%, #0a4c95 50%, #00ff88 100%)",
  arctic: "linear-gradient(135deg, #0c1445 0%, #1a3a5c 30%, #4a90b8 60%, #a8d8ea 100%)",
  desert: "linear-gradient(135deg, #1a0e05 0%, #3d2b1f 30%, #8b6914 60%, #d4a574 100%)",
};

const HALL_OF_FAME = [
  {
    name: "D3F4ULT",
    bio: "Full coder and manager of the intire website",
    owner: true,
  },
  {
    name: "AMIR",
    bio: "Best friend of the owner and helps with coding the site",
    owner: true,
  },
  {
    name: "marpsl",
    bio: "Designer",
    owner: false,
  },
  {
    name: "hello",
    bio: "Tester",
    owner: false,
  },
  {
    name: "noodlenibbler1000",
    bio: "Weapon creator",
    owner: true,
  },
  {
    name: "sigmaboy",
    bio: "Mod and tester",
    owner: false,
  },
] as const;

export const GameHub = ({
  username,
  onModeSelect,
  soloDisabled,
  bossDisabled,
  isClassMode,
  unreadMessages,
  unreadUpdates,
  isAdmin,
  isFakeAdmin,
  isFakeOwner,
  isOwner,
  isTeacher,
  isModerator,
  isBetaTester,
  onShowMessages,
  onShowUpdates,
  onShowSocial,
  onShowSkinsShop,
  onShowLeaderboard,
  onShowDailyRewards,
  onShowBetaPanel,
  onShowSettings,
  onShowGlobalChat,
  onShowRedeemCodes,
  onShowEventSchedule,
  onShowFoodPass,
  onShowProfile,
  onShowRanked,
  onShowInventory,
  onShowItemShop,
  onShowGamemodeCreator,
  onShowMysteryBox,
  onShowEggShop,
  onShowPetInventory,
  onShowQuests,
  onShowClips,
  onShowFriends,
  onShowAdminPanel,
  onShowOwnerPanel,
  onShowTeacherPanel,
  onShowModPanel,
  isCreator,
  onShowCreatorPanel,
  onLogout,
  onShowParty,
  partyCode,
  partyMemberCount,
}: GameHubProps) => {
  const [lobbyBg, setLobbyBg] = useState("default");
  const [currencies, setCurrencies] = useState({ coins: 0, gems: 0, gold: 0 });
  const [showModeSelector, setShowModeSelector] = useState(false);
  const [showHallOfFame, setShowHallOfFame] = useState(false);
  const [showPotions, setShowPotions] = useState(false);
  useEffect(() => {
    const open = () => setShowPotions(true);
    window.addEventListener(OPEN_POTIONS_EVENT, open);
    return () => window.removeEventListener(OPEN_POTIONS_EVENT, open);
  }, []);
  const { isLocked } = useFeatureLocks();

  // Determine user's role string for feature lock checks
  const userRole = isOwner
    ? "owner"
    : isAdmin
      ? "admin"
      : isModerator
        ? "moderator"
        : isTeacher
          ? "teacher"
          : isBetaTester
            ? "beta_tester"
            : "user";

  const guardFeature = (featureKey: string, action: () => void) => {
    if (isLocked(featureKey, userRole)) {
      toast.error("🔒 This feature is tempararly closed.");
      return;
    }
    action();
  };

  // ── "⋯" menu: every bottom-row shortcut, minus anything feature-locked for this rank ──
  const menuItems: MenuItem[] = ([
    { key: "messages", icon: Mail, label: "Messages", onClick: onShowMessages, badge: unreadMessages > 0 ? unreadMessages : undefined, lockKey: "messages" },
    { key: "leaderboard", icon: Trophy, label: "Leaderboard", onClick: onShowLeaderboard, lockKey: "leaderboard" },
    { key: "redeem", icon: Ticket, label: "Redeem", onClick: onShowRedeemCodes, lockKey: "redeem_codes" },
    { key: "events", icon: CalendarDays, label: "Events", onClick: onShowEventSchedule, lockKey: "events" },
    onShowGamemodeCreator && { key: "create", icon: Gamepad2, label: "Create", onClick: onShowGamemodeCreator, lockKey: "gamemode_creator" },
    onShowMysteryBox && { key: "mystery", icon: Package, label: "Mystery", onClick: onShowMysteryBox, lockKey: "mystery_box" },
    onShowEggShop && { key: "eggs", icon: Package, label: "Eggs", onClick: onShowEggShop },
    onShowPetInventory && { key: "pets", icon: Backpack, label: "Pets", onClick: onShowPetInventory },
    onShowQuests && { key: "quests", icon: ScrollText, label: "Quests", onClick: onShowQuests },
    onShowClips && { key: "clips", icon: Film, label: "Clips", onClick: onShowClips },
    onShowFriends && { key: "friends", icon: UserPlus, label: "Friends", onClick: onShowFriends },
    { key: "dashboard", icon: LayoutDashboard, label: "My Stats", onClick: () => { window.location.href = "/dashboard"; } },
    { key: "halloffame", icon: Award, label: "Hall of Fame", onClick: () => setShowHallOfFame(true) },
    (isBetaTester || isModerator || isAdmin || isOwner) && { key: "beta", icon: FlaskConical, label: "Beta", onClick: onShowBetaPanel, lockKey: "beta_panel" },
    { key: "settings", icon: Settings, label: "Settings", onClick: onShowSettings },
    (isOwner || isFakeOwner) && { key: "owner", icon: Crown, label: "Owner", onClick: onShowOwnerPanel },
    (isAdmin || isOwner || isFakeAdmin) && { key: "admin", icon: Shield, label: "Admin", onClick: onShowAdminPanel },
    (isModerator || isAdmin || isOwner) && { key: "mod", icon: Gavel, label: "Mod", onClick: onShowModPanel },
    (isCreator || isAdmin || isOwner) && onShowCreatorPanel && { key: "creator", icon: Hammer, label: "Creator", onClick: onShowCreatorPanel },
    isTeacher && { key: "teacher", icon: GraduationCap, label: "Teacher", onClick: onShowTeacherPanel },
    { key: "logout", icon: LogOut, label: "Logout", onClick: onLogout },
  ].filter(Boolean) as MenuItem[]).filter((m) => !m.lockKey || !isLocked(m.lockKey, userRole));

  const [menuOpen, setMenuOpen] = useState(false);
  const [recentMenu, setRecentMenu] = useState<string[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(RECENT_MENU_KEY) || "[]");
      return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 2) : [];
    } catch {
      return [];
    }
  });
  const openMenuItem = (m: MenuItem) => {
    setMenuOpen(false);
    if (m.key !== "logout") {
      setRecentMenu((cur) => {
        const next = [m.key, ...cur.filter((k) => k !== m.key)].slice(0, 2);
        localStorage.setItem(RECENT_MENU_KEY, JSON.stringify(next));
        return next;
      });
    }
    m.onClick();
  };

  useEffect(() => {
    loadLobbyBackground();
    loadCurrencies();
    const refresh = () => { void loadCurrencies(); };
    window.addEventListener("currency-updated", refresh);
    return () => window.removeEventListener("currency-updated", refresh);
  }, []);

  const loadLobbyBackground = async () => {
    const { data } = await supabase.from("game_settings").select("lobby_background").limit(1).single();
    if (data && (data as any).lobby_background) {
      setLobbyBg((data as any).lobby_background);
    }
  };

  const loadCurrencies = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from("player_currencies")
      .select("coins, gems, gold")
      .eq("user_id", user.id)
      .maybeSingle();
    if (data) setCurrencies(data);
  };

  const isCustomImage = lobbyBg.startsWith("http");
  const bgStyle = isCustomImage ? "transparent" : LOBBY_BACKGROUNDS[lobbyBg] || LOBBY_BACKGROUNDS["default"]!;

  if (isClassMode) {
    return null; // Class mode uses its own selector
  }

  return (
    <div
      className="foodfps-hub-redesign fixed inset-0 z-10 flex flex-col"
      style={{
        background: bgStyle,
        ...(isCustomImage
          ? {
              backgroundImage: `url(${lobbyBg})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundRepeat: "no-repeat",
            }
          : {}),
      }}
    >
      {/* Top bar: brand, profile, currencies and settings */}
      <header className="foodfps-hub-topbar flex items-center justify-between gap-4 px-5 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/20 border border-primary/40">
            <Gamepad2 className="h-6 w-6 text-primary" />
          </div>
          <div className="min-w-0">
            <div className="text-xl font-black tracking-tight text-white">FoodFPS</div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-white/50">Game hub</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={onShowProfile} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-white transition hover:bg-white/15">
            <User className="h-5 w-5" />
            <span className="text-sm font-bold">{username}</span>
          </button>
          <div className="hidden sm:flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-3 py-2 backdrop-blur-sm">
            <span className="text-sm font-bold text-yellow-400"><Coins className="mr-1 inline h-4 w-4" />{currencies.coins.toLocaleString()}</span>
            <span className="text-sm font-bold text-purple-300">💎 {currencies.gems.toLocaleString()}</span>
            <span className="text-sm font-bold text-amber-300">🪙 {currencies.gold.toLocaleString()}</span>
          </div>
          <button onClick={onShowMessages} aria-label="Messages" className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20">
            <Mail className="h-5 w-5" />
            {unreadMessages > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold">{unreadMessages > 99 ? "99+" : unreadMessages}</span>}
          </button>
          <button onClick={onShowSettings} aria-label="Settings" className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20">
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main dashboard: navigation, play area and social panel */}
      <main className="foodfps-hub-main grid min-h-0 flex-1 grid-cols-1 gap-4 px-5 py-3 lg:grid-cols-[210px_minmax(0,1fr)_230px]">
        <aside className="foodfps-hub-sidebar flex flex-col gap-2 rounded-2xl border border-white/10 bg-black/20 p-3 backdrop-blur-md">
          <div className="px-2 pb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-white/45">Navigation</div>
          <button onClick={() => setShowModeSelector(true)} className="flex items-center gap-3 rounded-xl bg-primary/20 px-3 py-3 text-left text-white ring-1 ring-primary/40 hover:bg-primary/30">
            <Gamepad2 className="h-5 w-5" /><span className="text-sm font-bold">All Game Modes</span>
          </button>
          {[
            { label: "Solo", mode: "solo" as GameMode, disabled: soloDisabled, lockKey: "mode_solo" },
            { label: "Boss", mode: "boss" as GameMode, disabled: bossDisabled, lockKey: "mode_boss" },
            { label: "Ranked", mode: "ranked" as GameMode, lockKey: "mode_ranked" },
            { label: "Survival", mode: "survival" as GameMode, lockKey: "mode_survival" },
            { label: "Shooter1", mode: "shooter1" as GameMode, lockKey: "mode_shooter1" },
          ].filter((q) => !isLocked(q.lockKey, userRole)).map((q) => (
            <button key={q.label} disabled={q.disabled} onClick={() => !q.disabled && onModeSelect(q.mode)} className="flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-white/75 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40">
              <span>{q.label}</span><span className="text-white/30">›</span>
            </button>
          ))}
          <div className="my-1 border-t border-white/10" />
          <button onClick={onShowLeaderboard} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/75 hover:bg-white/10"><Trophy className="h-4 w-4" />Leaderboard</button>
          {onShowQuests && <button onClick={onShowQuests} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/75 hover:bg-white/10"><ScrollText className="h-4 w-4" />Quests</button>}
          {onShowInventory && <button onClick={onShowInventory} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/75 hover:bg-white/10"><Backpack className="h-4 w-4" />Inventory</button>}
        </aside>

        <section className="foodfps-hub-play flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/15 px-5 py-8 text-center backdrop-blur-sm">
          <div className="mb-3 rounded-2xl border border-primary/30 bg-primary/10 p-4"><Gamepad2 className="h-10 w-10 text-primary" /></div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.28em] text-primary/90">Ready when you are</p>
          <h1 className="text-5xl font-black tracking-tight text-white drop-shadow-[0_0_28px_rgba(255,200,50,0.25)] sm:text-6xl">PLAY</h1>
          <p className="mt-3 text-sm text-white/55">Welcome back, <span className="font-semibold text-white">{username}</span>. Choose a mode and jump in.</p>
          <button onClick={() => setShowModeSelector(true)} className="mt-7 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-primary to-amber-500 px-12 py-5 text-xl font-black text-primary-foreground shadow-[0_12px_40px_rgba(245,158,11,0.22)] transition hover:scale-[1.04] hover:shadow-[0_16px_50px_rgba(245,158,11,0.32)] active:scale-[0.98]">
            <Gamepad2 className="h-7 w-7" /> PLAY NOW
          </button>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {["solo", "boss", "ranked", "survival"].map((mode) => {
              const item = mode === "solo" ? { label: "Solo", disabled: soloDisabled } : mode === "boss" ? { label: "Boss", disabled: bossDisabled } : { label: mode[0].toUpperCase() + mode.slice(1), disabled: false };
              return !isLocked(`mode_${mode}`, userRole) ? <button key={mode} disabled={item.disabled} onClick={() => !item.disabled && onModeSelect(mode as GameMode)} className="rounded-lg border border-white/10 bg-white/10 px-4 py-2 text-xs font-semibold text-white/80 transition hover:bg-white/20 disabled:opacity-40">{item.label}</button> : null;
            })}
          </div>
        </section>

        <aside className="foodfps-hub-social flex flex-col gap-2 rounded-2xl border border-white/10 bg-black/20 p-3 backdrop-blur-md">
          <div className="px-2 pb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-white/45">Community</div>
          <HubButton icon={UserPlus} label="Friends" sublabel="Your people" onClick={onShowFriends || onShowSocial} className="bg-indigo-600/70 hover:bg-indigo-500/80" />
          <HubButton icon={MessageCircle} label="Social" sublabel="Chat & posts" onClick={() => guardFeature("social", onShowSocial)} className="bg-yellow-600/70 hover:bg-yellow-500/80" badge={unreadMessages > 0 ? unreadMessages : undefined} locked={isLocked("social", userRole)} />
          <HubButton icon={Users} label="Party" sublabel={partyCode ? `Code: ${partyCode}` : "Team up"} onClick={() => guardFeature("party", onShowParty || (() => {}))} className="bg-indigo-600/70 hover:bg-indigo-500/80" badge={partyMemberCount && partyMemberCount > 1 ? partyMemberCount : undefined} locked={!onShowParty || isLocked("party", userRole)} />
          <HubButton icon={Globe} label="Global Chat" sublabel="Talk to everyone" onClick={() => guardFeature("global_chat", onShowGlobalChat)} className="bg-sky-700/70 hover:bg-sky-600/80" locked={isLocked("global_chat", userRole)} />
          <button onClick={onShowUpdates} className="relative mt-2 flex items-center gap-3 rounded-xl border border-purple-400/20 bg-purple-600/20 px-4 py-3 text-left text-white hover:bg-purple-600/30">
            <Sparkles className="h-5 w-5" /><span className="text-sm font-bold">Updates</span>
            {unreadUpdates > 0 && <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold">{unreadUpdates > 99 ? "99+" : unreadUpdates}</span>}
          </button>
        </aside>
      </main>

      {/* Bottom shortcuts: shops, rewards, quests and recent tools */}
      <PotionsArea open={showPotions} onClose={() => setShowPotions(false)} />
      <footer className="foodfps-hub-bottom flex flex-wrap items-center justify-center gap-2 border-t border-white/10 bg-black/20 px-4 py-3 backdrop-blur-md">
        <HubButton icon={Store} label="Item Shop" sublabel="Browse items" onClick={() => guardFeature("item_shop", onShowItemShop || (() => {}))} className="bg-emerald-600/70 hover:bg-emerald-500/80" locked={isLocked("item_shop", userRole)} />
        <HubButton icon={Palette} label="Skin Shop" sublabel="Customize" onClick={() => guardFeature("skin_shop", onShowSkinsShop)} className="bg-slate-700/80 hover:bg-slate-600/90" locked={isLocked("skin_shop", userRole)} />
        <HubButton icon={Gift} label="Daily Rewards" sublabel="Claim now" onClick={() => guardFeature("daily_rewards", onShowDailyRewards)} className="bg-cyan-700/70 hover:bg-cyan-600/80" locked={isLocked("daily_rewards", userRole)} />
        {onShowFoodPass && !isLocked("food_pass", userRole) && <HubButton icon={Ticket} label="Food Pass" sublabel="Season rewards" onClick={() => guardFeature("food_pass", onShowFoodPass)} className="bg-orange-600/70 hover:bg-orange-500/80" />}
        <Button onClick={() => setShowPotions(true)} className="h-auto rounded-xl px-4 py-3"><FlaskConical className="mr-2 h-4 w-4" />Potions <span className="ml-1 text-[10px]">NEW</span></Button>
        {recentMenu.map((key) => menuItems.find((m) => m.key === key)).filter((m): m is MenuItem => Boolean(m)).map((m) => <SmallButton key={m.key} icon={m.icon} label={m.label} badge={m.badge} onClick={() => openMenuItem(m)} />)}
        <Popover open={menuOpen} onOpenChange={setMenuOpen}>
          <PopoverTrigger asChild><button aria-label="More shortcuts" className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"><MoreHorizontal className="h-5 w-5" /></button></PopoverTrigger>
          <PopoverContent side="left" align="end" sideOffset={10} className="w-56 max-h-[min(75vh,620px)] overflow-y-auto p-2"><div className="mb-2 px-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Quick menu</div><div className="flex flex-col gap-1">{menuItems.map((m) => { const Icon = m.icon; return <button key={m.key} onClick={() => openMenuItem(m)} className="relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-foreground transition-colors hover:bg-secondary"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10"><Icon className="h-4 w-4" /></span><span className="text-sm font-semibold">{m.label}</span>{m.badge ? <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">{m.badge}</span> : null}</button>; })}</div></PopoverContent>
        </Popover>
        <Dialog open={showHallOfFame} onOpenChange={setShowHallOfFame}>
          <DialogContent className="sm:max-w-lg max-h-[80vh] flex flex-col"><DialogHeader><DialogTitle className="flex items-center gap-2"><Award className="h-5 w-5 text-yellow-400" />Hall of Fame</DialogTitle></DialogHeader><ScrollArea className="flex-1 pr-3"><div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{HALL_OF_FAME.map((member) => <div key={member.name} className="relative rounded-lg border border-border bg-card p-3" onClick={(e) => { if (member.name === "D3F4ULT" && e.shiftKey) window.dispatchEvent(new Event("openworld-secret-prompt")); }}>{member.owner && <Crown className="absolute -right-2 -top-2 h-4 w-4 text-yellow-400" />}<p className="text-sm font-bold">{member.name}</p><p className="text-xs text-muted-foreground">{member.bio}</p></div>)}</div></ScrollArea></DialogContent>
        </Dialog>
      </footer>

      {/* Mode Selector Modal */}
      {showModeSelector && (
        <ModeOverlay
          onClose={() => setShowModeSelector(false)}
          onModeSelect={(mode) => {
            const lockKey = `mode_${mode}`;
            if (isLocked(lockKey, userRole)) {
              toast.error("🔒 This mode is locked for your role.");
              return;
            }
            setShowModeSelector(false);
            onModeSelect(mode);
          }}
          soloDisabled={soloDisabled}
          bossDisabled={bossDisabled}
          isLocked={(mode) => isLocked(`mode_${mode}`, userRole)}
        />
      )}
    </div>
  );
};

// Hub button component
const HubButton = ({
  icon: Icon,
  label,
  sublabel,
  onClick,
  className,
  badge,
  locked,
}: {
  icon: any;
  label: string;
  sublabel: string;
  onClick: () => void;
  className: string;
  badge?: number | undefined;
  locked?: boolean | undefined;
}) => locked ? null : (
  <button
    onClick={onClick}
    className={`relative flex items-center gap-3 px-4 py-3 rounded-xl text-white transition-all hover:scale-105 shadow-lg backdrop-blur-sm min-w-[140px] ${className}`}
  >
    <Icon className="w-5 h-5 flex-shrink-0" />
    <div className="text-left">
      <div className="text-sm font-bold">{label}</div>
      <div className="text-[10px] opacity-80">{sublabel}</div>
    </div>
    {badge ? (
      <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] w-5 h-5 rounded-full flex items-center justify-center font-bold">
        {badge}
      </span>
    ) : null}
  </button>
);

// Small bottom button
const SmallButton = ({
  icon: Icon,
  label,
  onClick,
  badge,
  locked,
}: {
  icon: any;
  label: string;
  onClick: () => void;
  badge?: number | undefined;
  locked?: boolean | undefined;
}) => locked ? null : (
  <button
    onClick={onClick}
    className="relative flex flex-col items-center gap-1 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all hover:scale-105 backdrop-blur-sm"
  >
    <Icon className="w-4 h-4" />
    <span className="text-[10px] font-medium">{label}</span>
    {badge ? (
      <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
        {badge}
      </span>
    ) : null}
  </button>
);

// Mode selection overlay
import {
  Biohazard,
  Bot,
  Circle,
  Crosshair,
  Dumbbell,
  Flag,
  FlipHorizontal,
  Gauge,
  Ghost,
  Heart,
  Mountain,
  Orbit,
  Skull,
  Snowflake,
  Swords,
  Target,
  UserCheck,
  Users as UsersIcon,
  Zap,
  Droplets,
  Shuffle,
  Star,
  Box,
  HeartPulse,
  Bomb,
  Lock,
  X,
} from "lucide-react";

interface ModeOverlayProps {
  onClose: () => void;
  onModeSelect: (mode: GameMode) => void;
  soloDisabled?: boolean | undefined;
  bossDisabled?: boolean | undefined;
  isLocked?: (mode: string) => boolean;
}

const ALL_MODES = [
  {
    mode: "solo" as GameMode,
    title: "Solo",
    desc: "Endless waves",
    icon: User,
    color: "bg-primary/30 border-primary/50",
    disabledBy: "solo",
  },
  {
    mode: "boss" as GameMode,
    title: "Boss",
    desc: "Fight bosses",
    icon: Skull,
    color: "bg-red-500/30 border-red-500/50",
    disabledBy: "boss",
  },
  {
    mode: "ranked" as GameMode,
    title: "Ranked",
    desc: "7 waves, ranks",
    icon: Swords,
    color: "bg-amber-500/30 border-amber-500/50",
  },
  {
    mode: "survival" as GameMode,
    title: "Survival",
    desc: "Wave-based",
    icon: Heart,
    color: "bg-orange-500/30 border-orange-500/50",
  },
  {
    mode: "zombie" as GameMode,
    title: "Zombie",
    desc: "Horde mode",
    icon: Biohazard,
    color: "bg-emerald-500/30 border-emerald-500/50",
  },
  {
    mode: "arena" as GameMode,
    title: "Arena",
    desc: "25-kill win",
    icon: Target,
    color: "bg-red-500/30 border-red-500/50",
  },
  {
    mode: "ctf" as GameMode,
    title: "CTF",
    desc: "Capture 3 flags",
    icon: Flag,
    color: "bg-cyan-500/30 border-cyan-500/50",
  },
  {
    mode: "koth" as GameMode,
    title: "King of Hill",
    desc: "Hold the zone",
    icon: Mountain,
    color: "bg-amber-600/30 border-amber-600/50",
  },
  {
    mode: "gungame" as GameMode,
    title: "Gun Game",
    desc: "Cycle weapons",
    icon: Crosshair,
    color: "bg-yellow-500/30 border-yellow-500/50",
  },
  {
    mode: "vip" as GameMode,
    title: "Protect VIP",
    desc: "Guard the VIP",
    icon: UserCheck,
    color: "bg-blue-500/30 border-blue-500/50",
  },
  {
    mode: "lms" as GameMode,
    title: "Last Man",
    desc: "No respawns",
    icon: Zap,
    color: "bg-rose-500/30 border-rose-500/50",
  },
  {
    mode: "dodgeball" as GameMode,
    title: "Dodgeball",
    desc: "Dodge & throw",
    icon: Circle,
    color: "bg-lime-500/30 border-lime-500/50",
  },
  {
    mode: "basketball" as GameMode,
    title: "Basketball",
    desc: "Shoot hoops",
    icon: Circle,
    color: "bg-orange-500/30 border-orange-500/50",
  },
  {
    mode: "payload" as GameMode,
    title: "Payload",
    desc: "Escort cargo",
    icon: Box,
    color: "bg-purple-500/30 border-purple-500/50",
  },
  {
    mode: "sniper" as GameMode,
    title: "Sniper Elite",
    desc: "Sniper only",
    icon: Crosshair,
    color: "bg-teal-500/30 border-teal-500/50",
  },
  {
    mode: "tag" as GameMode,
    title: "Tag",
    desc: "Don't be IT",
    icon: UsersIcon,
    color: "bg-yellow-500/30 border-yellow-500/50",
  },
  {
    mode: "bounty" as GameMode,
    title: "Bounty",
    desc: "Hunt targets",
    icon: Coins,
    color: "bg-amber-500/30 border-amber-500/50",
  },
  {
    mode: "demolition" as GameMode,
    title: "Demolition",
    desc: "Plant bombs",
    icon: Bomb,
    color: "bg-red-600/30 border-red-600/50",
  },
  {
    mode: "medic" as GameMode,
    title: "Medic",
    desc: "Save allies",
    icon: HeartPulse,
    color: "bg-cyan-500/30 border-cyan-500/50",
  },
  {
    mode: "youvsme" as GameMode,
    title: "You vs Me",
    desc: "1v1 AI duel",
    icon: Bot,
    color: "bg-accent/30 border-accent/50",
  },
  {
    mode: "school" as GameMode,
    title: "School",
    desc: "Elemental powers",
    icon: GraduationCap,
    color: "bg-green-500/30 border-green-500/50",
  },
  {
    mode: "infection" as GameMode,
    title: "Infection",
    desc: "Survive infected",
    icon: Shield,
    color: "bg-purple-500/30 border-purple-500/50",
  },
  {
    mode: "blitz" as GameMode,
    title: "Blitz Rush",
    desc: "Fast short bursts",
    icon: Gauge,
    color: "bg-indigo-500/30 border-indigo-500/50",
  },
  {
    mode: "juggernaut" as GameMode,
    title: "Juggernaut",
    desc: "Tank build",
    icon: Crown,
    color: "bg-amber-500/30 border-amber-500/50",
  },
  {
    mode: "stealth" as GameMode,
    title: "Stealth Ops",
    desc: "Low profile",
    icon: Ghost,
    color: "bg-violet-500/30 border-violet-500/50",
  },
  {
    mode: "mirror" as GameMode,
    title: "Mirror Match",
    desc: "Mirrored controls",
    icon: FlipHorizontal,
    color: "bg-sky-500/30 border-sky-500/50",
  },
  {
    mode: "lowgrav" as GameMode,
    title: "Low Gravity",
    desc: "Floaty movement",
    icon: Orbit,
    color: "bg-fuchsia-500/30 border-fuchsia-500/50",
  },
  {
    mode: "chaos" as GameMode,
    title: "Chaos",
    desc: "Unpredictable",
    icon: Sparkles,
    color: "bg-pink-500/30 border-pink-500/50",
  },
  {
    mode: "headhunter" as GameMode,
    title: "Headhunter",
    desc: "Precision bonus",
    icon: Crosshair,
    color: "bg-red-600/30 border-red-600/50",
  },
  {
    mode: "vampire" as GameMode,
    title: "Vampire",
    desc: "Drain health",
    icon: Droplets,
    color: "bg-rose-600/30 border-rose-600/50",
  },
  {
    mode: "frostbite" as GameMode,
    title: "Frostbite",
    desc: "Slow enemies",
    icon: Snowflake,
    color: "bg-blue-300/30 border-blue-300/50",
  },
  {
    mode: "titan" as GameMode,
    title: "Titan Arena",
    desc: "Big units",
    icon: Dumbbell,
    color: "bg-slate-500/30 border-slate-500/50",
  },
  {
    mode: "quickplay" as GameMode,
    title: "Quick Play",
    desc: "Team vs Team",
    icon: UsersIcon,
    color: "bg-teal-500/30 border-teal-500/50",
  },
  {
    mode: "og" as GameMode,
    title: "OG Mode",
    desc: "Classic top-down",
    icon: Gamepad2,
    color: "bg-amber-500/30 border-amber-500/50",
  },
];

const ModeOverlay = ({
  onClose,
  onModeSelect,
  soloDisabled,
  bossDisabled,
  isLocked: checkLocked,
}: ModeOverlayProps) => {
  const [search, setSearch] = useState("");
  const filtered = ALL_MODES.filter(
    (m) => !search || `${m.title} ${m.desc}`.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-card/95 backdrop-blur-md rounded-2xl border border-border shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="text-2xl font-bold text-foreground">Select Game Mode</h2>
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search modes..."
              className="px-3 py-1.5 rounded-lg bg-secondary border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-primary"
            />
            <button
              onClick={() => {
                const available = ALL_MODES.filter(
                  (m) => !(m.disabledBy === "solo" && soloDisabled) && !(m.disabledBy === "boss" && bossDisabled),
                );
                const pick = available[Math.floor(Math.random() * available.length)]!;
                onModeSelect(pick.mode);
              }}
              className="px-3 py-1.5 rounded-lg bg-accent/20 text-accent hover:bg-accent/30 text-sm font-medium flex items-center gap-1"
            >
              <Shuffle className="w-4 h-4" /> Random
            </button>
            <button onClick={onClose} className="p-1 rounded-lg hover:bg-secondary text-muted-foreground">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
            {filtered.map((m) => {
              const Icon = m.icon;
              const settingsDisabled =
                (m.disabledBy === "solo" && soloDisabled) || (m.disabledBy === "boss" && bossDisabled);
              const locked = checkLocked?.(m.mode as string) ?? false;
              const disabled = settingsDisabled || locked;
              return (
                <button
                  key={m.mode}
                  onClick={() => !disabled && onModeSelect(m.mode)}
                  disabled={disabled}
                  className={`p-3 rounded-xl border backdrop-blur-sm text-left transition-all ${
                    disabled
                      ? "opacity-40 cursor-not-allowed bg-secondary/30 border-border"
                      : `${m.color} hover:scale-105 cursor-pointer`
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Icon className="w-5 h-5 text-foreground" />
                    {(settingsDisabled || locked) && <Lock className="w-3 h-3 text-muted-foreground" />}
                  </div>
                  <div className="text-sm font-bold text-foreground">{m.title}</div>
                  <div className="text-[10px] text-muted-foreground">{locked ? "🔒 Locked" : m.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const LOBBY_BACKGROUND_OPTIONS = Object.keys(LOBBY_BACKGROUNDS);
