import { liveEffects } from "@/lib/liveEvents";
import { useSusTelemetry } from "@/hooks/useSusTelemetry";
import { MatchPotionBelt } from "@/components/game/MatchPotionBelt";
import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { useLocation, useNavigate } from "@/lib/router-compat";
import { UsernameModal } from "@/components/game/UsernameModal";
import { GameModeSelector } from "@/components/game/GameModeSelector";
import { GameCanvas } from "@/components/game/GameCanvas";
import { PierceAbilityOverlay } from "@/components/game/PierceAbilityOverlay";
import { Game3DSoloMode } from "@/components/game/Game3DSoloMode";
import { BossMode } from "@/components/game/BossMode";
import { RankedMode } from "@/components/game/RankedMode";
import { YouVsMeMode } from "@/components/game/YouVsMeMode";
import { SchoolMode } from "@/components/game/SchoolMode";
import { SurvivalMode } from "@/components/game/SurvivalMode";
import { ZombieMode } from "@/components/game/ZombieMode";
import { ArenaDeathmatch } from "@/components/game/ArenaDeathmatch";
import { InfectionMode } from "@/components/game/InfectionMode";
import { CaptureTheFlagMode } from "@/components/game/CaptureTheFlagMode";
import { KingOfTheHillMode } from "@/components/game/KingOfTheHillMode";
import { GunGameMode } from "@/components/game/GunGameMode";
import { ProtectTheVIPMode } from "@/components/game/ProtectTheVIPMode";
import { LastManStandingMode } from "@/components/game/LastManStandingMode";
import { DodgeballMode } from "@/components/game/DodgeballMode";
import { BasketballMode } from "@/components/game/BasketballMode";
import { PotionsCanvas } from "@/components/game/PotionsCanvas";
import { MaterialCollectButton } from "@/components/game/MaterialCollectButton";
import { PayloadMode } from "@/components/game/PayloadMode";
import { SniperEliteMode } from "@/components/game/SniperEliteMode";
import { TagMode } from "@/components/game/TagMode";
import { BountyHunterMode } from "@/components/game/BountyHunterMode";
import { DemolitionMode } from "@/components/game/DemolitionMode";
import { MedicMode } from "@/components/game/MedicMode";
import { FreezeTagMode } from "@/components/game/FreezeTagMode";
import { BattleRoyaleMode } from "@/components/game/BattleRoyaleMode";
import { TournamentMode } from "@/components/game/TournamentMode";
import { AdminPanel } from "@/components/game/AdminPanel";
import { ModPanel } from "@/components/game/ModPanel";
import { CreatorPanel } from "@/components/game/CreatorPanel";
import { AnimeEventRuntime } from "@/components/game/AnimeEventRuntime";
import { WebsiteDisabled } from "@/components/game/WebsiteDisabled";
import { MessagesPanel } from "@/components/game/MessagesPanel";
import { UpdatesHub } from "@/components/game/UpdatesHub";
import { SocialFeed } from "@/components/game/SocialFeed";
import { BetaTesterPanel } from "@/components/game/BetaTesterPanel";
import { SkinsShop } from "@/components/game/SkinsShop";
import { PublicLeaderboard } from "@/components/game/PublicLeaderboard";
import { DailyRewards } from "@/components/game/DailyRewards";
import { BanModal } from "@/components/game/BanModal";
import { GameHub } from "@/components/game/GameHub";
import { SettingsModal } from "@/components/game/SettingsModal";
import { TeacherPanel } from "@/components/game/TeacherPanel";
import { OwnerPanel } from "@/components/game/OwnerPanel";
import { AdBanner } from "@/components/game/AdBanner";
import { AdSignupModal } from "@/components/game/AdSignupModal";
import { GlobalChatModal } from "@/components/game/GlobalChatModal";
import { PopupAd } from "@/components/game/PopupAd";
import { TutorialModal } from "@/components/game/TutorialModal";
import { FeedbackButton } from "@/components/game/FeedbackButton";
import { RedeemCodeModal } from "@/components/game/RedeemCodeModal";
import { PublicScheduleModal } from "@/components/game/PublicScheduleModal";
import { FoodPassModal } from "@/components/game/FoodPassModal";
import { PlayerProfileModal } from "@/components/game/PlayerProfileModal";
import { InventoryModal } from "@/components/game/InventoryModal";
import { ShopModal } from "@/components/game/ShopModal";
import { ImpersonationBanner } from "@/components/game/ImpersonationBanner";
import { DebugPanel } from "@/components/game/DebugPanel";
import { GamemodeCreator } from "@/components/game/GamemodeCreator";
import { MysteryBoxModal } from "@/components/game/MysteryBoxModal";
import { EggShopModal } from "@/components/game/EggShopModal";
import { PetInventoryModal } from "@/components/game/PetInventoryModal";
import { PetRuntime } from "@/components/game/PetRuntime";
import { QuestsModal } from "@/components/game/QuestsModal";
import { ClipsModal } from "@/components/game/ClipsModal";
import { FriendsModal } from "@/components/game/FriendsModal";
import { ClipRecorder } from "@/components/game/ClipRecorder";
import { QuestRuntime } from "@/components/game/QuestRuntime";
import { PartyModal } from "@/components/game/PartyModal";
import { VoiceChatButton } from "@/components/game/VoiceChatButton";
import { OGMode } from "@/components/game/OGMode";
import { Shooter1Integration } from "@/features/shooter1/Shooter1Integration";
import { DEFAULT_SHOOTER_SETTINGS } from "@/features/shooter1/Shooter1Controls";
import { OpenWorldMode } from "@/components/game/OpenWorldMode";
import { TruckDriverMode } from "@/components/game/TruckDriverMode";
import { SecretOpenWorldUnlock } from "@/components/game/SecretOpenWorldUnlock";
import { useParty } from "@/hooks/useParty";
import { LoginStreakTracker } from "@/components/game/LoginStreakTracker";
import { TermsModal } from "@/components/game/TermsModal";
import { GameModeErrorBoundary } from "@/components/game/GameModeErrorBoundary";
import { useAuth } from "@/hooks/useAuth";
import { useGameStatus } from "@/hooks/useGameStatus";
import { Button } from "@/components/ui/button";
import { Shield, LogOut, GraduationCap, Crown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { applyRainbowToDocument, removeRainbowFromDocument } from "@/utils/rainbowEffect";
import { withTimeout } from "@/lib/authErrors";
import { hasAcceptedCurrentTerms } from "@/lib/termsPolicy";
import { adminPanelAccess, ownerPanelAccess } from "@/lib/adminPanelAccess";
import { FakeAdminPanel } from "@/components/game/FakeAdminPanel";
import { setRecordingMatch } from "@/lib/recordingMatch";
import { isDesktop } from "@/desktop/links";

export type GameMode = "solo" | "3d-solo" | "host" | "join" | "offline" | "boss" | "timed-host" | "timed-join" | "ranked" | "youvsme" | "school" | "survival" | "zombie" | "arena" | "infection" | "ctf" | "koth" | "gungame" | "vip" | "lms" | "dodgeball" | "basketball" | "payload" | "sniper" | "tag" | "bounty" | "demolition" | "medic" | "blitz" | "juggernaut" | "stealth" | "mirror" | "lowgrav" | "chaos" | "headhunter" | "vampire" | "frostbite" | "titan" | "quickplay" | "og" | "freezetag" | "battleroyale" | "tournament" | "openworld" | "shooter1" | "potions" | "survivalnight" | "truckdriver" | null;

const Index = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState<string>("");
  const [gameMode, setGameMode] = useState<GameMode>(null);
  const [shooterSettings, setShooterSettings] = useState(DEFAULT_SHOOTER_SETTINGS);
  const [roomCode, setRoomCode] = useState<string>("");
  const [timedMinutes, setTimedMinutes] = useState<number>(0);
  const [isInGame, setIsInGame] = useState(false);
  const [showUsernameModal, setShowUsernameModal] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isFakeAdmin, setIsFakeAdmin] = useState(false);
  const [isFakeOwner, setIsFakeOwner] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [isTeacher, setIsTeacher] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [isBetaTester, setIsBetaTester] = useState(false);
  const [isCreator, setIsCreator] = useState(false);

  // Each game mode session is one reviewed match recording.
  useEffect(() => { setRecordingMatch(gameMode ?? null); }, [gameMode]);
  useEffect(() => () => setRecordingMatch(null), []);
  // Sync user role to localStorage for components that can't access props
  useEffect(() => {
    const role = isOwner ? "owner" : isAdmin ? "admin" : isModerator ? "moderator" : isTeacher ? "teacher" : isBetaTester ? "beta_tester" : "user";
    localStorage.setItem("foodfps_user_role", role);
  }, [isOwner, isAdmin, isModerator, isTeacher, isBetaTester]);

  // Secret keystroke detection: type these phrases anywhere on the site to open panels
  // $(owner2698) -> owner panel (owners only)
  // $(admin2698) -> admin panel (admins/owners only)
  // $(mod) -> mod panel (mods/admins/owners only)
  useEffect(() => {
    const SECRETS: Array<{ phrase: string; open: () => void }> = [
      { phrase: "$(owner2698)", open: () => { if (isOwner) { setShowOwnerPanel(true); toast.success("Owner panel unlocked"); } } },
      { phrase: "$(admin2698)", open: () => { if (isAdmin || isOwner) { setShowAdminPanel(true); toast.success("Admin panel unlocked"); } } },
      { phrase: "$(mod)", open: () => { if (isModerator || isAdmin || isOwner) { setShowModPanel(true); toast.success("Mod panel unlocked"); } } },
    ];
    const maxLen = Math.max(...SECRETS.map(s => s.phrase.length));
    let buffer = "";
    const handleKey = (e: KeyboardEvent) => {
      // Only single-character keys (ignores Shift, Ctrl, etc.)
      if (e.key.length !== 1) return;
      buffer = (buffer + e.key).slice(-maxLen);
      for (const s of SECRETS) {
        if (buffer.endsWith(s.phrase)) {
          buffer = "";
          s.open();
          break;
        }
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOwner, isAdmin, isModerator]);

  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showOwnerPanel, setShowOwnerPanel] = useState(false);
  
  const [showTeacherPanel, setShowTeacherPanel] = useState(false);
  const [showModPanel, setShowModPanel] = useState(false);
  const [showCreatorPanel, setShowCreatorPanel] = useState(false);
  const [showAdSignup, setShowAdSignup] = useState(false);
  const [showMessages, setShowMessages] = useState(false);
  const [showUpdates, setShowUpdates] = useState(false);
  const [showSocial, setShowSocial] = useState(false);
  const [showBetaPanel, setShowBetaPanel] = useState(false);
  const [showSkinsShop, setShowSkinsShop] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showDailyRewards, setShowDailyRewards] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showGlobalChat, setShowGlobalChat] = useState(false);
  const [showRedeemCodes, setShowRedeemCodes] = useState(false);
  const [showEventSchedule, setShowEventSchedule] = useState(false);
  const [showFoodPass, setShowFoodPass] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [showItemShop, setShowItemShop] = useState(false);
  const [showGamemodeCreator, setShowGamemodeCreator] = useState(false);
  const [showMysteryBox, setShowMysteryBox] = useState(false);
  const [showEggShop, setShowEggShop] = useState(false);
  const [showPetInventory, setShowPetInventory] = useState(false);
  const [showQuests, setShowQuests] = useState(false);
  const [showClips, setShowClips] = useState(false);
  const [showInstallNudge, setShowInstallNudge] = useState(false);
  const [showFriends, setShowFriends] = useState(false);
  const [touchscreenMode, setTouchscreenMode] = useState(false);
  const [showParty, setShowParty] = useState(false);
  const [threeDMode, setThreeDMode] = useState(false);
  const [websiteEnabled, setWebsiteEnabled] = useState(true);
  const [disabledMessage, setDisabledMessage] = useState("");
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [unreadUpdates, setUnreadUpdates] = useState(0);
  const [soloDisabled, setSoloDisabled] = useState(false);
  const [multiplayerDisabled, setMultiplayerDisabled] = useState(false);
  const [bossDisabled, setBossDisabled] = useState(false);
  const [currentSkin, setCurrentSkin] = useState("#FFF3D6");
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialChecked, setTutorialChecked] = useState(false);
  const [equippedPower, setEquippedPower] = useState<string | null>(null);
  const [isClassMode, setIsClassMode] = useState(false);
  const [classCodeId, setClassCodeId] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsChecked, setTermsChecked] = useState(false);
  const [ipBanned, setIpBanned] = useState(false);
  const [ipBanReason, setIpBanReason] = useState("");

  useEffect(() => {
    if (!user) {
      setUnreadUpdates(0);
      return;
    }

    let cancelled = false;
    const storageKey = `foodfps_updates_last_read_at_${user.id}`;

    const loadUnreadUpdates = async () => {
      try {
        const lastReadAt = localStorage.getItem(storageKey) || new Date(0).toISOString();
        const { count, error } = await supabase
          .from("game_updates")
          .select("id", { count: "exact", head: true })
          .eq("is_released", true)
          .gt("released_at", lastReadAt);

        if (error) throw error;
        if (!cancelled) setUnreadUpdates(count ?? 0);
      } catch (error) {
        console.error("Error loading unread updates:", error);
      }
    };

    loadUnreadUpdates();
    const interval = window.setInterval(loadUnreadUpdates, 30000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [user]);

  const handleShowUpdates = () => {
    setShowUpdates(true);
    if (!user) return;
    localStorage.setItem(`foodfps_updates_last_read_at_${user.id}`, new Date().toISOString());
    setUnreadUpdates(0);
  };

  const gameStatus = useGameStatus(user?.id || null);
  const { party, createParty, joinParty, leaveParty, isInParty, partyMembers, partyCode, broadcastMode, startPartyGame, onLeaderStartGame, selectedMode } = useParty(user?.id || "", username);

  // Auto-join a party when redirected from the Owner Panel "Join Party" button.
  // The admin panel stores the 5-digit code in sessionStorage before navigating
  // back to "/", and we consume it once the user + username are ready.
  useEffect(() => {
    if (!user || !username) return;
    const code = sessionStorage.getItem("party_autojoin_code");
    if (!code) return;
    sessionStorage.removeItem("party_autojoin_code");
    const ok = joinParty(code);
    if (ok) {
      setShowParty(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, username]);

  // Idle detection: if no mouse/keyboard/touch for 30s, set offline
  const [isIdle, setIsIdle] = useState(false);
  useEffect(() => {
    if (!user) return;
    let idleTimer: ReturnType<typeof setTimeout>;
    const resetIdle = () => {
      setIsIdle(false);
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => setIsIdle(true), 30000);
    };
    resetIdle();
    window.addEventListener("mousemove", resetIdle);
    window.addEventListener("keydown", resetIdle);
    window.addEventListener("touchstart", resetIdle);
    return () => {
      clearTimeout(idleTimer);
      window.removeEventListener("mousemove", resetIdle);
      window.removeEventListener("keydown", resetIdle);
      window.removeEventListener("touchstart", resetIdle);
    };
  }, [user]);

  // Set profile status to active on mount, offline on unmount or idle
  useEffect(() => {
    if (!user) return;
    const statusValue = isIdle ? "offline" : "active";
    const setStatus = async () => {
      await supabase.from("profiles").update({ status: statusValue as any }).eq("user_id", user.id);
    };
    setStatus();
    const interval = setInterval(setStatus, 30000);
    const setOffline = async () => {
      await supabase.from("profiles").update({ status: "offline" as any }).eq("user_id", user.id);
    };
    window.addEventListener("beforeunload", setOffline);
    return () => {
      clearInterval(interval);
      window.removeEventListener("beforeunload", setOffline);
      setOffline();
    };
  }, [user, isIdle]);

  // Auto-create invisible party code for owner panel tracking
  const [autoPartyCode, setAutoPartyCode] = useState<string | null>(null);
  useEffect(() => {
    if (!gameMode) {
      setAutoPartyCode(null);
      return;
    }
    if (!isInParty) {
      setAutoPartyCode(`auto-${Math.floor(10000 + Math.random() * 90000)}`);
    }
  }, [gameMode, isInParty]);

  // Fetch client IP once on mount
  const [clientIP, setClientIP] = useState<string | null>(null);
  useEffect(() => {
    if (!user) return;
    const fetchIP = async () => {
      try {
        const { data } = await supabase.functions.invoke("get-my-ip");
        if (data?.ip) setClientIP(data.ip);
      } catch {}
    };
    fetchIP();
  }, [user]);

  // Track live player presence in active_players table
  useEffect(() => {
    if (!user || !username) return;

    const trackedMode = gameMode || "lobby";
    const effectiveRoomCode = gameMode ? (isInParty ? partyCode : autoPartyCode) : (isInParty ? partyCode : null);

    const removeActive = async () => {
      await supabase.from("active_players").delete().eq("user_id", user.id);
    };

    if (isIdle) {
      removeActive();
      return;
    }

    const upsertActive = async () => {
      await supabase.from("active_players").upsert({
        user_id: user.id,
        username,
        mode: trackedMode,
        room_code: effectiveRoomCode,
        last_seen: new Date().toISOString(),
        ip_address: clientIP,
      } as any, { onConflict: "user_id" });
    };

    upsertActive();
    const interval = setInterval(upsertActive, 15000);

    return () => clearInterval(interval);
  }, [user, username, gameMode, autoPartyCode, isInParty, partyCode, clientIP, isIdle]);

  // Remove presence only when the signed-in user changes or leaves the page.
  // Mode/IP changes must not delete the freshly-upserted row during their cleanup.
  useEffect(() => {
    if (!user) return;
    const userId = user.id;
    return () => {
      void supabase.from("active_players").delete().eq("user_id", userId);
    };
  }, [user]);

  const validModes = new Set<GameMode>(["solo", "3d-solo", "offline", "boss", "ranked", "youvsme", "school", "survival", "zombie", "arena", "infection", "ctf", "koth", "gungame", "vip", "lms", "dodgeball", "basketball", "payload", "sniper", "tag", "bounty", "demolition", "medic", "blitz", "juggernaut", "stealth", "mirror", "lowgrav", "chaos", "headhunter", "vampire", "frostbite", "titan", "quickplay", "og", "openworld", "tournament", "battleroyale", "freezetag", "shooter1", "potions", "survivalnight", "truckdriver"]);

  const syncUrlForMode = (mode: GameMode) => {
    if (!mode) {
      navigate("/", { replace: true });
      return;
    }
    navigate(`/?mode=${encodeURIComponent(mode)}`, { replace: true });
  };

  useEffect(() => {
    checkWebsiteStatus();
    checkIPBan();
    const savedTouchscreen = localStorage.getItem("foodfps_touchscreen");
    if (savedTouchscreen) setTouchscreenMode(savedTouchscreen === "true");
    const savedSkin = localStorage.getItem("foodfps_skin");
    if (savedSkin) setCurrentSkin(savedSkin);
    const savedPower = localStorage.getItem("equippedPower");
    if (savedPower) setEquippedPower(savedPower);
    const classMode = localStorage.getItem("isClassMode") === "true";
    setIsClassMode(classMode);
    const saved3D = localStorage.getItem("foodfps_3d");
    setThreeDMode(saved3D === "true");
  }, []);

  useEffect(() => {
    if (!threeDMode || !gameMode) return;

    const webglCanvas = document.createElement("canvas");
    const canUseWebGL = !!(
      webglCanvas.getContext("webgl2") ||
      webglCanvas.getContext("webgl") ||
      webglCanvas.getContext("experimental-webgl")
    );

    if (!canUseWebGL) {
      setThreeDMode(false);
      localStorage.setItem("foodfps_3d", "false");
      toast.error("3D mode isn't supported on this device. Switched to 2D mode.");
    }
  }, [threeDMode, gameMode]);

  useEffect(() => {
    if (!gameStatus.websiteEnabled && !isAdmin) { setWebsiteEnabled(false); }
  }, [gameStatus.websiteEnabled, isAdmin]);

  useEffect(() => {
    const hasUltimate = gameStatus.adminAbuseEvents.some(e => e.event_type === "ultimate");
    if (hasUltimate) { applyRainbowToDocument(); } else { removeRainbowFromDocument(); }
    return () => removeRainbowFromDocument();
  }, [gameStatus.adminAbuseEvents]);

  useEffect(() => {
    let fallbackTimer: number | undefined;

    if (loading || checkingStatus || !profileLoaded || !tutorialChecked || !termsChecked) {
      fallbackTimer = window.setTimeout(() => {
        setCheckingStatus(false);
        setProfileLoaded(true);
        setTutorialChecked(true);
        setTermsChecked(true);
        if (user) setTermsAccepted(false);
      }, 9000);
    }

    return () => {
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
    };
  }, [user, loading, checkingStatus, profileLoaded, tutorialChecked, termsChecked]);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      setProfileLoaded(true);
      setTutorialChecked(true);
      setTermsChecked(true);
      navigate("/auth");
      return;
    }

    checkAdminRole(); checkTeacherRole(); checkModeratorRole(); checkBetaTester(); checkCreatorRole(); checkClassMemberStatus(); loadUserProfile(); loadUnreadMessages();
  }, [user, loading, navigate]);


  useSusTelemetry(gameMode, user?.id);

  // Sus reports input patterns without warnings; only verified evidence authorizes bans.

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const modeParam = params.get("mode") as GameMode;
    if (!modeParam || !validModes.has(modeParam)) return;
    if (gameMode !== modeParam) setGameMode(modeParam);
  }, [location.search]);

  // Listen for party leader starting a game (non-leaders get auto-switched)
  useEffect(() => {
    onLeaderStartGame((mode: string) => {
      handleModeSelect(mode as GameMode);
    });
  }, [onLeaderStartGame]);

  const checkClassMemberStatus = async () => {
    if (!user) return;
    try {
      const { data } = await supabase.rpc('is_class_member', { _user_id: user.id });
      if (data === true) {
        setIsClassMode(true); localStorage.setItem("isClassMode", "true");
        const { data: memberData } = await supabase.from("class_members").select("class_code_id").eq("user_id", user.id).limit(1).maybeSingle();
        if (memberData?.class_code_id) setClassCodeId(memberData.class_code_id);
      } else {
        const localClassMode = localStorage.getItem("isClassMode") === "true";
        if (localClassMode && !data) { setIsClassMode(false); setClassCodeId(null); localStorage.removeItem("isClassMode"); localStorage.removeItem("classCode"); }
      }
    } catch (error) { console.error("Error checking class member status:", error); }
  };

  const checkWebsiteStatus = async () => {
    try {
      const { data } = await withTimeout(
        supabase.from("game_settings").select("*").eq("id", "00000000-0000-0000-0000-000000000001").maybeSingle(),
        5000,
        "Website status"
      );
      if (data) {
        setWebsiteEnabled(data.website_enabled); setDisabledMessage(data.disabled_message || "");
        setSoloDisabled((data as any).solo_disabled || false); setMultiplayerDisabled((data as any).multiplayer_disabled || false); setBossDisabled((data as any).boss_disabled || false);
      }
    } catch (error) { console.error("Error checking website status:", error); } finally { setCheckingStatus(false); }
  };

  const checkIPBan = async () => {
    try {
      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`https://${projectId}.supabase.co/functions/v1/check-ip-ban`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
      }).finally(() => window.clearTimeout(timeoutId));
      const data = await res.json();
      if (res.status === 401 || data.banned) {
        setIpBanned(true);
        setIpBanReason(data.reason || "Unauthorized: your IP has been banned.");
      }
    } catch (error) {
      console.error("Error checking IP ban:", error);
    }
  };

  const checkAdminRole = async () => {
    if (!user) return;
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id).in("role", ["admin", "owner", "fake_admin", "fake_owner"]);
    const access = adminPanelAccess(data?.map(r => r.role) || []);
    setIsAdmin(access === "real"); setIsFakeAdmin(access === "fake");
    setIsFakeOwner(ownerPanelAccess(data?.map(r => r.role) || []) === "fake");
    setIsOwner(data?.some(r => r.role === "owner") || false);
  };

  const checkTeacherRole = async () => {
    if (!user) return;
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "teacher").maybeSingle();
    setIsTeacher(!!data);
  };

  const checkModeratorRole = async () => {
    if (!user) return;
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "moderator").maybeSingle();
    setIsModerator(!!data);
  };

  const checkBetaTester = async () => {
    if (!user) return;
    const { data } = await supabase.from("beta_testers").select("id").eq("user_id", user.id).maybeSingle();
    setIsBetaTester(!!data);
  };

  const checkCreatorRole = async () => {
    if (!user) return;
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "creator" as any).maybeSingle();
    setIsCreator(!!data);
  };

  const loadUserProfile = async () => {
    if (!user) { setProfileLoaded(true); setTutorialChecked(true); setTermsChecked(true); return; }
    try {
      const { data } = await withTimeout(
        supabase.from("profiles").select("username, tutorial_completed, terms_accepted, terms_accepted_at").eq("user_id", user.id).maybeSingle(),
        6000,
        "User profile"
      );
      if (data) {
        setUsername(data.username);
        const provider = (user.app_metadata as any)?.provider;
        if (provider && provider !== "email" && !(user.user_metadata as any)?.username_chosen) setShowUsernameModal(true);
        setTermsAccepted(hasAcceptedCurrentTerms(data.terms_accepted, data.terms_accepted_at));
        const tutorialCompletedLocal = localStorage.getItem("foodfps_tutorial_completed") === "true";
        if (!data.tutorial_completed && !tutorialCompletedLocal) setShowTutorial(true);
      } else {
        const emailUsername = user.email?.split("@")[0] || `user_${user.id.slice(0, 8)}`;
        setUsername(emailUsername); setShowTutorial(true); setTermsAccepted(false);
      }
    } catch (error) {
      console.error("Error loading profile:", error);
      const emailUsername = user.email?.split("@")[0] || `user_${user.id.slice(0, 8)}`;
      setUsername(emailUsername);
    } finally { setProfileLoaded(true); setTutorialChecked(true); setTermsChecked(true); }
  };

  const handleTutorialComplete = (isMobile: boolean) => {
    setShowTutorial(false);
    if (isMobile) { setTouchscreenMode(true); localStorage.setItem("foodfps_touchscreen", "true"); toast.success("Touch controls enabled! Rotate your device to landscape for best experience."); }
  };

  const loadUnreadMessages = async () => {
    if (!user) return;
    const { count } = await supabase.from("messages").select("*", { count: "exact", head: true }).eq("to_user_id", user.id).eq("is_read", false);
    setUnreadMessages(count || 0);
  };

  const handleAcceptTerms = async () => {
    if (!user) return;
    const { data, error } = await supabase.from("profiles").update({ terms_accepted: true, terms_accepted_at: new Date().toISOString() }).eq("user_id", user.id).select("terms_accepted, terms_accepted_at").single();
    if (error || !data || !hasAcceptedCurrentTerms(data.terms_accepted, data.terms_accepted_at)) {
      toast.error("Could not save your agreement. Please try again.");
      return;
    }
    setTermsAccepted(true);
  };

  const handleDenyTerms = async () => {
    toast.error("You must accept the Terms & Privacy Policy to play Food FPS.");
    await handleLogout();
  };
  const handleUsernameSet = async (raw: string) => {
    const name = raw.trim().toLowerCase();
    if (!/^[a-z0-9_]{2,20}$/.test(name)) { toast.error("Use 2-20 letters, numbers or underscores."); return; }
    if (!user) return;
    const { error } = await supabase.from("profiles").update({ username: name }).eq("user_id", user.id);
    if (error) { toast.error(error.code === "23505" ? "That username is taken." : "Couldn't save username. Try again."); return; }
    await supabase.auth.updateUser({ data: { username: name, username_chosen: true } });
    setUsername(name); localStorage.setItem("foodfps_username", name); setShowUsernameModal(false);
    toast.success(`Welcome, ${name}!`);
  };
  const handleModeSelect = (mode: GameMode, code?: string, timed?: number) => {
    if (timed && timed > 0) {
      setGameMode("arena");
      setTimedMinutes(timed);
      syncUrlForMode("arena");
    } else {
      if (mode === "host" || mode === "join" || mode === "timed-host" || mode === "timed-join") {
        setGameMode("arena");
        syncUrlForMode("arena");
      } else {
        setGameMode(mode);
        syncUrlForMode(mode);
      }
    }
    if (code) setRoomCode(code);
    // Fire-and-forget: announce the join in Slack #general (server throttles per user).
    if (user && username) {
      supabase.auth.getSession().then(({ data }) => {
        const token = data.session?.access_token;
        if (!token) return;
        supabase.functions
          .invoke("slack-notify", { body: { username }, headers: { Authorization: `Bearer ${token}` } })
          .catch(() => {});
      });
    }
  };
  const handleStartGame = () => setIsInGame(true);
  const handleTimedStartGame = (minutes: number) => { setTimedMinutes(minutes); setIsInGame(true); };
  const handleBackToMenu = () => {
    // Count completed play sessions only in the browser; the desktop app stays untouched.
    if (!isDesktop()) {
      const sessions = Number(localStorage.getItem("foodfps_install_nudge_games") || "0") + 1;
      localStorage.setItem("foodfps_install_nudge_games", String(sessions));
      if (sessions % 3 === 0) setShowInstallNudge(true);
    }
    setGameMode(null);
    setRoomCode("");
    setTimedMinutes(0);
    setIsInGame(false);
    syncUrlForMode(null);
  };
  const handleGamemodeError = () => {
    if (!threeDMode || !gameMode) return;
    setThreeDMode(false);
    localStorage.setItem("foodfps_3d", "false");
    toast.error(`3D ${gameMode} failed to load. Switched to 2D mode.`);
  };
  const handleLogout = async () => {
    localStorage.removeItem("play_as_guest"); localStorage.removeItem("foodfps_username"); localStorage.removeItem("isClassMode"); localStorage.removeItem("classCode");
    await supabase.auth.signOut(); navigate("/auth");
  };
  const handleAdminClick = () => {
    if (isAdmin || isOwner || isFakeAdmin) {
      setShowAdminPanel(true);
    } else {
      toast.error("Admin or owner rank required");
    }
  };

  if (loading || checkingStatus || !profileLoaded || !tutorialChecked || !termsChecked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4"><div className="animate-spin w-12 h-12 border-4 border-primary border-t-transparent rounded-full mx-auto" /><p className="text-muted-foreground">Loading...</p></div>
      </div>
    );
  }

  if (ipBanned) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <Card className="max-w-lg w-full p-8 text-center space-y-3">
          <h1 className="text-4xl font-extrabold text-destructive">401</h1>
          <p className="text-lg font-semibold">Unauthorized</p>
          <p className="text-muted-foreground">{ipBanReason}</p>
        </Card>
      </div>
    );
  }
  if (gameStatus.isBanned && gameStatus.banInfo) { return <BanModal open={true} onOpenChange={() => {}} banInfo={gameStatus.banInfo} />; }
  if (!websiteEnabled && !isAdmin) { return <WebsiteDisabled message={disabledMessage} />; }
  if (!termsAccepted) { return <TermsModal open={true} onAccept={handleAcceptTerms} onDeny={handleDenyTerms} />; }

  const handleTouchscreenChange = (enabled: boolean) => { setTouchscreenMode(enabled); localStorage.setItem("foodfps_touchscreen", String(enabled)); };
  const soloBasedModes: GameMode[] = ["solo", "offline", "blitz", "juggernaut", "stealth", "mirror", "lowgrav", "chaos", "headhunter", "vampire", "frostbite", "titan"];
  // All non-lobby modes that can be 3D
  const all3DModes: GameMode[] = [...soloBasedModes, "boss", "survival", "zombie", "arena", "infection", "ctf", "koth", "gungame", "vip", "lms", "dodgeball", "payload", "sniper", "tag", "bounty", "demolition", "medic", "ranked", "youvsme", "school", "3d-solo", "quickplay", "og"];
  // Modes that only have a 2D implementation — always rendered via render2DMode(),
  // regardless of the 3D toggle (otherwise selecting them renders nothing).
  const twoDOnlyModes: GameMode[] = ["potions", "basketball", "freezetag", "battleroyale", "tournament", "survivalnight"];
  // Modes that use 2D GameCanvas (solo-based modes when 3D is off)
  const twoDCanvasModes: GameMode[] = [...soloBasedModes];
  const render2DMode = () => {
    if (!gameMode) return null;

    // E Pierce is a Solo-only ability.
    const withPierce = (game: React.ReactNode) => <>{game}{gameMode === "solo" && <PierceAbilityOverlay />}</>;

    switch (gameMode) {
      case "boss":
        return withPierce(<BossMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "ranked":
        return withPierce(<RankedMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "youvsme":
        return withPierce(<YouVsMeMode username={username} onBack={handleBackToMenu} touchscreenMode={touchscreenMode} playerSkin={currentSkin} />);
      case "school":
        return withPierce(<SchoolMode username={username} onBack={handleBackToMenu} touchscreenMode={touchscreenMode} playerSkin={currentSkin} isClassMode={isClassMode} classCodeId={classCodeId} />);
      case "survival":
        return withPierce(<SurvivalMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "zombie":
        return withPierce(<ZombieMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "arena":
        return withPierce(<ArenaDeathmatch username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} />);
      case "infection":
        return withPierce(<InfectionMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "ctf":
        return withPierce(<CaptureTheFlagMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "koth":
        return withPierce(<KingOfTheHillMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "gungame":
        return withPierce(<GunGameMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "vip":
        return withPierce(<ProtectTheVIPMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "lms":
        return withPierce(<LastManStandingMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "dodgeball":
        return withPierce(<DodgeballMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "potions":
        return user
          ? <PotionsCanvas mode="solo" username={username} roomCode={roomCode} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />
          : null;
      case "survivalnight":
        // Beta-only while in development (real roles only; fake ranks never count).
        return (isBetaTester || isModerator || isTeacher || isAdmin || isOwner)
          ? <GameCanvas mode="survivalnight" username={username} roomCode={roomCode} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />
          : null;
      case "basketball":
        return <BasketballMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />;
      case "payload":
        return withPierce(<PayloadMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "sniper":
        return withPierce(<SniperEliteMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "tag":
        return withPierce(<TagMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "bounty":
        return withPierce(<BountyHunterMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "demolition":
        return withPierce(<DemolitionMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "medic":
        return withPierce(<MedicMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "og":
        return withPierce(<OGMode username={username} onBack={handleBackToMenu} touchscreenMode={touchscreenMode} playerSkin={currentSkin} isAdmin={isAdmin} isOwner={isOwner} />);
      case "freezetag":
        return withPierce(<FreezeTagMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "battleroyale":
        return withPierce(<BattleRoyaleMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
      case "tournament":
        return withPierce(<TournamentMode username={username} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} />);
      default:
        return withPierce(<GameCanvas mode={gameMode as Exclude<GameMode, null | "boss">} username={username} roomCode={roomCode} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} partyCode={partyCode} />);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">

      {showInstallNudge && !isDesktop() && (
        <div className="fixed bottom-5 left-1/2 z-[110] w-[min(92vw,34rem)] -translate-x-1/2 rounded-xl border border-primary/40 bg-card p-4 text-card-foreground shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="font-bold">Enjoying FoodFPS? Try the desktop app.</p>
              <p className="text-sm text-muted-foreground">
                Get the dedicated Windows app, automatic updates, and a desktop-focused experience.
              </p>
              <a
                href="https://github.com/dev-foodfps/foodfps/releases/latest/download/FoodFPS-Setup-x64.exe"
                className="mt-2 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                Install FoodFPS for Windows
              </a>
            </div>
            <button
              type="button"
              aria-label="Close installation reminder"
              className="rounded px-2 py-1 text-xl leading-none text-muted-foreground hover:bg-muted"
              onClick={() => setShowInstallNudge(false)}
            >
              ×
            </button>
          </div>
        </div>
      )}
      <ImpersonationBanner />
      {user && gameMode && <MaterialCollectButton />}
      {user && <DebugPanel role={isOwner ? "owner" : isAdmin ? "admin" : isTeacher ? "teacher" : isModerator ? "moderator" : isBetaTester ? "beta_tester" : "user"} />}

      {/* Hub UI replaces sidebar + mode selector when not in game */}
      {user && !gameMode && !isClassMode && username && !showUsernameModal && (
        <GameHub
          username={username}
          onModeSelect={handleModeSelect}
          soloDisabled={soloDisabled}
          bossDisabled={bossDisabled}
          isClassMode={isClassMode}
          unreadMessages={unreadMessages}
          unreadUpdates={unreadUpdates}
          isAdmin={isAdmin}
          isFakeAdmin={isFakeAdmin}
          isFakeOwner={isFakeOwner}
          isOwner={isOwner}
          isTeacher={isTeacher}
          isModerator={isModerator}
          isBetaTester={isBetaTester}
          isCreator={isCreator}
          onShowCreatorPanel={() => setShowCreatorPanel(true)}
          onShowMessages={() => setShowMessages(true)}
          onShowUpdates={handleShowUpdates}
          onShowSocial={() => setShowSocial(true)}
          onShowSkinsShop={() => setShowSkinsShop(true)}
          onShowLeaderboard={() => setShowLeaderboard(true)}
          onShowDailyRewards={() => setShowDailyRewards(true)}
          onShowBetaPanel={() => setShowBetaPanel(true)}
          onShowSettings={() => setShowSettings(true)}
          onShowGlobalChat={() => setShowGlobalChat(true)}
          onShowRedeemCodes={() => setShowRedeemCodes(true)}
          onShowEventSchedule={() => setShowEventSchedule(true)}
          onShowFoodPass={() => setShowFoodPass(true)}
          onShowProfile={() => setShowProfile(true)}
          onShowRanked={() => setGameMode("ranked")}
          onShowInventory={() => setShowInventory(true)}
          onShowItemShop={() => setShowItemShop(true)}
          onShowGamemodeCreator={() => setShowGamemodeCreator(true)}
          onShowMysteryBox={() => setShowMysteryBox(true)}
          onShowEggShop={() => setShowEggShop(true)}
          onShowPetInventory={() => setShowPetInventory(true)}
          onShowQuests={() => setShowQuests(true)}
          onShowClips={() => setShowClips(true)}
          onShowFriends={() => setShowFriends(true)}
          onShowAdminPanel={handleAdminClick}
          onShowOwnerPanel={() => setShowOwnerPanel(true)}
          onShowTeacherPanel={() => setShowTeacherPanel(true)}
          onShowModPanel={() => setShowModPanel(true)}
          onLogout={handleLogout}
          onShowParty={() => setShowParty(true)}
          partyCode={partyCode}
          partyMemberCount={partyMembers.length}
        />
      )}

      {/* Class mode selector */}
      {user && !gameMode && isClassMode && username && !showUsernameModal && (
        <GameModeSelector
          username={username} onModeSelect={handleModeSelect}
          soloDisabled={soloDisabled || isClassMode} bossDisabled={bossDisabled || isClassMode}
          isClassMode={isClassMode}
        />
      )}

      {/* Only show floating buttons when NOT on hub (i.e. in-game or class mode) */}
      {(gameMode || isClassMode || !username) && (
        <div className="fixed top-4 right-4 flex gap-2 z-50">
          {isClassMode && <div className="bg-green-500/20 border border-green-500/50 rounded-lg px-3 py-1.5 flex items-center gap-2 text-sm"><GraduationCap className="w-4 h-4 text-green-500" /><span className="text-green-400">Class Mode</span></div>}
          {isTeacher && !isAdmin && !isClassMode && <Button variant="secondary" size="sm" onClick={() => setShowTeacherPanel(true)} className="gap-2"><GraduationCap className="w-4 h-4" />Teacher</Button>}
          <Button variant="outline" size="sm" onClick={handleLogout} className="gap-2"><LogOut className="w-4 h-4" />Logout</Button>
        </div>
      )}

      {!websiteEnabled && isAdmin && <div className="fixed top-4 left-1/2 transform -translate-x-1/2 bg-destructive text-destructive-foreground px-4 py-2 rounded-lg text-sm z-50">⚠️ Website disabled for users</div>}
      {gameStatus.activeBroadcast && <div className="fixed top-16 left-1/2 transform -translate-x-1/2 bg-primary text-primary-foreground px-6 py-3 rounded-lg shadow-lg z-50 max-w-lg text-center animate-pulse"><span className="font-semibold">📢 {gameStatus.activeBroadcast.message}</span></div>}
      {gameStatus.adminAbuseEvents.length > 0 && (
        <div className="fixed bottom-4 right-4 flex flex-col gap-2 z-50 pointer-events-none">
          {gameStatus.adminAbuseEvents.map(event => (
            <div key={event.id} className="bg-amber-500/90 text-black px-4 py-2 rounded-lg text-sm font-medium animate-pulse">
              {event.event_type === "godmode" && "🛡️ Godmode Active!"}
              {event.event_type === "all_weapons" && "🔫 All Weapons Active!"}
              {event.event_type === "ultimate" && "🌈 Ultimate Rainbow Mode!"}
              {event.event_type === "score_100x" && "⚡ 100x Score Active!"}
              {event.event_type === "score_2x" && "✖️ Double Score Active!"}
              {event.event_type === "score_3x" && "🥉 Triple Score Active!"}
            </div>
          ))}
        </div>
      )}

      <UsernameModal open={showUsernameModal} onUsernameSet={handleUsernameSet} />
      <TutorialModal open={showTutorial} onComplete={handleTutorialComplete} />
      <SecretOpenWorldUnlock enabled={!gameMode} onUnlock={() => setGameMode("openworld")} />

      {/* Shooter1 — in-development 3D wave shooter (beta testers) */}
      {gameMode === "shooter1" && (
        <GameModeErrorBoundary modeName={gameMode} onBackToMenu={handleBackToMenu}>
          <Shooter1Integration username={username} userId={user?.id || ""} isAdmin={isAdmin} isOwner={isOwner} touchMode={touchscreenMode} onBack={handleBackToMenu} settings={shooterSettings} onSettingsChange={setShooterSettings} adminAbuseEvents={gameStatus.adminAbuseEvents} />
        </GameModeErrorBoundary>
      )}

      {/* Open World — self-contained 3D explorer (not part of 2D/3D solo paths) */}
      {gameMode === "openworld" && (
        <GameModeErrorBoundary modeName={gameMode} onBackToMenu={handleBackToMenu}>
          <OpenWorldMode username={username} onBack={handleBackToMenu} playerSkin={currentSkin} />
        </GameModeErrorBoundary>
      )}

      {/* Truck Driver — standalone 3D freight-driving simulator */}
      {gameMode === "truckdriver" && (
        <GameModeErrorBoundary modeName="Truck Driver" onBackToMenu={handleBackToMenu}>
          <TruckDriverMode username={username} onBack={handleBackToMenu} isOwner={isOwner} />
        </GameModeErrorBoundary>
      )}

      {/* 2D-only modes: always rendered in 2D, even when the 3D toggle is on */}
      {gameMode && twoDOnlyModes.includes(gameMode) && (
        <GameModeErrorBoundary modeName={gameMode} onBackToMenu={handleBackToMenu}>
          {render2DMode()}
        </GameModeErrorBoundary>
      )}

      {/* 2D mode: render every playable mode in 2D when 3D toggle is off */}
      {gameMode && !threeDMode && all3DModes.includes(gameMode) && !(gameMode === "host" || gameMode === "join" || gameMode === "timed-host" || gameMode === "timed-join") && (
        <GameModeErrorBoundary modeName={gameMode} onBackToMenu={handleBackToMenu}>
          {render2DMode()}
        </GameModeErrorBoundary>
      )}

      {/* 3D mode: all playable modes when 3D is on */}
      {gameMode && threeDMode && all3DModes.includes(gameMode) && !(gameMode === "host" || gameMode === "join" || gameMode === "timed-host" || gameMode === "timed-join") && (
        <GameModeErrorBoundary modeName={gameMode} onBackToMenu={handleBackToMenu} onError={handleGamemodeError}>
          <Game3DSoloMode mode={gameMode} username={username} roomCode={roomCode} onBack={handleBackToMenu} adminAbuseEvents={gameStatus.adminAbuseEvents} touchscreenMode={touchscreenMode} playerSkin={currentSkin} />
        </GameModeErrorBoundary>
      )}

      <AnimeEventRuntime isInGame={!!gameMode} hideNewYearOverlay={gameMode === "truckdriver"} />
      {gameMode && !["potions", "shooter1", "og", "offline", "arena", "truckdriver"].includes(gameMode) && <MatchPotionBelt key={`potions-${gameMode}`} mode={gameMode} />}
      {showAdminPanel && isFakeAdmin ? <FakeAdminPanel onClose={() => setShowAdminPanel(false)} /> :
        (isAdmin || isOwner) && <AdminPanel open={showAdminPanel} onClose={() => setShowAdminPanel(false)} />}
      {showOwnerPanel && isFakeOwner && <FakeAdminPanel variant="owner" onClose={() => setShowOwnerPanel(false)} />}
      <OwnerPanel
        open={showOwnerPanel && isOwner}
        shooterSettings={shooterSettings}
        onShooterSettingsChange={setShooterSettings}
        onClose={() => setShowOwnerPanel(false)}
        onSetGameMode={(mode: GameMode) => { setShowOwnerPanel(false); setGameMode(mode); }}
        onJoinPlayer={(mode: GameMode, code: string) => {
          setShowOwnerPanel(false);
          // Join their party/room code
          if (code.startsWith("auto-") || code.match(/^\d{5}$/)) {
            joinParty(code);
          }
          setRoomCode(code);
          setGameMode(mode);
          // Broadcast "ALL HAIL OWNER" via realtime
          const ownerChannel = supabase.channel(`owner-join-${code}`);
          ownerChannel.subscribe((status) => {
            if (status === "SUBSCRIBED") {
              ownerChannel.send({
                type: "broadcast",
                event: "owner_joined",
                payload: { ownerName: username, timestamp: Date.now() },
              });
              // Unsubscribe after sending
              setTimeout(() => ownerChannel.unsubscribe(), 2000);
            }
          });
        }}
        onBackToMenu={handleBackToMenu}
        onOpenGlobalChat={() => { setShowOwnerPanel(false); setShowGlobalChat(true); }}
        onOpenSocial={() => { setShowOwnerPanel(false); setShowSocial(true); }}
        onOpenMessages={() => { setShowOwnerPanel(false); setShowMessages(true); }}
        onOpenInventory={() => { setShowOwnerPanel(false); setShowInventory(true); }}
        onOpenProfile={() => { setShowOwnerPanel(false); setShowProfile(true); }}
        onOpenSkinsShop={() => { setShowOwnerPanel(false); setShowSkinsShop(true); }}
        onOpenItemShop={() => { setShowOwnerPanel(false); setShowItemShop(true); }}
        onOpenFoodPass={() => { setShowOwnerPanel(false); setShowFoodPass(true); }}
        onOpenLeaderboard={() => { setShowOwnerPanel(false); setShowLeaderboard(true); }}
        onReopenOwnerPanel={() => setShowOwnerPanel(true)}
        currentGameMode={gameMode}
      />
      <MessagesPanel open={showMessages} onOpenChange={setShowMessages} />
      <UpdatesHub open={showUpdates} onOpenChange={setShowUpdates} />
      <SocialFeed open={showSocial} onOpenChange={setShowSocial} />
      <TeacherPanel open={showTeacherPanel} onClose={() => setShowTeacherPanel(false)} />
      <ModPanel open={showModPanel} onClose={() => setShowModPanel(false)} />
      <CreatorPanel open={showCreatorPanel} onClose={() => setShowCreatorPanel(false)} />
      <BetaTesterPanel
        open={showBetaPanel}
        onOpenChange={setShowBetaPanel}
        onLaunchMode={(mode) => { setShowBetaPanel(false); setGameMode(mode); }}
      />
      <SkinsShop open={showSkinsShop} onOpenChange={setShowSkinsShop} currentSkin={currentSkin} onSkinSelect={(color) => { setCurrentSkin(color); localStorage.setItem("foodfps_skin", color); }} />
      <PublicLeaderboard open={showLeaderboard} onOpenChange={setShowLeaderboard} />
      <DailyRewards open={showDailyRewards} onOpenChange={setShowDailyRewards} />
      <SettingsModal open={showSettings} onOpenChange={setShowSettings} touchscreenMode={touchscreenMode} onTouchscreenModeChange={handleTouchscreenChange} threeDMode={threeDMode} onThreeDModeChange={setThreeDMode} />
      <AdSignupModal open={showAdSignup} onOpenChange={setShowAdSignup} />
      <RedeemCodeModal open={showRedeemCodes} onOpenChange={setShowRedeemCodes} />
      <FoodPassModal open={showFoodPass} onOpenChange={setShowFoodPass} />
      <PlayerProfileModal open={showProfile} onOpenChange={setShowProfile} />
      <InventoryModal open={showInventory} onOpenChange={setShowInventory} onEquipPower={(power) => setEquippedPower(power)} />
      <ShopModal open={showItemShop} onOpenChange={setShowItemShop} />
      <GamemodeCreator open={showGamemodeCreator} onOpenChange={setShowGamemodeCreator} />
      <MysteryBoxModal open={showMysteryBox} onOpenChange={setShowMysteryBox} />
      <EggShopModal open={showEggShop} onOpenChange={setShowEggShop} />
      <PetInventoryModal open={showPetInventory} onOpenChange={setShowPetInventory} />
      <QuestsModal open={showQuests} onOpenChange={setShowQuests} />
      <ClipsModal open={showClips} onOpenChange={setShowClips} isAdmin={isAdmin || isOwner} />
      {user && (
        <FriendsModal
          open={showFriends}
          onOpenChange={setShowFriends}
          userId={user.id}
          username={username}
          currentMode={gameMode}
          currentRoomCode={roomCode || null}
          onJoin={(mode, code) => {
            // Same join path the owner panel uses for joining a player's room/party.
            setShowFriends(false);
            if (code.startsWith("auto-") || code.match(/^\d{5}$/)) {
              joinParty(code);
            }
            setRoomCode(code);
            setGameMode(mode as GameMode);
          }}
        />
      )}
      {!gameMode && liveEffects().banners.length > 0 && <div className="pointer-events-none fixed top-20 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">{liveEffects().banners.map(b => <div key={b.id} role="status" className="rounded-full bg-primary px-6 py-2 text-center text-lg font-black text-primary-foreground shadow-lg">🎉 {b.text} {b.emoji}</div>)}</div>}
      {gameMode && user && <ClipRecorder key={gameMode} username={username} mode={gameMode} />}
      {/* Pet overlay only renders during an active match — never on hub/lobby. */}
      {gameMode && <PetRuntime />}
      {/* Quest tracking only runs during an active match. */}
      {gameMode && <QuestRuntime />}
      {user && (
        <PartyModal
          open={showParty}
          onClose={() => setShowParty(false)}
          isInParty={isInParty}
          partyCode={partyCode}
          partyMembers={partyMembers}
          isLeader={party.isLeader}
          onCreateParty={createParty}
          onJoinParty={joinParty}
          onLeaveParty={leaveParty}
          currentUserId={user.id}
          selectedMode={selectedMode}
          onBroadcastMode={broadcastMode}
          onStartPartyGame={(mode) => {
            startPartyGame(mode);
            handleModeSelect(mode as GameMode);
          }}
        />
      )}
      
      {user && username && !gameMode && <LoginStreakTracker userId={user.id} username={username} />}
      {user && username && <GlobalChatModal open={showGlobalChat} onOpenChange={setShowGlobalChat} userId={user.id} username={username} />}
      {user && !gameMode && !isAdmin && <AdBanner userId={user.id} onSignupClick={() => setShowAdSignup(true)} />}
      {user && !gameMode && !isAdmin && <PopupAd userId={user.id} onSignupClick={() => setShowAdSignup(true)} />}
      {user && username && !gameMode && <FeedbackButton userId={user.id} username={username} />}
      <PublicScheduleModal open={showEventSchedule} onOpenChange={setShowEventSchedule} />
      {user && username && !gameMode && <VoiceChatButton userId={user.id} username={username} userRole={isOwner ? "owner" : isAdmin ? "admin" : isModerator ? "moderator" : isTeacher ? "teacher" : isBetaTester ? "beta_tester" : "user"} />}
    </div>
  );
};

export default Index;
