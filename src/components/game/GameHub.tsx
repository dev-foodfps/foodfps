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
      {/* Top Row: Profile (blue) | Title | Updates (purple) */}
      <div className="flex items-start justify-between p-4">
        {/* Profile - Blue */}
        <button
          onClick={onShowProfile}
          className="flex items-center gap-2 px-4 py-3 rounded-xl bg-blue-600/80 hover:bg-blue-500/90 text-white transition-all hover:scale-105 shadow-lg backdrop-blur-sm"
        >
          <User className="w-5 h-5" />
          <div className="text-left">
            <div className="text-sm font-bold">{username}</div>
            <div className="text-[10px] opacity-80">View Profile</div>
          </div>
        </button>

        {/* Currency - Gray */}
        <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-gray-700/70 backdrop-blur-sm shadow-lg">
          <div className="flex items-center gap-1 text-yellow-400">
            <Coins className="w-4 h-4" />
            <span className="text-sm font-bold">{currencies.coins.toLocaleString()}</span>
          </div>
          <div className="w-px h-5 bg-gray-500" />
          <div className="flex items-center gap-1 text-purple-400">
            <span className="text-sm">💎</span>
            <span className="text-sm font-bold">{currencies.gems.toLocaleString()}</span>
          </div>
          <div className="w-px h-5 bg-gray-500" />
          <div className="flex items-center gap-1 text-amber-400">
            <span className="text-sm">🪙</span>
            <span className="text-sm font-bold">{currencies.gold.toLocaleString()}</span>
          </div>
        </div>

        {/* Updates - Purple */}
        <button
          onClick={onShowUpdates}
          className="relative flex items-center gap-2 px-4 py-3 rounded-xl bg-purple-600/80 hover:bg-purple-500/90 text-white transition-all hover:scale-105 shadow-lg backdrop-blur-sm"
        >
          {unreadUpdates > 0 && (
            <span className="absolute -top-2 -right-2 min-w-[1.25rem] h-5 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shadow-md">
              {unreadUpdates > 99 ? "99+" : unreadUpdates}
            </span>
          )}
          <Sparkles className="w-5 h-5" />
          <div className="text-left">
            <div className="text-sm font-bold">Updates</div>
            <div className="text-[10px] opacity-80">What's New</div>
          </div>
        </button>
      </div>

      {/* Middle Row: Left panels | Center | Right panels */}
      <div className="flex-1 flex items-center justify-between px-4">
        {/* Left Side: Shop (green), Skin Shop (black) */}
        <div className="flex flex-col gap-3">
          <HubButton
            icon={Store}
            label="Item Shop"
            sublabel="Buy Items"
            onClick={() => guardFeature("item_shop", onShowItemShop || (() => {}))}
            className="bg-green-600/80 hover:bg-green-500/90"
            locked={isLocked("item_shop", userRole)}
          />
          <HubButton
            icon={Palette}
            label="Skin Shop"
            sublabel="Customize"
            onClick={() => guardFeature("skin_shop", onShowSkinsShop)}
            className="bg-gray-900/80 hover:bg-gray-800/90 border border-gray-600/50"
            locked={isLocked("skin_shop", userRole)}
          />
          {onShowInventory && (
            <HubButton
              icon={Backpack}
              label="Inventory"
              sublabel="Your Items"
              onClick={() => guardFeature("inventory", onShowInventory)}
              className="bg-gray-700/70 hover:bg-gray-600/80"
              locked={isLocked("inventory", userRole)}
            />
          )}
          <Button
            onClick={() => setShowPotions(true)}
            className="relative h-auto min-w-[140px] justify-start gap-3 rounded-lg px-4 py-3 shadow-lg ring-2 ring-primary ring-offset-2 ring-offset-background"
          >
            <FlaskConical className="h-5 w-5 shrink-0" />
            <span className="flex flex-col items-start leading-tight"><span className="text-sm font-bold">Potions</span><span className="text-xs font-semibold opacity-90">Out now!</span></span>
            <span className="absolute -right-2 -top-2 animate-bounce rounded-full bg-destructive px-2 py-0.5 text-xs font-black text-destructive-foreground motion-reduce:animate-none">NEW</span>
          </Button>
        </div>

        {/* Center: Title + Play button */}
        <div className="flex flex-col items-center gap-4 mt-12">
          <h1 className="text-6xl font-extrabold tracking-tight text-white drop-shadow-[0_0_30px_rgba(255,200,50,0.5)]">
            Food FPS
          </h1>
          <p className="text-white/60 text-sm">
            Welcome, <span className="text-primary font-semibold">{username}</span>
          </p>

          <button
            onClick={() => setShowModeSelector(true)}
            className="mt-2 px-10 py-4 rounded-2xl bg-gradient-to-r from-primary to-amber-500 text-primary-foreground font-bold text-xl shadow-[0_0_30px_rgba(255,180,50,0.4)] hover:shadow-[0_0_50px_rgba(255,180,50,0.6)] hover:scale-110 transition-all active:scale-95"
          >
            <div className="flex items-center gap-3">
              <Gamepad2 className="w-7 h-7" />
              PLAY
            </div>
          </button>

          {/* Quick mode buttons below */}
          <div className="flex gap-2 mt-2">
            {[
              { label: "Solo", mode: "solo" as GameMode, disabled: soloDisabled, lockKey: "mode_solo" },
              { label: "Boss", mode: "boss" as GameMode, disabled: bossDisabled, lockKey: "mode_boss" },
              { label: "Ranked", mode: "ranked" as GameMode, lockKey: "mode_ranked" },
              { label: "Survival", mode: "survival" as GameMode, lockKey: "mode_survival" },
            ].filter((q) => !isLocked(q.lockKey, userRole)).map((q) => {
              const locked = false;
              return (
                <button
                  key={q.label}
                  onClick={() => {
                    if (locked) {
                      toast.error("🔒 This mode is locked for your role.");
                      return;
                    }
                    if (!q.disabled) onModeSelect(q.mode);
                  }}
                  disabled={q.disabled}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-white/90 transition-all flex items-center gap-1 ${
                    q.disabled || locked
                      ? "opacity-40 cursor-not-allowed bg-white/10"
                      : "bg-white/15 hover:bg-white/25 hover:scale-105"
                  }`}
                >
                  {locked && <LockIcon className="w-3 h-3" />}
                  {q.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Side: Social (yellow), Daily Rewards (cyan) */}
        <div className="flex flex-col gap-3">
          <HubButton
            icon={MessageCircle}
            label="Social"
            sublabel="Chat & Posts"
            onClick={() => guardFeature("social", onShowSocial)}
            className="bg-yellow-600/80 hover:bg-yellow-500/90"
            badge={unreadMessages > 0 ? unreadMessages : undefined}
            locked={isLocked("social", userRole)}
          />
          <HubButton
            icon={Gift}
            label="Daily Rewards"
            sublabel="Claim Now"
            onClick={() => guardFeature("daily_rewards", onShowDailyRewards)}
            className="bg-cyan-600/80 hover:bg-cyan-500/90"
            locked={isLocked("daily_rewards", userRole)}
          />
          <HubButton
            icon={Globe}
            label="Global Chat"
            sublabel="Talk to all"
            onClick={() => guardFeature("global_chat", onShowGlobalChat)}
            className="bg-yellow-700/70 hover:bg-yellow-600/80"
            locked={isLocked("global_chat", userRole)}
          />
          {onShowParty && (
            <HubButton
              icon={Users}
              label="Party"
              sublabel={partyCode ? `Code: ${partyCode}` : "Team up"}
              onClick={() => guardFeature("party", onShowParty)}
              className="bg-indigo-600/80 hover:bg-indigo-500/90"
              badge={partyMemberCount && partyMemberCount > 1 ? partyMemberCount : undefined}
              locked={isLocked("party", userRole)}
            />
          )}
          {!isLocked("mode_shooter1", userRole) && (
            <Button
              onClick={() => guardFeature("mode_shooter1", () => onModeSelect("shooter1"))}
              className="h-auto min-w-[140px] justify-start gap-3 rounded-xl px-4 py-3 shadow-lg"
            >
              <Crosshair className="h-5 w-5 shrink-0" />
              <span className="text-sm font-bold">Shooter1</span>
            </Button>
          )}
        </div>
      </div>

      {/* Bottom Row: Food Pass, Daily Rewards | last 2 opened, ⋯ menu */}
      <PotionsArea open={showPotions} onClose={() => setShowPotions(false)} />
      <div className="flex flex-col items-center gap-2 p-4">
        <div className="flex items-center gap-3 flex-wrap justify-center">
          {!isLocked("food_pass", userRole) && (
            <button
              onClick={() => guardFeature("food_pass", onShowFoodPass)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600/80 hover:bg-orange-500/90 text-white transition-all hover:scale-105 shadow-lg backdrop-blur-sm"
            >
              <Utensils className="w-4 h-4" />
              <span className="text-sm font-bold">Food Pass</span>
            </button>
          )}
          {!isLocked("daily_rewards", userRole) && (
            <button
              onClick={() => guardFeature("daily_rewards", onShowDailyRewards)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-700/70 hover:bg-cyan-600/80 text-white transition-all hover:scale-105 shadow-lg backdrop-blur-sm"
            >
              <Gift className="w-4 h-4" />
              <span className="text-sm font-bold">Daily Rewards</span>
            </button>
          )}
          <div className="w-px h-8 bg-white/30 mx-1" />
          {recentMenu
            .map((key) => menuItems.find((m) => m.key === key))
            .filter((m): m is MenuItem => Boolean(m))
            .map((m) => (
              <SmallButton key={m.key} icon={m.icon} label={m.label} badge={m.badge} onClick={() => openMenuItem(m)} />
            ))}
          <Popover open={menuOpen} onOpenChange={setMenuOpen}>
            <PopoverTrigger asChild>
              <button
                aria-label="More"
                className="flex items-center justify-center w-11 h-11 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all hover:scale-105 backdrop-blur-sm"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
            </PopoverTrigger>
            <PopoverContent side="top" className="w-80 p-2">
              <div className="grid grid-cols-4 gap-1">
                {menuItems.map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.key}
                      onClick={() => openMenuItem(m)}
                      className="relative flex flex-col items-center gap-1 rounded-md p-2 text-foreground hover:bg-secondary transition-colors"
                    >
                      <Icon className="w-4 h-4" />
                      <span className="text-[10px] font-medium text-center leading-tight">{m.label}</span>
                      {m.badge ? (
                        <span className="absolute top-0 right-0 bg-destructive text-destructive-foreground text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center font-bold">
                          {m.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>
        </div>

        <Dialog open={showHallOfFame} onOpenChange={setShowHallOfFame}>
          <DialogContent className="sm:max-w-lg max-h-[80vh] flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Award className="w-5 h-5 text-yellow-400" />
                Hall of Fame
              </DialogTitle>
            </DialogHeader>
            <ScrollArea className="flex-1 pr-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {HALL_OF_FAME.map((member) => (
                  <div
                    key={member.name}
                    className="relative rounded-lg border border-border bg-card p-3"
                    onClick={(e) => {
                      if (member.name === "D3F4ULT" && e.shiftKey) {
                        window.dispatchEvent(new Event("openworld-secret-prompt"));
                      }
                    }}
                  >
                    {member.owner && <Crown className="absolute -top-2 -right-2 h-4 w-4 text-yellow-400" />}
                    <p className="text-sm font-bold">{member.name}</p>
                    <p className="text-xs text-muted-foreground">{member.bio}</p>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </DialogContent>
        </Dialog>
      </div>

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
