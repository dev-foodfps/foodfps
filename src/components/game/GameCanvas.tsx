import { anyDebugFlag, getDebugFlags } from "@/lib/debugFlags";
import { tickMatchPotions, matchPotionActive, matchPotionDamage, wanderEnemy } from "@/lib/matchPotions";
import { useMaterialSpotTracker } from "@/lib/materialSpot";
import { withRegistryFallback } from "@/utils/weaponRegistry";
import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, MessageSquare, Shield } from "lucide-react";
import { AdminChat } from "./AdminChat";
import { OnlinePlayersModal } from "./OnlinePlayersModal";
import { BanModal } from "./BanModal";
import { Scoreboard } from "./Scoreboard";
import { TouchControls } from "./TouchControls";
import { OwnerDebugPanel } from "./OwnerDebugPanel";
import type { GameMode } from "@/pages/Index";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useMultiplayer } from "@/hooks/useMultiplayer";
import { usePartySync } from "@/hooks/usePartySync";
import { getAdminGunProfile } from "@/utils/adminGun";
import { emitQuestEvent } from "@/utils/questEvents";
import { useAdminGunUnlock } from "@/hooks/useAdminGunUnlock";
import { getWeapon, isWeaponEnabled, canEquipWeapon } from "@/utils/weaponRegistry";
import { applyScoreEvent } from "@/lib/scoreEvent";
import { liveEffects, enemyScale, subscribeLiveEvents } from "@/lib/liveEvents";
import { useWallBuilder, WallBuildHud, WallBuildTouch } from "@/hooks/useWallBuilder";
import { drawWalls, drawWallPreview, hitWall, pushOutOfWalls, removeBroken, circleHitsWall } from "@/lib/buildWalls";

// Live events (anniversary chaos, sugar rush, wacky sizes, confetti...) are read once per match
// from the Owner Panel "Live Events" settings; nothing flashes or fills the screen.
const CONFETTI_COLORS = ["#FFD700", "#FF6B6B", "#4ECDC4", "#A78BFA", "#F472B6", "#34D399"];

interface GameCanvasProps {
  mode: Exclude<GameMode, null | "boss">;
  username: string;
  roomCode: string;
  onBack: () => void;
  adminAbuseEvents?: { event_type: string; expires_at: string }[];
  touchscreenMode?: boolean;
  playerSkin?: string;
  partyCode?: string | null;
}

interface AdminState {
  active: boolean;
  godMode: boolean;
  speedMultiplier: number;
  infiniteAmmo: boolean;
}

type Weapon = "pistol" | "shotgun" | "minigun" | "sniper" | "sword" | "knife" | "axe" | "rifle" | "smg" | "rpg" | "flamethrower" | "railgun" | "crossbow" | "laser_pistol" | "grenade_launcher" | "katana" | "dual_pistols" | "plasma_rifle" | "boomerang" | "whip" | "freeze_ray" | "harpoon_gun"|"admin_gun";

interface WeaponConfig {
  name: string;
  fireRate: number;
  damage: number;
  ammo: number;
  maxAmmo: number;
  spread: number;
  bulletSpeed: number;
  color: string;
  isMelee: boolean;
  unlockScore: number;
}

const WEAPONS: Record<Weapon, WeaponConfig> = withRegistryFallback({
  pistol: { name: "Pistol", fireRate: 0.18, damage: 40, ammo: 10, maxAmmo: 10, spread: 10, bulletSpeed: 420, color: "#FFB84D", isMelee: false, unlockScore: 0 },
  shotgun: { name: "Shotgun", fireRate: 0.5, damage: 25, ammo: 6, maxAmmo: 6, spread: 40, bulletSpeed: 380, color: "#FF6B6B", isMelee: false, unlockScore: 100 },
  sword: { name: "Sword", fireRate: 0.4, damage: 80, ammo: 999, maxAmmo: 999, spread: 0, bulletSpeed: 0, color: "#C0C0C0", isMelee: true, unlockScore: 200 },
  rifle: { name: "Rifle", fireRate: 0.12, damage: 35, ammo: 30, maxAmmo: 30, spread: 5, bulletSpeed: 600, color: "#8B7355", isMelee: false, unlockScore: 250 },
  sniper: { name: "Sniper", fireRate: 1.0, damage: 120, ammo: 5, maxAmmo: 5, spread: 0, bulletSpeed: 800, color: "#A6FFB3", isMelee: false, unlockScore: 300 },
  smg: { name: "SMG", fireRate: 0.08, damage: 25, ammo: 40, maxAmmo: 40, spread: 15, bulletSpeed: 480, color: "#FFD700", isMelee: false, unlockScore: 350 },
  knife: { name: "Knife", fireRate: 0.2, damage: 50, ammo: 999, maxAmmo: 999, spread: 0, bulletSpeed: 0, color: "#888888", isMelee: true, unlockScore: 400 },
  rpg: { name: "RPG", fireRate: 2.5, damage: 200, ammo: 3, maxAmmo: 3, spread: 0, bulletSpeed: 300, color: "#FF00FF", isMelee: false, unlockScore: 450 },
  axe: { name: "Axe", fireRate: 0.6, damage: 100, ammo: 999, maxAmmo: 999, spread: 0, bulletSpeed: 0, color: "#8B4513", isMelee: true, unlockScore: 500 },
  flamethrower: { name: "Flamethrower", fireRate: 0.03, damage: 15, ammo: 200, maxAmmo: 200, spread: 25, bulletSpeed: 200, color: "#FF4500", isMelee: false, unlockScore: 550 },
  minigun: { name: "Minigun", fireRate: 0.05, damage: 20, ammo: 100, maxAmmo: 100, spread: 20, bulletSpeed: 500, color: "#6BAFFF", isMelee: false, unlockScore: 600 },
  railgun: { name: "Railgun", fireRate: 1.8, damage: 250, ammo: 4, maxAmmo: 4, spread: 0, bulletSpeed: 1200, color: "#00FFFF", isMelee: false, unlockScore: 700 },
  crossbow: { name: "Crossbow", fireRate: 0.8, damage: 90, ammo: 8, maxAmmo: 8, spread: 2, bulletSpeed: 700, color: "#A0522D", isMelee: false, unlockScore: 750 },
  laser_pistol: { name: "Laser Pistol", fireRate: 0.15, damage: 45, ammo: 15, maxAmmo: 15, spread: 3, bulletSpeed: 900, color: "#FF1493", isMelee: false, unlockScore: 800 },
  grenade_launcher: { name: "Grenade Launcher", fireRate: 1.5, damage: 180, ammo: 4, maxAmmo: 4, spread: 8, bulletSpeed: 250, color: "#228B22", isMelee: false, unlockScore: 850 },
  katana: { name: "Katana", fireRate: 0.3, damage: 110, ammo: 999, maxAmmo: 999, spread: 0, bulletSpeed: 0, color: "#DC143C", isMelee: true, unlockScore: 900 },
  dual_pistols: { name: "Dual Pistols", fireRate: 0.1, damage: 30, ammo: 20, maxAmmo: 20, spread: 18, bulletSpeed: 420, color: "#DAA520", isMelee: false, unlockScore: 950 },
  plasma_rifle: { name: "Plasma Rifle", fireRate: 0.2, damage: 55, ammo: 25, maxAmmo: 25, spread: 6, bulletSpeed: 650, color: "#7B68EE", isMelee: false, unlockScore: 1000 },
  boomerang: { name: "Boomerang", fireRate: 0.7, damage: 70, ammo: 999, maxAmmo: 999, spread: 0, bulletSpeed: 350, color: "#FF8C00", isMelee: false, unlockScore: 1050 },
  whip: { name: "Whip", fireRate: 0.35, damage: 65, ammo: 999, maxAmmo: 999, spread: 0, bulletSpeed: 0, color: "#8B0000", isMelee: true, unlockScore: 1100 },
  freeze_ray: { name: "Freeze Ray", fireRate: 0.12, damage: 20, ammo: 30, maxAmmo: 30, spread: 12, bulletSpeed: 400, color: "#ADD8E6", isMelee: false, unlockScore: 1150 },
  harpoon_gun: { name: "Harpoon Gun", fireRate: 1.2, damage: 160, ammo: 3, maxAmmo: 3, spread: 0, bulletSpeed: 550, color: "#4682B4", isMelee: false, unlockScore: 1200 },admin_gun:{name:"Admin Gun",fireRate:0.04,damage:80,ammo:999,maxAmmo:999,spread:5,bulletSpeed:600,color:"#FF4444",isMelee:false,unlockScore:-1},
});

const WEAPON_ORDER: Weapon[] = ["pistol", "shotgun", "sword", "rifle", "sniper", "smg", "knife", "rpg", "axe", "flamethrower", "minigun", "railgun", "crossbow", "laser_pistol", "grenade_launcher", "katana", "dual_pistols", "plasma_rifle", "boomerang", "whip", "freeze_ray", "harpoon_gun"];
const weaponOf = (key: string) => getWeapon(key);

// Default anti-cheat config - overridden by DB settings
const DEFAULT_ANTI_CHEAT = {
  maxSessionScore: 100000,
  maxScorePerMinute: 10000,
  maxMapBoundsMultiplier: 4,
  maxAfkMs: 2 * 60 * 1000,
  banHours: 24 * 365 * 10,
  maxAccuracyPercent: 98,
  maxFlamethrowerKills: 100,
  warningsBeforeBan: 3,
  enabled: true,
} as const;


type CustomSoloMode = "blitz" | "juggernaut" | "stealth" | "mirror" | "lowgrav" | "chaos" | "headhunter" | "vampire" | "frostbite" | "titan" | "survivalnight";

interface SoloVariantConfig {
  label: string;
  enemyColor: string;
  bgTop: string;
  bgBottom: string;
  playerSpeedMult: number;
  enemySpeedMult: number;
  enemyHpMult: number;
  spawnInterval: number;
  playerRadius: number;
  enemyRadius: number;
  scoreMult: number;
  pickupChance: number;
  bulletSpeedMult: number;
  lifeSteal?: number;
  reverseControls?: boolean;
  enemyBulletSlow?: boolean;
  /** Survival Night: radius of the light circle around the player; everything else is dark. */
  lightRadius?: number;
  /** Survival Night: seconds per wave; each wave makes enemies tougher, faster and spawn sooner. */
  waveSeconds?: number;
}

const SOLO_MODE_VARIANTS: Record<CustomSoloMode, SoloVariantConfig> = {
  blitz: { label: "BLITZ RUSH", enemyColor: "#7C3AED", bgTop: "#09051a", bgBottom: "#1f1148", playerSpeedMult: 1.28, enemySpeedMult: 1.2, enemyHpMult: 0.85, spawnInterval: 1.1, playerRadius: 13, enemyRadius: 15, scoreMult: 1.4, pickupChance: 0.45, bulletSpeedMult: 1.2 },
  juggernaut: { label: "JUGGERNAUT", enemyColor: "#F59E0B", bgTop: "#141008", bgBottom: "#3d2a06", playerSpeedMult: 0.88, enemySpeedMult: 0.92, enemyHpMult: 1.45, spawnInterval: 2.4, playerRadius: 18, enemyRadius: 18, scoreMult: 1.5, pickupChance: 0.4, bulletSpeedMult: 0.95 },
  stealth: { label: "STEALTH OPS", enemyColor: "#A78BFA", bgTop: "#080b15", bgBottom: "#151a28", playerSpeedMult: 1.15, enemySpeedMult: 1.1, enemyHpMult: 0.8, spawnInterval: 1.7, playerRadius: 11, enemyRadius: 14, scoreMult: 1.35, pickupChance: 0.35, bulletSpeedMult: 1.12 },
  mirror: { label: "MIRROR SHIFT", enemyColor: "#0EA5E9", bgTop: "#04111a", bgBottom: "#0f3650", playerSpeedMult: 1, enemySpeedMult: 1.05, enemyHpMult: 1, spawnInterval: 1.8, playerRadius: 14, enemyRadius: 16, scoreMult: 1.25, pickupChance: 0.35, bulletSpeedMult: 1.05, reverseControls: true },
  lowgrav: { label: "LOW GRAVITY", enemyColor: "#22D3EE", bgTop: "#081826", bgBottom: "#113b52", playerSpeedMult: 1.22, enemySpeedMult: 0.9, enemyHpMult: 0.95, spawnInterval: 1.6, playerRadius: 12, enemyRadius: 15, scoreMult: 1.3, pickupChance: 0.42, bulletSpeedMult: 1.35 },
  chaos: { label: "CHAOS LAB", enemyColor: "#E879F9", bgTop: "#1c0620", bgBottom: "#3e0d53", playerSpeedMult: 1.05, enemySpeedMult: 1.32, enemyHpMult: 1.2, spawnInterval: 0.95, playerRadius: 14, enemyRadius: 17, scoreMult: 1.7, pickupChance: 0.5, bulletSpeedMult: 1.08 },
  headhunter: { label: "HEADHUNTER", enemyColor: "#EF4444", bgTop: "#180607", bgBottom: "#4a0f12", playerSpeedMult: 0.98, enemySpeedMult: 1.05, enemyHpMult: 1.1, spawnInterval: 1.55, playerRadius: 13, enemyRadius: 16, scoreMult: 1.6, pickupChance: 0.3, bulletSpeedMult: 1.25 },
  vampire: { label: "VAMPIRE", enemyColor: "#FB7185", bgTop: "#1b070d", bgBottom: "#4a1220", playerSpeedMult: 1.03, enemySpeedMult: 1.1, enemyHpMult: 1.05, spawnInterval: 1.5, playerRadius: 13, enemyRadius: 16, scoreMult: 1.45, pickupChance: 0.3, bulletSpeedMult: 1.08, lifeSteal: 8 },
  frostbite: { label: "FROSTBITE", enemyColor: "#93C5FD", bgTop: "#071322", bgBottom: "#1b4365", playerSpeedMult: 0.95, enemySpeedMult: 0.8, enemyHpMult: 1.18, spawnInterval: 2.1, playerRadius: 14, enemyRadius: 17, scoreMult: 1.3, pickupChance: 0.38, bulletSpeedMult: 0.95, enemyBulletSlow: true },
  titan: { label: "TITAN ARENA", enemyColor: "#94A3B8", bgTop: "#0f1115", bgBottom: "#27313d", playerSpeedMult: 0.86, enemySpeedMult: 0.88, enemyHpMult: 1.65, spawnInterval: 2.45, playerRadius: 20, enemyRadius: 22, scoreMult: 1.8, pickupChance: 0.45, bulletSpeedMult: 0.9 },
  survivalnight: { label: "SURVIVAL NIGHT", enemyColor: "#F87171", bgTop: "#05060c", bgBottom: "#0c1020", playerSpeedMult: 1, enemySpeedMult: 1, enemyHpMult: 1, spawnInterval: 2.2, playerRadius: 14, enemyRadius: 16, scoreMult: 1.5, pickupChance: 0.4, bulletSpeedMult: 1, lightRadius: 150, waveSeconds: 30 },
};

const getDeviceProfile = () => {
  const ua = navigator.userAgent.toLowerCase();
  const isTouch = navigator.maxTouchPoints > 0;
  const isTablet = /(ipad|tablet|android(?!.*mobile))/i.test(ua) || (isTouch && Math.min(window.innerWidth, window.innerHeight) >= 700);
  const isMobile = /(iphone|ipod|android.*mobile)/i.test(ua) || (isTouch && Math.max(window.innerWidth, window.innerHeight) < 900);

  if (isTablet) return { name: "tablet", canvasWidth: 1100, canvasHeight: 700, hudScale: 1.1, iconSize: 18 };
  if (isMobile) return { name: "mobile", canvasWidth: 820, canvasHeight: 520, hudScale: 0.9, iconSize: 14 };
  return { name: "desktop", canvasWidth: 960, canvasHeight: 640, hudScale: 1, iconSize: 16 };
};

export const GameCanvas = ({ mode, username, roomCode, onBack, adminAbuseEvents = [], touchscreenMode = false, playerSkin = "#FFF3D6", partyCode = null }: GameCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const liveFxRef = useRef(liveEffects());
  const [chatOpen, setChatOpen] = useState(false);
  const [onlinePlayersOpen, setOnlinePlayersOpen] = useState(false);
  const [banModalOpen, setBanModalOpen] = useState(false);
  const [score, setScore] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [ammo, setAmmo] = useState(10);
  const [maxAmmo, setMaxAmmo] = useState(10);
  const [currentWeapon, setCurrentWeapon] = useState<Weapon>("pistol");
  const [health, setHealth] = useState(100);
  const [maxHealth] = useState(100);
  const [unlockedWeapons, setUnlockedWeapons] = useState<Weapon[]>(["pistol"]);
  useAdminGunUnlock(unlockedWeapons as any, setUnlockedWeapons as any);
  const [spawnImmunity, setSpawnImmunity] = useState(true);
  const [gameOver, setGameOver] = useState(false);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [kills, setKills] = useState(0);
  const [deaths, setDeaths] = useState(0);
  const [hasPermission, setHasPermission] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [ctrlHeld, setCtrlHeld] = useState(false);
  const [deviceProfile, setDeviceProfile] = useState(getDeviceProfile());
  const [isOwnerUser, setIsOwnerUser] = useState(false);
  const helperRoleCheckedRef = useRef(false);
  const isHelperRef = useRef(false);
  const helperPauseStartedRef = useRef(false);
  const helperPauseUntilRef = useRef(0);
  useEffect(() => {
    let cancelled = false;
    const checkHelper = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data } = await (supabase as any).from("user_roles").select("user_id").eq("user_id", user.id).eq("role", "helper").maybeSingle();
        if (!cancelled) isHelperRef.current = !!data;
      } finally { if (!cancelled) helperRoleCheckedRef.current = true; }
    };
    void checkHelper();
    return () => { cancelled = true; };
  }, []);

  const [debugEnemyCount, setDebugEnemyCount] = useState(0);
  const [debugPlayerPos, setDebugPlayerPos] = useState({ x: 0, y: 0 });
  const [debugFps, setDebugFps] = useState(60);
  const debugOverridesRef = useRef({
    enemyHealth: 0, playerHealth: 0, maxEnemies: 0, enemySpeed: 1,
    playerSpeed: 1, spawnInterval: 0, enemyHostile: true, godMode: false,
    infiniteAmmo: false, scoreMultiplier: 1, active: false,
  });
  const touchMoveRef = useRef({ x: 0, y: 0 });
  const touchAimRef = useRef({ x: 480, y: 320 });
  const touchShootingRef = useRef(false);
  
  const adminStateRef = useRef<AdminState>({ active: false, godMode: false, speedMultiplier: 1, infiniteAmmo: false });
  const gameStateRef = useRef<any>({ enemies: [], pickups: [], W: 960, H: 640, mapBoundsMultiplier: 1, keys: {} as Record<string, boolean>, mouse: { x: 480, y: 320, down: false } });
  const playerRef = useRef<any>(null);
  useMaterialSpotTracker(playerRef, canvasRef);
  const spawnTimeRef = useRef(0);
  const spawnImmunityRef = useRef(true);
  const positionUpdateIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const gameLoopRef = useRef<number | null>(null);
  const specialPowerRef = useRef<string | null>(null);
  const teleportCooldownRef = useRef(0);
  const debugPrevPosRef = useRef<{ x: number; y: number } | null>(null);
  const debugFpsRef = useRef(60);
  // E Pierce (solo only): bullets fired before this time pierce enemies.
  const pierceUntilRef = useRef(0);
  const pierceConfigRef = useRef({ damageMultiplier: 2.5, maxEnemies: 10, pushDistance: 5 });
  const lastActivityRef = useRef(Date.now());

  // ── Health pack panel: pauses the game (except co-op) and lets the player pick a pack they own ──
  type HealOption = { key: string; label: string; heal: number; count: number; queued: number };
  const HEAL_TIERS: { key: string; label: string; heal: number }[] = [
    { key: "small_health", label: "Small Health Pack", heal: 25 },
    { key: "medium_health", label: "Medium Health Pack", heal: 50 },
    { key: "large_health", label: "Large Health Pack", heal: 100 },
  ];
  const [healPanelOpen, setHealPanelOpen] = useState(false);
  const healPanelOpenRef = useRef(false);
  const [healOptions, setHealOptions] = useState<HealOption[]>([]);
  const [healPacksLoading, setHealPacksLoading] = useState(false);
  const [healUsing, setHealUsing] = useState(false);
  const closeHealPanel = useCallback(() => {
    healPanelOpenRef.current = false;
    setHealPanelOpen(false);
    lastActivityRef.current = Date.now();
  }, []);
  // Owned pack counts cached in memory so the panel opens instantly; refreshed in the background.
  const ownedPacksRef = useRef<Record<string, number> | null>(null);
  const fetchOwnedPacks = useCallback(async (): Promise<Record<string, number>> => {
    const { data: { session } } = await supabase.auth.getSession();
    const owned: Record<string, number> = {};
    if (session?.user) {
      const { data, error } = await supabase.from("player_inventory").select("item_id, quantity")
        .eq("user_id", session.user.id).eq("item_type", "health_pack");
      if (error) throw error;
      (data ?? []).forEach((r) => { owned[r.item_id] = (owned[r.item_id] ?? 0) + (r.quantity ?? 0); });
    }
    ownedPacksRef.current = owned;
    return owned;
  }, []);
  const buildHealOptions = useCallback((owned: Record<string, number>): HealOption[] => {
    const queued: { itemId: string }[] = JSON.parse(localStorage.getItem("pendingHealthPacks") || "[]");
    return HEAL_TIERS.map((t) => {
      const q = queued.filter((p) => p.itemId === t.key).length;
      return { ...t, queued: q, count: (owned[t.key] ?? 0) + q };
    }).filter((o) => o.count > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { fetchOwnedPacks().catch((err) => console.error("Health pack prefetch error:", err)); }, [fetchOwnedPacks]);
  const openHealPanel = useCallback(async () => {
    if (healPanelOpenRef.current || !playerRef.current || playerRef.current.hp <= 0) return;
    healPanelOpenRef.current = true;
    const gs = gameStateRef.current;
    Object.keys(gs.keys || {}).forEach((k) => { gs.keys[k] = false; });
    if (gs.mouse) gs.mouse.down = false;
    setHealPanelOpen(true);
    const cached = ownedPacksRef.current;
    if (cached) {
      setHealOptions(buildHealOptions(cached));
      setHealPacksLoading(false);
    } else {
      setHealPacksLoading(true);
    }
    try {
      const owned = await fetchOwnedPacks();
      if (healPanelOpenRef.current) setHealOptions(buildHealOptions(owned));
    } catch (err) {
      console.error("Health pack load error:", err);
      if (!cached) setHealOptions([]);
    } finally {
      setHealPacksLoading(false);
    }
  }, [fetchOwnedPacks, buildHealOptions]);
  const useHealOption = useCallback(async (o: HealOption) => {
    const player = playerRef.current;
    if (!player || healUsing) return;
    setHealUsing(true);
    try {
      if (o.queued > 0) {
        // Already paid for (queued from the inventory) — consume from the queue.
        const queued: { itemId: string }[] = JSON.parse(localStorage.getItem("pendingHealthPacks") || "[]");
        const idx = queued.findIndex((p) => p.itemId === o.key);
        if (idx === -1) throw new Error("Pack not found");
        queued.splice(idx, 1);
        localStorage.setItem("pendingHealthPacks", JSON.stringify(queued));
      } else {
        const { data: { session } } = await supabase.auth.getSession();
        const user = session?.user;
        if (!user) throw new Error("Not signed in");
        const { data, error } = await supabase.rpc("consume_health_pack", { _item_id: o.key });
        if (error) throw error;
        if (!data) throw new Error("You don't own this pack anymore");
        if (ownedPacksRef.current) ownedPacksRef.current[o.key] = Math.max(0, (ownedPacksRef.current[o.key] ?? 0) - 1);
      }
      player.hp = Math.min(player.maxHp ?? 100, player.hp + o.heal);
      setHealth(player.hp);
      toast.success(`Used ${o.label}! +${o.heal} HP`);
      closeHealPanel();
    } catch (err: any) {
      toast.error(err?.message || "Failed to use health pack");
    } finally {
      setHealUsing(false);
    }
  }, [healUsing, closeHealPanel]);
  const openHealPanelRef = useRef(openHealPanel);
  openHealPanelRef.current = openHealPanel;
  const closeHealPanelRef = useRef(closeHealPanel);
  closeHealPanelRef.current = closeHealPanel;

  // Debug clips: Beta Testers, Moderators, Teachers, Admins and Owners get debug info in their clips.
  const [debugClips, setDebugClips] = useState(false);
  const debugClipsRef = useRef(false);
  const clipCanvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const [{ data: roles }, { data: beta }] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", user.id)
          .in("role", ["moderator", "teacher", "admin", "owner"]),
        supabase.from("beta_testers").select("id").eq("user_id", user.id).maybeSingle(),
      ]);
      const allowed = (roles?.length ?? 0) > 0 || !!beta;
      if (!cancelled) { debugClipsRef.current = allowed; setDebugClips(allowed); }
    })();
    return () => { cancelled = true; };
  }, []);
  const gameStartTimeRef = useRef(Date.now());
  const antiCheatBanTriggeredRef = useRef(false);
  const antiCheatRef = useRef({ ...DEFAULT_ANTI_CHEAT });
  const shotsFiredRef = useRef(0);
  const shotsHitRef = useRef(0);
  const flamethrowerKillsRef = useRef(0);
  const warningCountRef = useRef(0);
  const aimbotActiveRef = useRef(false);
  const [aimbotOn, setAimbotOn] = useState(false);
  
  const { players, updatePlayerPosition, broadcastBullet, otherPlayersBullets, isHost, sharedEnemies, broadcastEnemyUpdate, broadcastEnemyKilled, coopMode } = useMultiplayer(mode, roomCode, username);
  const soloVariant = SOLO_MODE_VARIANTS[mode as CustomSoloMode];
  const localPartyIdRef = useRef(`party_${crypto.randomUUID()}`);
  const { updateLocalState: updatePartyState, broadcastBullets: broadcastPartyBullets, broadcastMelee: broadcastPartyMelee, drawRemotePlayers: drawPartyPlayers, checkRemoteBulletCollisions: checkPartyBulletHits, isActive: partyActive } = usePartySync(partyCode, localPartyIdRef.current, username, mode);

  // Use refs for volatile values to prevent game loop re-initialization
  const unlockedWeaponsRef = useRef(unlockedWeapons);
  unlockedWeaponsRef.current = unlockedWeapons;
  const playersRef = useRef(players);
  playersRef.current = players;
  const otherPlayersBulletsRef = useRef(otherPlayersBullets);
  otherPlayersBulletsRef.current = otherPlayersBullets;
  const isHostRef = useRef(isHost);
  isHostRef.current = isHost;
  const sharedEnemiesRef = useRef(sharedEnemies);
  sharedEnemiesRef.current = sharedEnemies;
  const coopModeRef = useRef(coopMode);
  coopModeRef.current = coopMode;
  const broadcastBulletRef = useRef(broadcastBullet);
  broadcastBulletRef.current = broadcastBullet;
  const broadcastEnemyUpdateRef = useRef(broadcastEnemyUpdate);
  broadcastEnemyUpdateRef.current = broadcastEnemyUpdate;
  const broadcastEnemyKilledRef = useRef(broadcastEnemyKilled);
  broadcastEnemyKilledRef.current = broadcastEnemyKilled;
  const playerSkinRef = useRef(playerSkin);
  playerSkinRef.current = playerSkin;
  const customSkinImageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const resolveCustomSkinImage = (skinValue: string) => {
    if (!skinValue.startsWith("custom:")) return null;
    const parts = skinValue.split(":");
    if (parts.length < 3) return null;
    const skinId = parts[1];
    const imageData = parts.slice(2).join(":");
    const cache = customSkinImageCacheRef.current;
    const cached = cache.get(skinId!);
    if (cached) return cached;
    const image = new Image();
    image.src = imageData;
    cache.set(skinId!, image);
    return image;
  };
  const scoreRef = useRef(score);
  scoreRef.current = score;
  const killsRef = useRef(kills);
  killsRef.current = kills;
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  const gameSavedRef = useRef(false);
  // Wall building (Q): shared across modes; materials saved on the account.
  const wb = useWallBuilder(kills);
  const playerPosRef = useRef({ x: 0, y: 0, r: 14, angle: 0 });
  const deathsRef = useRef(deaths);
  deathsRef.current = deaths;
  // Survival Night: save this session's kills/deaths once (shown on My Stats).
  const nightStatsSavedRef = useRef(false);
  const saveNightStats = async () => {
    if (mode !== "survivalnight" || nightStatsSavedRef.current) return;
    const k = killsRef.current, d = deathsRef.current;
    if (k <= 0 && d <= 0) return;
    nightStatsSavedRef.current = true;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { nightStatsSavedRef.current = false; return; }
    const { error } = await supabase.from("kill_stats").insert({ user_id: user.id, kills: k, deaths: d });
    if (error) { nightStatsSavedRef.current = false; console.error("Survival Night stats save failed:", error); }
  };
  const saveNightStatsRef = useRef(saveNightStats);
  saveNightStatsRef.current = saveNightStats;
  useEffect(() => () => { void saveNightStatsRef.current(); }, []);

  // Load anti-cheat settings from DB
  useEffect(() => {
    const loadAntiCheatSettings = async () => {
      try {
        const { data } = await supabase
          .from("anti_cheat_settings" as any)
          .select("*")
          .eq("id", "00000000-0000-0000-0000-000000000002")
          .maybeSingle();
        if (data) {
          const d = data as any;
          antiCheatRef.current = {
            maxSessionScore: d.max_session_score,
            maxScorePerMinute: d.max_score_per_minute,
            maxMapBoundsMultiplier: d.max_map_bounds_multiplier,
            maxAfkMs: d.max_afk_ms,
            banHours: d.ban_hours,
            maxAccuracyPercent: d.max_accuracy_percent,
            maxFlamethrowerKills: d.max_flamethrower_kills,
            warningsBeforeBan: d.warnings_before_ban,
            enabled: d.enabled,
          };
        }
      } catch (err) {
        console.error("Failed to load anti-cheat settings:", err);
      }
    };
    loadAntiCheatSettings();

    // Load existing warning count
    const loadWarnings = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { count } = await supabase
          .from("anti_cheat_warnings" as any)
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id);
        warningCountRef.current = count || 0;
      } catch (err) {
        console.error("Failed to load warnings:", err);
      }
    };
    loadWarnings();
  }, []);

  const warnOrBan = useCallback(async (reason: string) => {
    if (antiCheatBanTriggeredRef.current) return;
    if (!antiCheatRef.current.enabled) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Check if user is owner - owners are exempt
      const { data: ownerCheck } = await supabase.rpc("is_owner", { _user_id: user.id });
      if (ownerCheck) return;

      warningCountRef.current += 1;

      // Insert warning record (kept for compatibility / admin visibility)
      await (supabase.from("anti_cheat_warnings" as any) as any).insert({
        user_id: user.id,
        reason: reason,
        warning_number: warningCountRef.current,
      });

      // Record an OFFEND via RPC — auto-bans at 2+ offends with a duration
      // looked up from ban_reason_durations (e.g. macros=14d, alt=7d, cheating=14d).
      const { data: rpcData, error: rpcError } = await (supabase.rpc as any)(
        "record_anti_cheat_offend",
        { _reason: reason }
      );
      if (rpcError) {
        console.error("record_anti_cheat_offend failed:", rpcError);
      }
      const banned = (rpcData as any)?.banned === true;
      const offends = Number((rpcData as any)?.offends ?? 0);
      const banHours = Number((rpcData as any)?.hours ?? 0);

      if (banned) {
        antiCheatBanTriggeredRef.current = true;
        const days = Math.round(banHours / 24);
        toast.error(`Anti-cheat: 2 offends reached — banned for ${days} day${days === 1 ? "" : "s"}.`);
        setGameOver(true);
        onBackRef.current();
      } else {
        const remaining = Math.max(0, 2 - offends);
        toast.warning(`⚠️ Anti-cheat offend ${offends}/2: ${reason}. ${remaining} more offend triggers an auto-ban.`, { duration: 8000 });
      }
    } catch (error) {
      console.error("Anti-cheat warning/ban failed:", error);
    }
  }, []);

  // Load special power from localStorage - check both equippedPower and selectedCustomSkin
  useEffect(() => {
    try {
      // First check equippedPower (set by InventoryModal)
      const equippedPower = localStorage.getItem("equippedPower");
      if (equippedPower) {
        specialPowerRef.current = equippedPower;
        
        if (equippedPower === "shield" && playerRef.current) {
          playerRef.current.hp = 125;
          playerRef.current.maxHp = 125;
          setHealth(125);
        }
      } else {
        // Fallback to selectedCustomSkin power
        const customSkinData = localStorage.getItem("selectedCustomSkin");
        if (customSkinData) {
          const parsed = JSON.parse(customSkinData);
          specialPowerRef.current = parsed.specialPower || null;
          
          if (parsed.specialPower === "shield" && playerRef.current) {
            playerRef.current.hp = 125;
            playerRef.current.maxHp = 125;
            setHealth(125);
          }
        }
      }
    } catch (e) {
      console.error("Error loading special power:", e);
    }
  }, []);

  // E Pierce activation (the overlay is only mounted in Solo mode)
  useEffect(() => {
    if (mode !== "solo") return;
    const onPierce = (ev: Event) => {
      const d = (ev as CustomEvent).detail || {};
      pierceConfigRef.current = {
        damageMultiplier: Number(d.damageMultiplier) || 2.5,
        maxEnemies: Number(d.maxEnemies) || 10,
        pushDistance: Number(d.pushDistance) || 5,
      };
      pierceUntilRef.current = performance.now() + (Number(d.durationMs) || 4000);
    };
    window.addEventListener("foodfps:pierce", onPierce);
    return () => window.removeEventListener("foodfps:pierce", onPierce);
  }, [mode]);

  // Check command permissions & owner status
  useEffect(() => {
    checkPermissions();
    checkOwnerStatus();
  }, []);

  const isAdminOrOwnerRef = useRef(false);
  const adminGunActiveRef = useRef(false);

  const checkOwnerStatus = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id).in("role", ["owner", "admin"]);
    if (data && data.length > 0) {
      isAdminOrOwnerRef.current = true;
      if (data.some(r => r.role === "owner")) setIsOwnerUser(true);
    }
  };

  // Ctrl key listener for crosshair cursor
  useEffect(() => {
    const handleCtrlDown = (e: KeyboardEvent) => {
      if (e.key === "Control") setCtrlHeld(true);
    };
    const handleCtrlUp = (e: KeyboardEvent) => {
      if (e.key === "Control") setCtrlHeld(false);
    };
    window.addEventListener("keydown", handleCtrlDown);
    window.addEventListener("keyup", handleCtrlUp);
    return () => {
      window.removeEventListener("keydown", handleCtrlDown);
      window.removeEventListener("keyup", handleCtrlUp);
    };
  }, []);

  // Add admin_gun to unlocked weapons for admin/owner users
  useEffect(() => {
    const addAdminGun = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id).in("role", ["owner", "admin"]);
      if (data && data.length > 0) {
        setUnlockedWeapons(prev => prev.includes("admin_gun") ? prev : [...prev, "admin_gun"]);
      }
    };
    addAdminGun();
  }, []);

  // ALL HAIL OWNER - listen for owner joining this game session
  const ownerHailActiveRef = useRef(false);
  const ownerHailTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ownerHailOverlay, setOwnerHailOverlay] = useState<string | null>(null);

  useEffect(() => {
    // Listen on the room code channel for owner_joined event
    const effectiveRoom = partyCode || roomCode;
    if (!effectiveRoom) return;

    const channel = supabase.channel(`owner-join-${effectiveRoom}`);
    channel.on("broadcast", { event: "owner_joined" }, (payload) => {
      const ownerName = payload["payload"]?.ownerName || "Owner";
      ownerHailActiveRef.current = true;
      setOwnerHailOverlay(`ALL HAIL ${ownerName.toUpperCase()}`);
      toast.success(`👑 ${ownerName} has entered the game!`, { duration: 4000 });

      // Clear after 3 seconds
      if (ownerHailTimerRef.current) clearTimeout(ownerHailTimerRef.current);
      ownerHailTimerRef.current = setTimeout(() => {
        ownerHailActiveRef.current = false;
        setOwnerHailOverlay(null);
      }, 3000);
    }).subscribe();

    return () => {
      channel.unsubscribe();
      if (ownerHailTimerRef.current) clearTimeout(ownerHailTimerRef.current);
    };
  }, [partyCode, roomCode]);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile('ontouchstart' in window || navigator.maxTouchPoints > 0);
      setDeviceProfile(getDeviceProfile());
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Touch control handlers
  const handleTouchMove = useCallback((dx: number, dy: number) => {
    touchMoveRef.current = { x: dx, y: dy };
  }, []);

  const handleTouchAim = useCallback((x: number, y: number) => {
    touchAimRef.current = { x, y };
  }, []);

  const handleTouchShoot = useCallback((shooting: boolean) => {
    touchShootingRef.current = shooting;
  }, []);

  const handleTouchReload = useCallback(() => {
    if (playerRef.current) {
      const weaponConfig = weaponOf(playerRef.current.weapon);
      playerRef.current.ammo = weaponConfig.maxAmmo;
      setAmmo(weaponConfig.maxAmmo);
    }
  }, []);

  // Apply admin abuse events
  useEffect(() => {
    const now = new Date();
    for (const event of adminAbuseEvents) {
      if (new Date(event.expires_at) > now) {
        if (event.event_type === "godmode") {
          adminStateRef.current.godMode = true;
        } else if (event.event_type === "all_weapons") {
          setUnlockedWeapons([...WEAPON_ORDER]);
        }
      }
    }
  }, [adminAbuseEvents]);

  const checkPermissions = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .single();

    if (roleData) {
      setHasPermission(true);
      adminStateRef.current.active = true;
      return;
    }

    const { data: permData } = await supabase
      .from("chat_permissions")
      .select("can_use_commands")
      .eq("user_id", user.id)
      .single();

    if (permData?.can_use_commands) {
      setHasPermission(true);
      adminStateRef.current.active = true;
    }
  };

  useEffect(() => {
    loadUserProgress();
  }, []);

  useEffect((): void | (() => void) => {
    if ((mode === "host" || mode === "join") && playerRef.current) {
      positionUpdateIntervalRef.current = setInterval(() => {
        if (playerRef.current) {
          updatePlayerPosition(
            playerRef.current.x,
            playerRef.current.y,
            playerRef.current.hp,
            playerRef.current.weapon,
            playerRef.current.angle
          );
        }
      }, 50);

      return () => {
        if (positionUpdateIntervalRef.current) {
          clearInterval(positionUpdateIntervalRef.current);
        }
      };
    }
  }, [mode, updatePlayerPosition]);

  const loadUserProgress = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setUnlockedWeapons(["pistol"]);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("total_score")
        .eq("user_id", user.id)
        .single();

      setTotalScore(profile?.total_score || 0);

      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
      const weaponRole = roles?.some(row => row.role === "owner") ? "owner" : "user";

      // Load equipped loadout from database
      const { data: loadout } = await supabase
        .from("equipped_loadout")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (loadout) {
        // Get weapons from slots
        const equippedWeapons = [
          loadout.slot_1,
          loadout.slot_2,
          loadout.slot_3,
          loadout.slot_4,
          loadout.slot_5,
        ].filter(Boolean) as Weapon[];

        // Filter out disabled weapons; if everything is disabled, fall back to pistol.
        const enabledEquipped = equippedWeapons.filter(w => isWeaponEnabled(w) && canEquipWeapon(w, weaponRole));
        setUnlockedWeapons(enabledEquipped.length > 0 ? enabledEquipped : ["pistol"]);
        console.log("Loaded equipped weapons:", enabledEquipped);
      } else {
        // Fallback to localStorage or pistol only
        const savedWeapons = localStorage.getItem("equippedWeapons");
        if (savedWeapons) {
          try {
            const parsed = (JSON.parse(savedWeapons) as Weapon[]).filter(w => isWeaponEnabled(w) && canEquipWeapon(w, weaponRole));
            setUnlockedWeapons(parsed.length > 0 ? parsed : ["pistol"]);
          } catch {
            setUnlockedWeapons(["pistol"]);
          }
        } else {
          setUnlockedWeapons(["pistol"]);
        }
      }
    } catch (error) {
      console.error("Error loading user progress:", error);
      setUnlockedWeapons(["pistol"]);
    }
  };

  const saveProgress = async (newScore: number) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || newScore <= 0) return;

      // Anti-cheat checks run on the raw earned score; the 100x event
      // multiplier is applied afterwards so legit boosted scores don't trip it.
      if (newScore > antiCheatRef.current.maxSessionScore) {
        await warnOrBan(`session score too high (${newScore})`);
        return;
      }

      const elapsedMinutes = Math.max((Date.now() - gameStartTimeRef.current) / 60000, 1 / 6);
      if (newScore / elapsedMinutes > antiCheatRef.current.maxScorePerMinute) {
        await warnOrBan(`score rate too high (${Math.round(newScore / elapsedMinutes)}/min)`);
        return;
      }

      const boostedScore = applyScoreEvent(newScore, adminAbuseEvents);

      // Fetch current score from database to avoid stale state issues
      const { data: currentProfile } = await supabase
        .from("profiles")
        .select("total_score")
        .eq("user_id", user.id)
        .single();

      const currentTotal = currentProfile?.total_score || 0;
      const newTotal = currentTotal + boostedScore;
      
      const { error } = await supabase
        .from("profiles")
        .update({ total_score: newTotal })
        .eq("user_id", user.id);

      if (error) {
        console.error("Error updating score:", error);
        return;
      }

      setTotalScore(newTotal);
      console.log(`Score saved: ${currentTotal} + ${boostedScore} = ${newTotal}`);

      const newlyUnlocked: Weapon[] = [];
      for (const weapon of WEAPON_ORDER) {
        if (weaponOf(weapon).unlockScore <= newTotal && !unlockedWeapons.includes(weapon)) {
          newlyUnlocked.push(weapon);
        }
      }

      if (newlyUnlocked.length > 0) {
        const updated = [...unlockedWeapons, ...newlyUnlocked];
        setUnlockedWeapons(updated);
        await supabase
          .from("player_progress")
          .update({ unlocked_weapons: updated })
          .eq("user_id", user.id);
        
        newlyUnlocked.forEach(w => {
          toast.success(`Weapon unlocked: ${weaponOf(w).name}!`);
        });
      }
    } catch (error) {
      console.error("Error saving progress:", error);
    }
  };

  const revivePlayer = useCallback(() => {
    if (playerRef.current) {
      const W = gameStateRef.current.W;
      const H = gameStateRef.current.H;
      playerRef.current.x = W / 2;
      playerRef.current.y = H / 2;
      const reviveHp = specialPowerRef.current === "shield" ? 125 : 100;
      playerRef.current.hp = reviveHp;
      playerRef.current.maxHp = reviveHp;
      setHealth(reviveHp);
      setGameOver(false);
      gameSavedRef.current = false;
      spawnTimeRef.current = performance.now();
      spawnImmunityRef.current = true;
      setSpawnImmunity(true);
      toast.success("Respawned!");
    }
  }, []);

  const handleCommand = useCallback((cmd: string) => {
    if (!hasPermission && !adminStateRef.current.active) return;

    if (cmd.startsWith("/godmode")) {
      adminStateRef.current.godMode = !adminStateRef.current.godMode;
      if (adminStateRef.current.godMode && playerRef.current) {
        playerRef.current.hp = 100;
        playerRef.current.ammo = 999;
        playerRef.current.maxAmmo = 999;
        setHealth(100);
        setAmmo(999);
        setMaxAmmo(999);
      }
    } else if (cmd.startsWith("/speed")) {
      const match = cmd.match(/\/speed\s+(\d+(?:\.\d+)?)/);
      if (match) {
        adminStateRef.current.speedMultiplier = parseFloat(match[1]!);
        toast.success(`Speed set to ${match[1]}x`);
      }
    } else if (cmd.startsWith("/nuke")) {
      gameStateRef.current.enemies.length = 0;
    } else if (cmd.startsWith("/rain ammo")) {
      for (let i = 0; i < 20; i++) {
        const rand = (min: number, max: number) => Math.random() * (max - min) + min;
        const { W, H } = gameStateRef.current;
        gameStateRef.current.pickups.push({ x: rand(80, W - 80), y: rand(80, H - 80), r: 10, amt: 10, ttl: 30 });
      }
    } else if (cmd.startsWith("/infiniteammo")) {
      adminStateRef.current.infiniteAmmo = !adminStateRef.current.infiniteAmmo;
    } else if (cmd.startsWith("/revive")) {
      revivePlayer();
    } else if (cmd.startsWith("/give")) {
      const allWeapons = [...WEAPON_ORDER];
      setUnlockedWeapons(allWeapons);
      toast.success("All weapons unlocked!");
    } else if (cmd.startsWith("/heal")) {
      const match = cmd.match(/\/heal\s+(\d+)/);
      const amount = match ? parseInt(match[1]!) : 100;
      if (playerRef.current) {
        playerRef.current.hp = Math.min(100, playerRef.current.hp + amount);
        setHealth(playerRef.current.hp);
        toast.success(`Healed ${amount} HP`);
      }
    } else if (cmd.startsWith("/spawn")) {
      const match = cmd.match(/\/spawn\s+(\d+)/);
      const count = match ? Math.min(50, parseInt(match[1]!)) : 5;
      const { W, H, enemies } = gameStateRef.current;
      const rand = (min: number, max: number) => Math.random() * (max - min) + min;
      for (let i = 0; i < count; i++) {
        const side = Math.floor(rand(0, 4));
        let x, y;
        if (side === 0) { x = rand(50, W - 50); y = -30; }
        else if (side === 1) { x = rand(50, W - 50); y = H + 30; }
        else if (side === 2) { x = -30; y = rand(50, H - 50); }
        else { x = W + 30; y = rand(50, H - 50); }
        const enemyId = `enemy_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        enemies.push({ id: enemyId, x, y, r: 16, speed: rand(40, 80), hp: 60, color: "#FF6B6B", stun: 0, lastHit: 0, lastShot: -1 });
      }
      toast.success(`Spawned ${count} enemies`);
    } else if (cmd.startsWith("/clear")) {
      gameStateRef.current.pickups.length = 0;
      toast.success("Cleared pickups");
    } else if (cmd.startsWith("/tp")) {
      const match = cmd.match(/\/tp\s+(\d+)\s+(\d+)/);
      if (match && playerRef.current) {
        playerRef.current.x = parseInt(match[1]!);
        playerRef.current.y = parseInt(match[2]!);
        toast.success(`Teleported to (${match[1]}, ${match[2]})`);
      }
    } else if (cmd.startsWith("/score")) {
      const match = cmd.match(/\/score\s+(\d+)/);
      if (match) {
        const amount = parseInt(match[1]!);
        setScore(prev => prev + amount);
        if (playerRef.current) playerRef.current.score += amount;
        toast.success(`Added ${amount} score`);
      }
    } else if (cmd.startsWith("/join")) {
      setOnlinePlayersOpen(true);
    } else if (cmd.startsWith("/shield")) {
      // Add temporary invincibility for 10 seconds
      if (playerRef.current) {
        const originalGodMode = adminStateRef.current.godMode;
        adminStateRef.current.godMode = true;
        toast.success("Shield activated for 10 seconds!");
        setTimeout(() => {
          adminStateRef.current.godMode = originalGodMode;
          toast.info("Shield expired");
        }, 10000);
      }
    } else if (cmd.startsWith("/freeze")) {
      // Freeze all enemies for 5 seconds by setting their speed to 0
      gameStateRef.current.enemies.forEach((e: any) => {
        e.originalSpeed = e.speed;
        e.speed = 0;
      });
      toast.success("Enemies frozen for 5 seconds!");
      setTimeout(() => {
        gameStateRef.current.enemies.forEach((e: any) => {
          if (e.originalSpeed) e.speed = e.originalSpeed;
        });
        toast.info("Enemies unfrozen");
      }, 5000);
    } else if (cmd.startsWith("/size")) {
      if (playerRef.current) {
        const match = cmd.match(/\/size\s+(small|big)/i);
        if (match) {
          const size = match[1]!.toLowerCase();
          playerRef.current.r = size === "small" ? 8 : size === "big" ? 24 : 14;
          toast.success(`Size set to ${size}`);
        } else {
          toast.error("Usage: /size [small/big]");
        }
      }
    } else if (cmd.startsWith("/explode")) {
      // Create explosion effect
      if (playerRef.current) {
        const { x, y } = playerRef.current;
        // Kill nearby enemies
        gameStateRef.current.enemies = gameStateRef.current.enemies.filter((e: any) => {
          const dist = Math.hypot(e.x - x, e.y - y);
          if (dist < 150) {
            setScore(prev => prev + 10);
            return false;
          }
          return true;
        });
        toast.success("BOOM! Explosion created!");
      }
    } else if (cmd.startsWith("/coins")) {
      const match = cmd.match(/\/coins\s+(\d+)/);
      if (match) {
        const amount = parseInt(match[1]!);
        addCurrency(amount, 0, 0);
        toast.success(`Added ${amount} coins!`);
      }
    } else if (cmd.startsWith("/gems")) {
      const match = cmd.match(/\/gems\s+(\d+)/);
      if (match) {
        const amount = parseInt(match[1]!);
        addCurrency(0, amount, 0);
        toast.success(`Added ${amount} gems!`);
      }
    } else if (cmd.startsWith("/gold")) {
      const match = cmd.match(/\/gold\s+(\d+)/);
      if (match) {
        const amount = parseInt(match[1]!);
        addCurrency(0, 0, amount);
        toast.success(`Added ${amount} gold!`);
      }
    } else if (cmd.startsWith("/laser")) {
      // Fire a powerful laser beam that kills all enemies in a line
      if (playerRef.current) {
        const { x, y, angle } = playerRef.current;
        gameStateRef.current.enemies = gameStateRef.current.enemies.filter((e: any) => {
          const dx = e.x - x, dy = e.y - y;
          const dist = Math.hypot(dx, dy);
          const angleToEnemy = Math.atan2(dy, dx);
          const angleDiff = Math.abs(angleToEnemy - angle);
          if (dist < 500 && angleDiff < 0.3) {
            setScore(prev => prev + 10);
            setKills(prev => prev + 1);
            return false;
          }
          return true;
        });
        toast.success("⚡ Laser beam fired!");
      }
    } else if (cmd.startsWith("/slowmo")) {
      // Slow all enemies for 8 seconds
      gameStateRef.current.enemies.forEach((e: any) => {
        e.originalSpeed = e.originalSpeed || e.speed;
        e.speed = e.speed * 0.3;
      });
      toast.success("🐌 Slow motion for 8 seconds!");
      setTimeout(() => {
        gameStateRef.current.enemies.forEach((e: any) => {
          if (e.originalSpeed) { e.speed = e.originalSpeed; e.originalSpeed = undefined; }
        });
        toast.info("Slow motion ended");
      }, 8000);
    } else if (cmd.startsWith("/cloak")) {
      // Make player invisible (enemies don't target for 10s)
      if (playerRef.current) {
        playerRef.current.cloaked = true;
        toast.success("🫥 Cloak active for 10 seconds! Enemies won't target you.");
        setTimeout(() => {
          if (playerRef.current) playerRef.current.cloaked = false;
          toast.info("Cloak expired");
        }, 10000);
      }
    } else if (cmd.startsWith("/magnet")) {
      // Pull all pickups to player
      if (playerRef.current) {
        gameStateRef.current.pickups.forEach((p: any) => {
          p.x = playerRef.current.x;
          p.y = playerRef.current.y;
        });
        toast.success("🧲 Magnet activated! All pickups pulled to you.");
      }
    } else if (cmd.startsWith("/doubledmg")) {
      // Double damage for 15 seconds
      specialPowerRef.current = "double_damage";
      toast.success("💥 Double damage for 15 seconds!");
      setTimeout(() => {
        specialPowerRef.current = null;
        toast.info("Double damage expired");
      }, 15000);
    } else if (cmd.startsWith("/maxhp")) {
      const match = cmd.match(/\/maxhp\s+(\d+)/);
      if (match && playerRef.current) {
        const amount = parseInt(match[1]!);
        playerRef.current.maxHp = amount;
        playerRef.current.hp = amount;
        setHealth(amount);
        toast.success(`Max HP set to ${amount}!`);
      }
    } else if (cmd.startsWith("/weather")) {
      toast.success("🌤️ Weather: Clear skies, perfect conditions for battle!");
    }
  }, [hasPermission, revivePlayer]);

  // Helper to add currency
  const addCurrency = async (coins: number, gems: number, gold: number) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.rpc("add_player_currency", {
        _user_id: user.id,
        _coins: coins,
        _gems: gems,
        _gold: gold
      });
    }
  };

  useEffect(() => subscribeLiveEvents(() => { liveFxRef.current = liveEffects(); }), []);

  useEffect(() => {
    // Read live events through the ref so toggles (and the first load) apply mid-match.
    const LIVE_FX_REF = liveFxRef;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = deviceProfile.canvasWidth;
    canvas.height = deviceProfile.canvasHeight;
    let W = canvas.width;
    let H = canvas.height;
    gameStateRef.current.W = W;
    gameStateRef.current.H = H;

    spawnTimeRef.current = performance.now();
    gameStartTimeRef.current = Date.now();
    lastActivityRef.current = Date.now();
    spawnImmunityRef.current = true;
    setSpawnImmunity(true);

    // Persist keys and mouse across re-initializations to prevent shooting/movement disable
    let keys: Record<string, boolean> = gameStateRef.current.keys || {};
    let mouse = gameStateRef.current.mouse || { x: W / 2, y: H / 2, down: false };

    // Preserve player position across re-initializations to prevent teleportation bug
    const prevPlayer = playerRef.current;
    const player = {
      x: prevPlayer ? prevPlayer.x : W / 2,
      y: prevPlayer ? prevPlayer.y : H / 2,
      r: soloVariant?.playerRadius ?? 14,
      speed: 180 * (soloVariant?.playerSpeedMult ?? 1),
      angle: prevPlayer ? prevPlayer.angle : 0,
      weapon: prevPlayer ? prevPlayer.weapon : "pistol" as Weapon,
      lastShot: prevPlayer ? prevPlayer.lastShot : -1,
      lastMelee: prevPlayer ? prevPlayer.lastMelee : -1,
      hp: prevPlayer ? prevPlayer.hp : 100,
      maxHp: prevPlayer ? prevPlayer.maxHp : 100,
      score: prevPlayer ? prevPlayer.score : 0,
      ammo: prevPlayer ? prevPlayer.ammo : 10,
      maxAmmo: prevPlayer ? prevPlayer.maxAmmo : 10,
      cloaked: prevPlayer ? prevPlayer.cloaked : false,
    };

    if (!prevPlayer && specialPowerRef.current === "shield") {
      player.hp = 125;
      player.maxHp = 125;
      setHealth(125);
    }
    playerRef.current = player;

    // Preserve enemies and game state across re-initializations
    let bullets: any[] = [];
    let enemyBullets: any[] = [];
    let enemies: any[] = gameStateRef.current.enemies?.length > 0 ? gameStateRef.current.enemies : [];
    let pickups: any[] = gameStateRef.current.pickups?.length > 0 ? gameStateRef.current.pickups : [];
    let particles: any[] = [];
    // Thanksgiving event: colorful autumn leaves drifting down the screen.
    const LEAF_COLORS = ["#E8862E", "#D94F2B", "#F2C14E", "#A63D1E", "#8FB339"];
    let leaves: any[] = [];
    const spawnLeaf = (anywhere: boolean) => {
      leaves.push({
        x: rand(0, W), y: anywhere ? rand(0, H) : -12,
        vy: rand(30, 70), sway: rand(20, 60), phase: rand(0, Math.PI * 2),
        size: rand(3, 6), rot: rand(0, Math.PI * 2), spin: rand(-2, 2),
        color: LEAF_COLORS[Math.floor(rand(0, LEAF_COLORS.length))],
      });
    };
    let time = 0;
    wb.wallsRef.current = []; // walls last one match
    let lastSpawn = 0;
    let enemySpawnInterval = soloVariant?.spawnInterval ?? (mode === "zombie" ? 1.0 : mode === "survival" ? 2.5 : mode === "infection" ? 3.0 : 2.0);
    let waveNumber = 1;
    let waveEnemiesRemaining = 0;
    let arenaKillTarget = 25;
    let ctfPlayerScore = 0;
    let ctfEnemyScore = 0;
    let ctfPlayerFlag = { x: 100, y: H / 2, captured: false };
    let ctfEnemyFlag = { x: W - 100, y: H / 2, captured: false };
    let ctfCarryingFlag = false;
    let modeWon = false;

    gameStateRef.current.enemies = enemies;
    gameStateRef.current.pickups = pickups;

    const rand = (min: number, max: number) => Math.random() * (max - min) + min;

    const expandMap = () => {
      gameStateRef.current.mapBoundsMultiplier += 0.1;
    };

    // Survival Night: wave number from elapsed time (1, 2, 3, ...).
    const getNightWave = () => soloVariant?.waveSeconds ? 1 + Math.floor(time / soloVariant.waveSeconds) : 1;

    const getEnemyHp = () => {
      const dbg = debugOverridesRef.current;
      if (dbg.active && dbg.enemyHealth > 0) return dbg.enemyHealth;
      const baseHp = mode === "survival" ? 60 + waveNumber * 15 : mode === "zombie" ? 40 : mode === "infection" ? 80 : 60;
      return baseHp * (soloVariant?.enemyHpMult ?? 1) * (soloVariant?.waveSeconds ? 1 + (getNightWave() - 1) * 0.2 : 1);
    };

    const getEnemySpeed = () => {
      const dbg = debugOverridesRef.current;
      const baseSpeed = mode === "zombie" ? rand(20, 50) : mode === "survival" ? rand(40 + waveNumber * 3, 80 + waveNumber * 5) : mode === "infection" ? rand(50, 90) : rand(40, 80);
      const speed = baseSpeed * (soloVariant?.enemySpeedMult ?? 1) * (soloVariant?.waveSeconds ? Math.min(2, 1 + (getNightWave() - 1) * 0.08) : 1) * (LIVE_FX_REF.current.sugarRush ? 1.25 : 1) * (LIVE_FX_REF.current.slowEnemies ? 0.6 : 1);
      return dbg.active ? speed * dbg.enemySpeed : speed;
    };

    const getEnemyColor = () => {
      if (soloVariant) return soloVariant.enemyColor;
      if (mode === "zombie") return "#4CAF50";
      if (mode === "infection") return "#9C27B0";
      if (mode === "ctf") return "#2196F3";
      return "#FF6B6B";
    };

    const spawnEnemy = () => {
      const mult = gameStateRef.current.mapBoundsMultiplier;
      const side = Math.floor(rand(0, 4));
      let x, y;
      if (side === 0) { x = rand(-40 * mult, W * mult + 40); y = -30 * mult; }
      else if (side === 1) { x = rand(-40 * mult, W * mult + 40); y = H * mult + 30; }
      else if (side === 2) { x = -30 * mult; y = rand(-40 * mult, H * mult + 40); }
      else { x = W * mult + 30; y = rand(-40 * mult, H * mult + 40); }
      const enemyId = `enemy_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const canShoot = mode !== "zombie";
      const hp = getEnemyHp();
      // Anniversary: enemies spawn in random sizes — tiny ones are fast and weak, giants are slow and tanky.
      const scale = enemyScale(LIVE_FX_REF.current);
      const baseR = soloVariant?.enemyRadius ?? (mode === "zombie" ? 18 : 16);
      const scaledHp = Math.round(hp * scale);
      enemies.push({ id: enemyId, x, y, r: baseR * scale, speed: getEnemySpeed() / scale, hp: scaledHp, maxHp: scaledHp, color: getEnemyColor(), stun: 0, lastHit: 0, lastShot: canShoot ? -1 : 99999 });
    };

    const spawnPickup = () => {
      pickups.push({ x: rand(80, W - 80), y: rand(80, H - 80), r: 10, amt: 3, ttl: 20 });
    };

    const spawnParticles = (x: number, y: number, color: string, count = 10) => {
      for (let i = 0; i < count; i++) {
        particles.push({ x, y, vx: rand(-120, 120), vy: rand(-120, 120), life: rand(0.3, 0.9), color });
      }
    };

    // Kill burst: during the anniversary, kills pop into a bigger multicolor confetti burst.
    const killBurst = (x: number, y: number, color: string, count: number) => {
      if (!LIVE_FX_REF.current.confetti) { spawnParticles(x, y, color, count); return; }
      for (let i = 0; i < count * 2; i++) {
        spawnParticles(x, y, CONFETTI_COLORS[i % CONFETTI_COLORS.length]!, 1);
      }
    };

    const tryShoot = (t: number) => {
      const weapon = weaponOf(player.weapon);
      const isMultiplayerCoopMelee = (mode === "host" || mode === "join") && coopModeRef.current;
      
      // Admin Gun: cycling profiles + godmode + infinite ammo
      const isAdminGun = player.weapon === "admin_gun";
      if (isAdminGun) {
        adminGunActiveRef.current = true;
        adminStateRef.current.godMode = true;
        adminStateRef.current.infiniteAmmo = true;
      } else if (adminGunActiveRef.current) {
        // Was admin gun, switched away — disable godmode
        adminGunActiveRef.current = false;
        adminStateRef.current.godMode = false;
        adminStateRef.current.infiniteAmmo = false;
      }

      if (weapon.isMelee && !isAdminGun) {
        if (mouse.down && !wb.buildModeRef.current && t - player.lastMelee >= weapon.fireRate) {
          player.lastMelee = t;
          const meleeRange = 50;
          spawnParticles(player.x + Math.cos(player.angle) * meleeRange, player.y + Math.sin(player.angle) * meleeRange, weapon.color, 10);
          
          for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            const dx = e.x - player.x;
            const dy = e.y - player.y;
            const dist = Math.hypot(dx, dy);
            const angleToEnemy = Math.atan2(dy, dx);
            const angleDiff = Math.abs(angleToEnemy - player.angle);
            
            if (dist <= meleeRange && angleDiff < 0.5) {
              const damageMultiplier = specialPowerRef.current === "double_damage" ? 2 : 1;
              e.hp -= matchPotionDamage(weapon.damage * damageMultiplier);
              e.stun = 0.6;
              spawnParticles(e.x, e.y, weapon.color, 12);
              if (e.hp <= 0) {
                killBurst(e.x, e.y, "#FF6B6B", 20);
                setScore(prev => {
                  const dbgScoreMult = debugOverridesRef.current.active ? debugOverridesRef.current.scoreMultiplier : 1;
                  const newScore = prev + Math.round(10 * (soloVariant?.scoreMult ?? 1) * dbgScoreMult);
                  player.score = newScore;
                  return newScore;
                });
                setKills(prev => prev + 1);
                if (Math.random() < (soloVariant?.pickupChance ?? 0.35)) pickups.push({ x: e.x, y: e.y, r: 10, amt: 2, ttl: 18 });
                if (soloVariant?.lifeSteal && player.hp > 0) {
                  player.hp = Math.min(player.maxHp, player.hp + soloVariant.lifeSteal);
                  setHealth(player.hp);
                }
                if (isMultiplayerCoopMelee && e.id) {
                  broadcastEnemyKilledRef.current(e.id, username);
                }
                enemies.splice(i, 1);
              }
            }
          }
        }
        return;
      }

      // Get effective weapon stats (admin gun uses cycling profiles)
      let effectiveFireRate: number;
      let effectiveDamage: number;
      let effectiveSpeed: number;
      let effectiveSpread: number;
      let effectiveColor: string;
      let effectiveRadius: number;
      let effectiveCount: number;

      if (isAdminGun) {
        const profile = getAdminGunProfile(t);
        effectiveFireRate = profile.fireRate;
        effectiveDamage = profile.damage;
        effectiveSpeed = profile.speed;
        effectiveSpread = profile.spread;
        effectiveColor = profile.color;
        effectiveRadius = profile.radius;
        effectiveCount = profile.count;
      } else {
        effectiveFireRate = weapon.fireRate;
        effectiveDamage = weapon.damage;
        effectiveSpeed = weapon.bulletSpeed;
        effectiveSpread = weapon.spread;
        effectiveColor = weapon.color;
        effectiveRadius = player.weapon === "sniper" ? 6 : 8;
        effectiveCount = Math.max(1, Math.floor(weapon.bulletsPerShot ?? (player.weapon === "shotgun" ? 5 : 1)));
      }

      const fireRate = (adminStateRef.current.godMode && !isAdminGun) ? 0 : effectiveFireRate;
      const hasInfiniteAmmo = adminStateRef.current.godMode || adminStateRef.current.infiniteAmmo || isAdminGun || LIVE_FX_REF.current.infiniteAmmo;
      if (mouse.down && !wb.buildModeRef.current && t - player.lastShot >= fireRate && (hasInfiniteAmmo || player.ammo > 0)) {
        player.lastShot = t;
        if (!hasInfiniteAmmo) {
          player.ammo--;
          setAmmo(player.ammo);
        }

        for (let i = 0; i < effectiveCount; i++) {
          const ang = player.angle;
          const spread = effectiveSpread * (Math.PI / 180);
          const finalAngle = ang + rand(-spread, spread);
          const speed = effectiveSpeed * (soloVariant?.bulletSpeedMult ?? 1);
          const damageMultiplier = specialPowerRef.current === "double_damage" ? 2 : 1;
          const piercing = mode === "solo" && performance.now() < pierceUntilRef.current;
          const pierceDmgMult = piercing ? pierceConfigRef.current.damageMultiplier : 1;
          const newBullet: any = {
            x: player.x + Math.cos(ang) * player.r * 1.6,
            y: player.y + Math.sin(ang) * player.r * 1.6,
            vx: Math.cos(finalAngle) * speed,
            vy: Math.sin(finalAngle) * speed,
            r: effectiveRadius,
            life: 2.5,
            dmg: matchPotionDamage(effectiveDamage * damageMultiplier * pierceDmgMult),
            color: piercing ? "#58f6ff" : effectiveColor,
            createdAt: t,
          };
          if (piercing) {
            newBullet.pierceLeft = pierceConfigRef.current.maxEnemies;
            newBullet.pushDistance = pierceConfigRef.current.pushDistance;
            newBullet.hitSet = new Set<any>();
          }
          bullets.push(newBullet);
          
          if (mode === "host" || mode === "join") {
            broadcastBulletRef.current({
              x: newBullet.x,
              y: newBullet.y,
              vx: newBullet.vx,
              vy: newBullet.vy,
              r: newBullet.r,
              life: newBullet.life,
              dmg: newBullet.dmg,
              color: newBullet.color,
            });
          }
        }
        spawnParticles(player.x + Math.cos(player.angle) * player.r * 1.6, player.y + Math.sin(player.angle) * player.r * 1.6, effectiveColor, 6);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      lastActivityRef.current = Date.now();
      // While the health pack panel is open, only H / Esc (close) do anything.
      if (healPanelOpenRef.current) {
        const k = e.key.toLowerCase();
        if (k === "h" || k === "escape") closeHealPanelRef.current();
        return;
      }
      keys[e.key.toLowerCase()] = true;

      // F9 - Owner aimbot toggle for 2D
      if (e.key === "F9") {
        e.preventDefault();
        if (isOwnerUser) {
          aimbotActiveRef.current = !aimbotActiveRef.current;
          setAimbotOn(aimbotActiveRef.current);
          toast.info(`2D Aimbot ${aimbotActiveRef.current ? "ON 🎯" : "OFF"}`);
        }
      }
      if (e.key.toLowerCase() === "r" && player.ammo < player.maxAmmo && !weaponOf(player.weapon).isMelee) {
        player.ammo = player.maxAmmo;
        setAmmo(player.ammo);
      }
      
      // Handle teleport power with SHIFT key
      if (e.key.toLowerCase() === "shift" && specialPowerRef.current === "teleport") {
        const now = performance.now();
        if (now - teleportCooldownRef.current >= 3000) { // 3 second cooldown
          teleportCooldownRef.current = now;
          const teleportDist = 150;
          const newX = player.x + Math.cos(player.angle) * teleportDist;
          const newY = player.y + Math.sin(player.angle) * teleportDist;
          const mult = gameStateRef.current.mapBoundsMultiplier;
          player.x = Math.max(20, Math.min(W * mult - 20, newX));
          player.y = Math.max(20, Math.min(H * mult - 20, newY));
          spawnParticles(player.x, player.y, "#00FFFF", 20);
          toast.info("Teleported!");
        } else {
          const remaining = Math.ceil((3000 - (now - teleportCooldownRef.current)) / 1000);
          toast.error(`Teleport on cooldown: ${remaining}s`);
        }
      }
      
      // Handle H key: open the health pack panel (pauses the game)
      if (e.key.toLowerCase() === "h") {
        openHealPanelRef.current();
      }
      
      const keyNum = parseInt(e.key);
      if (keyNum >= 1 && keyNum <= unlockedWeaponsRef.current.length) {
        const weapon = unlockedWeaponsRef.current[keyNum - 1];
        if (weapon) {
          player.weapon = weapon;
          const weaponConfig = weaponOf(weapon);
          player.ammo = weaponConfig.ammo;
          player.maxAmmo = weaponConfig.maxAmmo;
          setCurrentWeapon(weapon);
          setAmmo(player.ammo);
          setMaxAmmo(player.maxAmmo);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      lastActivityRef.current = Date.now();
      keys[e.key.toLowerCase()] = false;
    };

    const handleMouseMove = (e: MouseEvent) => {
      lastActivityRef.current = Date.now();
      const rect = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
      mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
    };

    const handleMouseDown = (e: MouseEvent) => {
      lastActivityRef.current = Date.now();
      if (e.button !== 0) return;
      // Build mode: a click places a wall instead of shooting.
      if (wb.buildModeRef.current) { if (player.hp > 0) wb.tryPlace(player.x, player.y, player.r, player.angle); return; }
      mouse.down = true;
    };

    const handleMouseUp = (e: MouseEvent) => {
      lastActivityRef.current = Date.now();
      if (e.button === 0) mouse.down = false;
    };
    const releaseHeldInput = () => { mouse.down = false; touchShootingRef.current = false; };
    window.addEventListener("mouseup", releaseHeldInput, true);
    window.addEventListener("pointercancel", releaseHeldInput, true);
    window.addEventListener("blur", releaseHeldInput);

    // Global activity listener — any input anywhere counts as "not AFK".
    // This prevents false positives when the cursor leaves the canvas, when
    // overlays/modals capture input, or when the player uses touch.
    const handleAnyActivity = () => {
      lastActivityRef.current = Date.now();
    };
    // When the tab regains visibility, reset the AFK timer — time spent
    // backgrounded must NOT be counted as AFK abuse.
    const handleVisibility = () => {
      releaseHeldInput();
      if (!document.hidden) lastActivityRef.current = Date.now();
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("mousemove", handleAnyActivity, { passive: true });
    window.addEventListener("mousedown", handleAnyActivity, { passive: true });
    window.addEventListener("touchstart", handleAnyActivity, { passive: true });
    window.addEventListener("touchmove", handleAnyActivity, { passive: true });
    window.addEventListener("touchend", handleAnyActivity, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);
    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mousedown", handleMouseDown);
    canvas.addEventListener("mouseup", handleMouseUp);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    let last = performance.now();

    let fpsFrames = 0;
    let fpsTime = 0;

    const loop = (now: number) => {
      if (helperRoleCheckedRef.current && isHelperRef.current && !helperPauseStartedRef.current) {
        helperPauseStartedRef.current = true;
        helperPauseUntilRef.current = now + 3000;
      }
      const helperThankYouActive = now < helperPauseUntilRef.current;
      const rawDeltaMs = now - last;
      const dt = Math.min(0.033, rawDeltaMs / 1000);
      last = now;
      // Health pack panel open → game is paused (co-op keeps running so the host stays in sync).
      if (healPanelOpenRef.current && !coopModeRef.current) {
        lastActivityRef.current = Date.now();
        spawnTimeRef.current += rawDeltaMs; // spawn immunity doesn't tick down while paused
        gameLoopRef.current = requestAnimationFrame(loop);
        return;
      }
      time += dt;
      tickMatchPotions(player, setHealth);

      // Expire spawn immunity after 5 seconds (game-loop based, not setTimeout)
      if (spawnImmunityRef.current && (now - spawnTimeRef.current) >= 5000) {
        spawnImmunityRef.current = false;
        setSpawnImmunity(false);
      }

      // FPS counter for debug
      fpsFrames++;
      fpsTime += dt;
      if (fpsTime >= 1) {
        setDebugFps(fpsFrames);
        fpsFrames = 0;
        fpsTime = 0;
      }

      // Apply debug overrides
      const dbg = debugOverridesRef.current;
      if (dbg.active) {
        adminStateRef.current.godMode = dbg.godMode;
        adminStateRef.current.infiniteAmmo = dbg.infiniteAmmo;
        if (dbg.playerHealth > 0 && player.maxHp !== dbg.playerHealth) {
          player.maxHp = dbg.playerHealth;
          if (player.hp > dbg.playerHealth) { player.hp = dbg.playerHealth; setHealth(dbg.playerHealth); }
        }
        player.speed = 180 * (soloVariant?.playerSpeedMult ?? 1) * dbg.playerSpeed * (LIVE_FX_REF.current.sugarRush ? 1.35 : 1);
      }

      // Update debug state for UI
      setDebugEnemyCount(enemies.length);
      setDebugPlayerPos({ x: player.x, y: player.y });

      if (!antiCheatBanTriggeredRef.current && antiCheatRef.current.enabled) {
        // Skip AFK check entirely while the tab is hidden / backgrounded —
        // browsers throttle/pause input events, which produces false positives.
        // Also skip if the most recent frame had a huge gap (tab freeze, GC, lag spike).
        const tabHidden = typeof document !== "undefined" && document.hidden;
        const frameStalled = dt > 1.5; // > 1.5s between frames = freeze, not AFK
        const afkDuration = Date.now() - lastActivityRef.current;
        if (!tabHidden && !frameStalled && afkDuration > antiCheatRef.current.maxAfkMs) {
          // Reset activity so we don't fire the warning every single frame
          // (which would burn through all warnings -> instant ban in <1s).
          lastActivityRef.current = Date.now();
          warnOrBan("AFK abuse detected");
          return;
        }

        if (!Number.isFinite(player.x) || !Number.isFinite(player.y)) {
          warnOrBan("invalid player coordinates (possible glitch/bug abuse)");
          return;
        }

        if (gameStateRef.current.mapBoundsMultiplier > antiCheatRef.current.maxMapBoundsMultiplier) {
          warnOrBan(`map bounds exploit detected (${gameStateRef.current.mapBoundsMultiplier.toFixed(2)})`);
          return;
        }

        // Accuracy check - if player has fired enough shots
        if (shotsFiredRef.current >= 50) {
          const accuracy = (shotsHitRef.current / shotsFiredRef.current) * 100;
          if (accuracy >= antiCheatRef.current.maxAccuracyPercent) {
            warnOrBan(`impossible accuracy (${accuracy.toFixed(1)}%)`);
          }
        }

        // Flamethrower kill check
        if (flamethrowerKillsRef.current > antiCheatRef.current.maxFlamethrowerKills) {
          warnOrBan(`using flamethrower to kill ${flamethrowerKillsRef.current} enemies`);
        }
      }

      // Health Regen live event: +2 HP per second while alive.
      if (LIVE_FX_REF.current.healthRegen && player.hp > 0 && player.hp < player.maxHp) {
        const before = Math.floor(player.hp);
        player.hp = Math.min(player.maxHp, player.hp + 2 * dt);
        if (Math.floor(player.hp) !== before) setHealth(Math.floor(player.hp));
      }

      // Check if game over
      if (player.hp <= 0 && !adminStateRef.current.godMode) {
        if (!gameSavedRef.current) {
          gameSavedRef.current = true;
          setGameOver(true);
          setDeaths(prev => prev + 1);
          saveProgress(scoreRef.current);
        }
        
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.7)";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#fff";
        ctx.font = "48px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("GAME OVER", W / 2, H / 2 - 40);
        ctx.font = "24px sans-serif";
        ctx.fillText("Score: " + scoreRef.current, W / 2, H / 2 + 10);
        ctx.fillText("Kills: " + killsRef.current + " | Deaths: " + (deaths + 1), W / 2, H / 2 + 45);
        ctx.font = "18px sans-serif";
        ctx.fillStyle = "#4ade80";
        ctx.fillText("Click RESPAWN to continue playing", W / 2, H / 2 + 85);
        ctx.restore();
        
        gameLoopRef.current = requestAnimationFrame(loop);
        return;
      }

      // Handle touch controls for movement and aiming
      let dx = 0, dy = 0;
      
      if (touchscreenMode) {
        dx = touchMoveRef.current.x;
        dy = touchMoveRef.current.y;
        mouse.x = touchAimRef.current.x;
        mouse.y = touchAimRef.current.y;
        mouse.down = touchShootingRef.current;
      } else {
        if (keys["w"] || keys["arrowup"]) dy -= 1;
        if (keys["s"] || keys["arrowdown"]) dy += 1;
        if (keys["a"] || keys["arrowleft"]) dx -= 1;
        if (keys["d"] || keys["arrowright"]) dx += 1;
      }

      if (soloVariant?.reverseControls) {
        dx *= -1;
        dy *= -1;
      }
      
      player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        dx /= len;
        dy /= len;
        let speedMultiplier = adminStateRef.current.speedMultiplier;
        
        // Apply speed boost power (+30%)
        if (specialPowerRef.current === "speed") {
          speedMultiplier *= 1.3;
        }
        
        const newX = player.x + dx * player.speed * speedMultiplier * dt;
        const newY = player.y + dy * player.speed * speedMultiplier * dt;
        
        const mult = gameStateRef.current.mapBoundsMultiplier;
        if (newX < 20 || newX > W * mult - 20 || newY < 20 || newY > H * mult - 20) {
          expandMap();
        }
        
        player.x = Math.max(20, Math.min(W * mult - 20, newX));
        player.y = Math.max(20, Math.min(H * mult - 20, newY));
      }
      pushOutOfWalls(player, player.r, wb.wallsRef.current);
      playerPosRef.current = { x: player.x, y: player.y, r: player.r, angle: player.angle };

      // Sync local state to party members
      if (partyActive) {
        updatePartyState({
          x: player.x, y: player.y, angle: player.angle,
          hp: player.hp, weapon: player.weapon, skin: playerSkinRef.current,
          score: player.score || 0,
        });
      }

      // 2D Aimbot - auto-aim at nearest enemy for owners
      if (aimbotActiveRef.current && enemies.length > 0) {
        let nearest: any = null;
        let nearestDist = Infinity;
        for (const e of enemies) {
          const dist = Math.hypot(e.x - player.x, e.y - player.y);
          if (dist < nearestDist) { nearestDist = dist; nearest = e; }
        }
        if (nearest) {
          mouse.x = nearest.x;
          mouse.y = nearest.y;
          mouse.down = true;
          player.angle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
        }
      }

      // Track shots fired for accuracy anti-cheat
      const prevBulletCount = bullets.length;
      tryShoot(time);
      const newBulletsAdded = bullets.length - prevBulletCount;
      if (newBulletsAdded > 0) {
        shotsFiredRef.current += newBulletsAdded;
        // Broadcast new bullets to party
        if (partyActive) {
          const newBullets = bullets.slice(bullets.length - newBulletsAdded).map(b => ({
            x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: b.r, dmg: b.dmg, color: b.color, life: b.life,
          }));
          broadcastPartyBullets(newBullets);
        }
      }

      // Update bullets
      const isMultiplayerCoopBullets = (mode === "host" || mode === "join") && coopModeRef.current;
      
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
      const bMult = gameStateRef.current.mapBoundsMultiplier;
      if (b.life <= 0 || b.x < -50 * bMult || b.x > W * bMult + 50 || b.y < -50 * bMult || b.y > H * bMult + 50) {
          bullets.splice(i, 1);
          continue;
        }

        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          const dx = b.x - e.x, dy = b.y - e.y;
          if (dx * dx + dy * dy <= (b.r + e.r) * (b.r + e.r)) {
            if (b.hitSet && b.hitSet.has(e)) continue;
            shotsHitRef.current++;
            e.hp -= b.dmg;
            if (b.hitSet) {
              b.hitSet.add(e);
              const bl = Math.hypot(b.vx, b.vy) || 1;
              e.x += (b.vx / bl) * b.pushDistance;
              e.y += (b.vy / bl) * b.pushDistance;
            }
            e.stun = 0.6;
            spawnParticles(b.x, b.y, "#FFF3D6", 8);
            if (e.hp <= 0) {
              killBurst(e.x, e.y, "#FF6B6B", 16);
              // Track flamethrower kills
              if (player.weapon === "flamethrower") flamethrowerKillsRef.current++;
              setScore(prev => {
                const dbgScoreMult = debugOverridesRef.current.active ? debugOverridesRef.current.scoreMultiplier : 1;
                const newScore = prev + Math.round(10 * dbgScoreMult);
                player.score = newScore;
                return newScore;
              });
              setKills(prev => prev + 1);
              if (Math.random() < 0.35) pickups.push({ x: e.x, y: e.y, r: 10, amt: 2, ttl: 18 });
              // Broadcast enemy kill in coop mode
              if (isMultiplayerCoopBullets && e.id) {
                broadcastEnemyKilledRef.current(e.id, username);
              }
              enemies.splice(j, 1);
            }
            if (b.hitSet) {
              b.pierceLeft -= 1;
              if (b.pierceLeft > 0) continue;
            }
            bullets.splice(i, 1);
            break;
          }
        }
      }

      // Process other players' bullets hitting enemies in coop mode
      if (isMultiplayerCoopBullets) {
        const now = Date.now();
        otherPlayersBulletsRef.current.forEach((playerBullets, playerId) => {
          playerBullets.forEach(b => {
            const age = (now - b.timestamp) / 1000;
            if (age < b.life) {
              const bx = b.x + b.vx * age;
              const by = b.y + b.vy * age;
              
              for (let j = enemies.length - 1; j >= 0; j--) {
                const e = enemies[j];
                const dx = bx - e.x, dy = by - e.y;
                if (dx * dx + dy * dy <= (b.r + e.r) * (b.r + e.r)) {
                  if (isHostRef.current) {
                    e.hp -= b.dmg;
                    e.stun = 0.6;
                    spawnParticles(bx, by, "#FFF3D6", 8);
                    if (e.hp <= 0) {
                      killBurst(e.x, e.y, "#FF6B6B", 16);
                      if (Math.random() < 0.35) pickups.push({ x: e.x, y: e.y, r: 10, amt: 2, ttl: 18 });
                      if (e.id) {
                        broadcastEnemyKilledRef.current(e.id, playerId);
                      }
                      enemies.splice(j, 1);
                    }
                  }
                  break;
                }
              }
            }
          });
        });
      }

      // Update enemy bullets - use ref for spawn immunity check
      const isImmune = spawnImmunityRef.current;
      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        if (b.life <= 0 || b.x < -50 || b.x > W + 50 || b.y < -50 || b.y > H + 50) {
          enemyBullets.splice(i, 1);
          continue;
        }

        // Enemy bullets hit walls first: one hit of durability each.
        const hitW = wb.wallsRef.current.find((w) => circleHitsWall(b.x, b.y, b.r, w));
        if (hitW) {
          if (hitWall(hitW)) { spawnParticles(hitW.x + hitW.w / 2, hitW.y + hitW.h / 2, "#d6d3d1", 14); removeBroken(wb.wallsRef.current); }
          enemyBullets.splice(i, 1);
          continue;
        }

        const bx = b.x - player.x, by = b.y - player.y;
        if (bx * bx + by * by <= (b.r + player.r) * (b.r + player.r)) {
          if (!adminStateRef.current.godMode && !isImmune && !matchPotionActive("invisibility")) {
            player.hp -= b.dmg;
            setHealth(Math.max(0, player.hp));
            spawnParticles(b.x, b.y, "#FF6B6B", 8);
          }
          enemyBullets.splice(i, 1);
        }
      }

      // Update enemies
      const dbgHostile = !debugOverridesRef.current.active || debugOverridesRef.current.enemyHostile;
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (helperThankYouActive) continue;
        if (e.stun > 0) {
          e.stun = Math.max(0, e.stun - dt);
          continue;
        }
        const vx = player.x - e.x, vy = player.y - e.y;
        const d = Math.hypot(vx, vy);
        
        // Slow motion aura: enemies within 200px move at 40% speed
        let enemySpeedMult = 1;
        if (specialPowerRef.current === "slow_motion_aura" && d < 200) {
          enemySpeedMult = 0.4;
        } else if (specialPowerRef.current === "slow_motion" && d < 200) {
          enemySpeedMult = 0.5;
        }
        // Invisibility power / cloak: enemies only notice the player up close
        const playerHidden = !!player.cloaked || specialPowerRef.current === "invisibility";
        const playerNoticed = !matchPotionActive("invisibility") && (!playerHidden || d < 120);
        
        // Freeze enemies during ALL HAIL OWNER
        if (ownerHailActiveRef.current) {
          // Enemies don't move during hail
        } else if (!playerNoticed && dbgHostile) {
          wanderEnemy(e, dt);
          const bounds = gameStateRef.current.mapBoundsMultiplier || 1;
          e.x = Math.max(-W * (bounds - 1) / 2 + e.r, Math.min(W + W * (bounds - 1) / 2 - e.r, e.x));
          e.y = Math.max(-H * (bounds - 1) / 2 + e.r, Math.min(H + H * (bounds - 1) / 2 - e.r, e.y));
          pushOutOfWalls(e, e.r, wb.wallsRef.current);
        } else if (d > 0 && dbgHostile && playerNoticed) {
          e.x += (vx / d) * e.speed * enemySpeedMult * dt;
          e.y += (vy / d) * e.speed * enemySpeedMult * dt;
          pushOutOfWalls(e, e.r, wb.wallsRef.current);
        }

        // Enemy collision damage
        if (d < player.r + e.r && dbgHostile && !matchPotionActive("invisibility")) {
          if (!adminStateRef.current.godMode && !isImmune) {
            player.hp -= 5 * dt;
            setHealth(Math.max(0, player.hp));
          }
        }

        if (d < 350 && playerNoticed && time - e.lastShot >= 3.5 && dbgHostile && !ownerHailActiveRef.current) {
          e.lastShot = time;
          const ang = Math.atan2(player.y - e.y, player.x - e.x);
          const enemyBulletSpeed = soloVariant?.enemyBulletSlow ? 140 : 200;
          enemyBullets.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(ang) * enemyBulletSpeed,
            vy: Math.sin(ang) * enemyBulletSpeed,
            r: 6,
            life: 3,
            dmg: 10,
            color: "#FF4444",
          });
        }
      }

      // Update pickups
      for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        p.ttl -= dt;
        if (p.ttl <= 0) {
          pickups.splice(i, 1);
          continue;
        }
        if ((player.x - p.x) ** 2 + (player.y - p.y) ** 2 <= (player.r + p.r) ** 2) {
          if (!weaponOf(player.weapon).isMelee) {
            player.ammo = Math.min(player.maxAmmo, player.ammo + p.amt);
            setAmmo(player.ammo);
          }
          spawnParticles(p.x, p.y, "#A6FFB3", 10);
          pickups.splice(i, 1);
        }
      }

      // Update particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.98;
        p.vy *= 0.98;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      // Thanksgiving leaves: keep ~40 falling, swaying side to side.
      if (LIVE_FX_REF.current.thanksgiving) {
        while (leaves.length < 40) spawnLeaf(time < 1);
        for (let i = leaves.length - 1; i >= 0; i--) {
          const l = leaves[i];
          l.y += l.vy * dt;
          l.x += Math.sin(time * 2 + l.phase) * l.sway * dt;
          l.rot += l.spin * dt;
          if (l.y > H + 12) leaves.splice(i, 1);
        }
      } else if (leaves.length) leaves = [];

      // Spawn enemies (only host spawns in coop multiplayer)
      const isMultiplayerCoop = (mode === "host" || mode === "join") && coopModeRef.current;
      const shouldSpawn = !isMultiplayerCoop || (isMultiplayerCoop && isHostRef.current);
      
      // Survival wave logic
      if (mode === "survival" && enemies.length === 0 && waveEnemiesRemaining <= 0 && time > 3) {
        waveNumber++;
        waveEnemiesRemaining = 5 + waveNumber * 3;
        enemySpawnInterval = Math.max(0.5, 2.5 - waveNumber * 0.15);
        toast.success(`Wave ${waveNumber}! ${waveEnemiesRemaining} enemies incoming!`);
        emitQuestEvent("waves_survived", 1);
      }

      // Arena win condition
      if (mode === "arena" && kills >= arenaKillTarget && !modeWon) {
        modeWon = true;
        saveProgress(scoreRef.current);
        toast.success(`🏆 Arena Victory! ${arenaKillTarget} kills reached!`);
      }

      // CTF logic
      if (mode === "ctf") {
        // Check if player picks up enemy flag
        if (!ctfCarryingFlag && Math.hypot(player.x - ctfEnemyFlag.x, player.y - ctfEnemyFlag.y) < 30) {
          ctfCarryingFlag = true;
          toast.info("🚩 You grabbed the flag! Return to your base!");
        }
        // Check if player returns flag to base
        if (ctfCarryingFlag && Math.hypot(player.x - ctfPlayerFlag.x, player.y - ctfPlayerFlag.y) < 30) {
          ctfCarryingFlag = false;
          ctfPlayerScore++;
          ctfEnemyFlag.x = W - 100;
          ctfEnemyFlag.y = H / 2;
          toast.success(`🎉 Flag captured! Score: ${ctfPlayerScore}/3`);
          if (ctfPlayerScore >= 3 && !modeWon) {
            modeWon = true;
            saveProgress(scoreRef.current);
            toast.success("🏆 CTF Victory! You captured 3 flags!");
          }
        }
      }
      
      const dbgSpawnInterval = debugOverridesRef.current.active && debugOverridesRef.current.spawnInterval > 0 ? debugOverridesRef.current.spawnInterval : enemySpawnInterval;
      const dbgMaxEnemies = debugOverridesRef.current.active && debugOverridesRef.current.maxEnemies > 0 ? debugOverridesRef.current.maxEnemies : 999;
      
      if (shouldSpawn && time - lastSpawn > dbgSpawnInterval && !modeWon && enemies.length < dbgMaxEnemies) {
        // In survival mode, only spawn if there are wave enemies remaining
        if (mode === "survival") {
          if (waveEnemiesRemaining > 0) {
            lastSpawn = time;
            spawnEnemy();
            waveEnemiesRemaining--;
          }
        } else {
          lastSpawn = time;
          spawnEnemy();
          if (enemySpawnInterval > 0.6) enemySpawnInterval *= 0.993;
          // Survival Night: each wave spawns enemies sooner (never below 0.5s).
          if (soloVariant?.waveSeconds) enemySpawnInterval = Math.max(0.5, Math.min(enemySpawnInterval, soloVariant.spawnInterval * Math.pow(0.88, getNightWave() - 1)));
          // Zombie mode spawns more frequently
          if (mode === "zombie" && enemySpawnInterval > 0.3) enemySpawnInterval *= 0.99;
        }
      }

      // In coop mode, host broadcasts enemy state, non-hosts sync from shared state
      if (isMultiplayerCoop) {
        if (isHostRef.current) {
          if (time % 0.1 < dt) {
            const enemyData = enemies.map(e => ({ id: e.id, x: e.x, y: e.y, hp: e.hp, speed: e.speed }));
            broadcastEnemyUpdateRef.current(enemyData);
          }
        } else if (sharedEnemiesRef.current.length > 0) {
          for (const shared of sharedEnemiesRef.current) {
            const existing = enemies.find(e => e.id === shared.id);
            if (existing) {
              existing.x = shared.x;
              existing.y = shared.y;
              existing.hp = shared.hp;
            } else {
              enemies.push({ id: shared.id, x: shared.x, y: shared.y, r: 16, speed: shared.speed, hp: shared.hp, color: "#FF6B6B", stun: 0, lastHit: 0, lastShot: -1 });
            }
          }
          for (let i = enemies.length - 1; i >= 0; i--) {
            if (!sharedEnemiesRef.current.find(s => s.id === enemies[i].id)) {
              enemies.splice(i, 1);
            }
          }
        }
      }

      gameStateRef.current.enemies = enemies;
      gameStateRef.current.pickups = pickups;

      // ── Read-only macro hook: publish live game state on window.__foodfps ──
      try {
        const pp = playerRef.current;
        const w: any = window as any;
        w.__foodfps = w.__foodfps || {};
        w.__foodfps.mode = "2d-canvas";
        w.__foodfps.canvas = { w: W, h: H };
        w.__foodfps.player = {
          x: pp.x, y: pp.y, z: pp.y, angle: 0,
          hp: pp.hp ?? 100, maxHp: pp.maxHp ?? 100,
          ammo: pp.ammo, maxAmmo: pp.maxAmmo,
          weapon: pp.weapon, score: pp.score ?? 0,
          isMelee: weaponOf(pp.weapon).isMelee,
        };
        w.__foodfps.enemies = enemies.map((e: any) => ({
          id: e.id, x: e.x, y: e.y, z: e.y, hp: e.hp,
          dx: e.x - pp.x, dz: e.y - pp.y,
          dist: Math.hypot(e.x - pp.x, e.y - pp.y),
          angle: Math.atan2(e.y - pp.y, e.x - pp.x) * 180 / Math.PI,
          screenX: e.x, screenY: e.y,
        }));
        w.__foodfps.t = performance.now();
        // ── Pet runtime hook: expose mutators so equipped pets can fight ──
        w.__foodfps.canvasSize = { w: W, h: H };
        w.__foodfps.pet = {
          damageEnemy: (id: string, dmg: number) => {
            const e = enemies.find((en: any) => en.id === id);
            if (!e) return false;
            e.hp -= dmg;
            e.lastHit = performance.now() / 1000;
            if (e.hp <= 0) {
              killBurst(e.x, e.y, e.color || "#FF6B6B", 12);
              const idx = enemies.indexOf(e);
              if (idx >= 0) enemies.splice(idx, 1);
              if (pp) pp.score = (pp.score || 0) + 1;
              return true;
            }
            return false;
          },
          stunEnemy: (id: string, seconds: number) => {
            const e = enemies.find((en: any) => en.id === id);
            if (e) e.stun = Math.max(e.stun || 0, seconds);
          },
          stunAll: (seconds: number) => {
            enemies.forEach((e: any) => { e.stun = Math.max(e.stun || 0, seconds); });
          },
          knockback: (cx: number, cy: number, radius: number, force: number, dmg: number) => {
            for (let i = enemies.length - 1; i >= 0; i--) {
              const e = enemies[i];
              const dx = e.x - cx, dy = e.y - cy;
              const d = Math.hypot(dx, dy);
              if (d < radius && d > 0) {
                e.x += (dx / d) * force;
                e.y += (dy / d) * force;
                e.hp -= dmg;
                if (e.hp <= 0) {
                  killBurst(e.x, e.y, e.color || "#FF6B6B", 12);
                  enemies.splice(i, 1);
                  if (pp) pp.score = (pp.score || 0) + 1;
                }
              }
            }
          },
          aoeDamage: (cx: number, cy: number, radius: number, dmg: number) => {
            for (let i = enemies.length - 1; i >= 0; i--) {
              const e = enemies[i];
              if (Math.hypot(e.x - cx, e.y - cy) < radius) {
                e.hp -= dmg;
                if (e.hp <= 0) {
                  killBurst(e.x, e.y, e.color || "#FF6B6B", 14);
                  enemies.splice(i, 1);
                  if (pp) pp.score = (pp.score || 0) + 1;
                }
              }
            }
          },
          spawnCloneOf: (id: string) => {
            const src = enemies.find((en: any) => en.id === id);
            if (!src) return;
            const newId = `enemy_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            enemies.push({
              id: newId,
              x: src.x + (Math.random() * 40 - 20),
              y: src.y + (Math.random() * 40 - 20),
              r: src.r,
              speed: src.speed,
              hp: src.maxHp || src.hp || 60,
              maxHp: src.maxHp || src.hp || 60,
              color: src.color,
              stun: 0,
              lastHit: 0,
              lastShot: src.lastShot != null ? src.lastShot : -1,
            });
          },
          healPlayerToFull: () => {
            if (pp) pp.hp = pp.maxHp || 100;
          },
        };
      } catch {}

      // Draw
      ctx.clearRect(0, 0, W, H);

      const bgGradient = ctx.createLinearGradient(0, 0, 0, H);
      bgGradient.addColorStop(0, soloVariant?.bgTop ?? "#0f1220");
      bgGradient.addColorStop(1, soloVariant?.bgBottom ?? "#0b0e18");
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, W, H);

      // Background grid
      ctx.save();
      ctx.globalAlpha = 0.06;
      ctx.strokeStyle = "#1b3444";
      for (let x = 0; x < W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      ctx.restore();

      drawWalls(ctx, wb.wallsRef.current);
      if (wb.buildModeRef.current && player.hp > 0) {
        const pv = wb.previewWall(player.x, player.y, player.r, player.angle);
        drawWallPreview(ctx, pv.wall, pv.ok);
      }

      // Draw CTF flags
      if (mode === "ctf") {
        // Player base flag (blue)
        ctx.save();
        ctx.fillStyle = "#2196F3";
        ctx.beginPath();
        ctx.arc(ctfPlayerFlag.x, ctfPlayerFlag.y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "bold 16px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🏠", ctfPlayerFlag.x, ctfPlayerFlag.y);
        ctx.restore();

        // Enemy flag (red)
        ctx.save();
        ctx.fillStyle = ctfCarryingFlag ? "rgba(255,68,68,0.3)" : "#FF4444";
        ctx.beginPath();
        ctx.arc(ctfEnemyFlag.x, ctfEnemyFlag.y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "bold 16px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🚩", ctfEnemyFlag.x, ctfEnemyFlag.y);
        ctx.restore();

        // Flag carrier indicator
        if (ctfCarryingFlag) {
          ctx.save();
          ctx.fillStyle = "#FF4444";
          ctx.font = "bold 12px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("🚩 CARRYING FLAG", player.x, player.y - 30);
          ctx.restore();
        }

        // CTF score display
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(W / 2 - 80, 10, 160, 30);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 16px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`Captures: ${ctfPlayerScore}/3`, W / 2, 30);
        ctx.restore();
      }

      // Draw mode-specific HUD on canvas
      if (mode === "survival") {
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(W / 2 - 70, 10, 140, 30);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`Wave ${waveNumber} • ${enemies.length} left`, W / 2, 30);
        ctx.restore();
      }

      if (mode === "arena") {
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(W / 2 - 80, 10, 160, 30);
        ctx.fillStyle = modeWon ? "#22c55e" : "#fff";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(modeWon ? "🏆 VICTORY!" : `Kills: ${kills}/${arenaKillTarget}`, W / 2, 30);
        ctx.restore();
      }

      if (mode === "zombie") {
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(W / 2 - 70, 10, 140, 30);
        ctx.fillStyle = "#4CAF50";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`🧟 Zombies: ${enemies.length}`, W / 2, 30);
        ctx.restore();
      }

      if (soloVariant) {
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(W / 2 - 120, 10, 240, 30);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${soloVariant.label} • K ${kills} • x${(soloVariant.scoreMult).toFixed(1)}`, W / 2, 30);
        ctx.restore();
      }

      if (mode === "infection") {
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(W / 2 - 70, 10, 140, 30);
        ctx.fillStyle = "#9C27B0";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`☣ Infected: ${enemies.length}`, W / 2, 30);
        ctx.restore();
      }

      // Draw pickups
      for (const p of pickups) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = "#A6FFB3";
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#073";
        ctx.font = "10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("+" + p.amt, 0, 0);
        ctx.restore();
      }

      // Draw bullets
      for (const b of bullets) {
        ctx.save();
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw enemy bullets
      for (const b of enemyBullets) {
        ctx.save();
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw enemies
      const thanksgivingOn = LIVE_FX_REF.current.thanksgiving;
      for (const e of enemies) {
        ctx.save();
        ctx.translate(e.x, e.y);
        if (thanksgivingOn) {
          // Thanksgiving: enemies are turkeys.
          ctx.font = `${Math.round(e.r * 2.2)}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("🦃", 0, 0);
        } else {
          ctx.fillStyle = e.color;
          ctx.beginPath();
          ctx.arc(0, 0, e.r, 0, Math.PI * 2);
          ctx.fill();
        }
        if (helperThankYouActive) {
          ctx.fillStyle = "rgba(255,255,255,0.96)";
          ctx.fillRect(-53, -e.r - 43, 106, 21);
          ctx.beginPath(); ctx.moveTo(-5, -e.r - 22); ctx.lineTo(2, -e.r - 15); ctx.lineTo(8, -e.r - 22); ctx.fill();
          ctx.fillStyle = "#202033"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("Thank You helper", 0, -e.r - 32);
        }
        const hpW = 28;
        ctx.fillStyle = "#333";
        ctx.fillRect(-hpW / 2, -e.r - 12, hpW, 6);
        const enemyMaxHp = e.maxHp || getEnemyHp();
        ctx.fillStyle = "#FF6B6B";
        ctx.fillRect(-hpW / 2, -e.r - 12, hpW * Math.max(0, e.hp / enemyMaxHp), 6);
        // ALL HAIL OWNER text above enemies
        if (ownerHailActiveRef.current) {
          ctx.fillStyle = "#FFD700";
          ctx.font = "bold 10px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("ALL HAIL", 0, -e.r - 18);
          ctx.fillText("OWNER", 0, -e.r - 28);
        }
        ctx.restore();
      }

      // Draw player shadow
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + player.r * 0.8, player.r * 1.1, player.r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Draw player
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);
      if (player.cloaked || specialPowerRef.current === "invisibility" || matchPotionActive("invisibility")) ctx.globalAlpha = 0.35;
      if (specialPowerRef.current === "rainbow") {
        ctx.save();
        ctx.strokeStyle = `hsl(${Math.floor(time * 120) % 360}, 90%, 60%)`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, player.r + 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      
      // Admin gun golden aura
      if (player.weapon === "admin_gun") {
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = "#FFD700";
        ctx.beginPath();
        ctx.arc(0, 0, player.r + 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      
      // Spawn immunity glow
      if (isImmune) {
        ctx.strokeStyle = "#FFD700";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, player.r + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      
      const selfCustomSkinImage = resolveCustomSkinImage(playerSkinRef.current);
      if (selfCustomSkinImage?.complete && selfCustomSkinImage.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, player.r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(selfCustomSkinImage, -player.r, -player.r, player.r * 2, player.r * 2);
        ctx.restore();
      } else {
        ctx.fillStyle = playerSkinRef.current.startsWith("custom:") ? "#FFF3D6" : playerSkinRef.current;
        ctx.beginPath();
        ctx.arc(0, 0, player.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#2b2b2b";
      ctx.beginPath();
      ctx.arc(player.r * 0.45, -4, 3.5, 0, Math.PI * 2);
      ctx.fill();
      
      // Weapon color - for admin gun, use current cycling profile color
      const weaponDrawColor = player.weapon === "admin_gun" ? getAdminGunProfile(time).color : weaponOf(player.weapon).color;
      ctx.fillStyle = weaponDrawColor;
      if (weaponOf(player.weapon).isMelee) {
        ctx.fillRect(player.r - 2, -3, 25, 6);
      } else {
        ctx.fillRect(player.r - 2, -6, 18, 12);
      }
      ctx.restore();

      // Admin gun HUD overlay
      if (player.weapon === "admin_gun") {
        ctx.save();
        const profile = getAdminGunProfile(time);
        ctx.fillStyle = "rgba(255,0,0,0.5)";
        ctx.fillRect(W / 2 - 100, 10, 200, 30);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("\u26A1 " + profile.name, W / 2, 25);
        ctx.restore();
      }


      // Draw other players (multiplayer) - Enhanced visibility
      if (mode === "host" || mode === "join") {
        for (const otherPlayer of playersRef.current) {
          if (otherPlayer.username === username) continue;
          
          const opx = otherPlayer.position_x || 480;
          const opy = otherPlayer.position_y || 320;
          const opAngle = (otherPlayer as any).angle || 0;
          const opWeapon = (otherPlayer.weapon || "pistol") as Weapon;
          const opHealth = otherPlayer.health ?? 100;
          
          ctx.save();
          ctx.translate(opx, opy);
          
          // Player shadow
          ctx.fillStyle = "rgba(0,0,0,0.2)";
          ctx.beginPath();
          ctx.ellipse(0, player.r * 0.8, player.r * 1.1, player.r * 0.6, 0, 0, Math.PI * 2);
          ctx.fill();
          
          // Rotate for weapon direction
          ctx.rotate(opAngle);
          
          // Player body - distinct color for other players
          const otherSkin = otherPlayer.skin || "#A6FFB3";
          const otherCustomSkinImage = resolveCustomSkinImage(otherSkin);
          if (otherCustomSkinImage?.complete && otherCustomSkinImage.naturalWidth > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(0, 0, player.r, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(otherCustomSkinImage, -player.r, -player.r, player.r * 2, player.r * 2);
            ctx.restore();
          } else {
            ctx.fillStyle = otherSkin.startsWith("custom:") ? "#A6FFB3" : otherSkin;
            ctx.beginPath();
            ctx.arc(0, 0, player.r, 0, Math.PI * 2);
            ctx.fill();
          }
          
          // Player eye
          ctx.fillStyle = "#2b2b2b";
          ctx.beginPath();
          ctx.arc(player.r * 0.45, -4, 3.5, 0, Math.PI * 2);
          ctx.fill();
          
          // Player weapon
          const weaponConfig = weaponOf(opWeapon);
          ctx.fillStyle = weaponConfig?.color || "#FFB84D";
          if (weaponConfig?.isMelee) {
            ctx.fillRect(player.r - 2, -3, 25, 6);
          } else {
            ctx.fillRect(player.r - 2, -6, 18, 12);
          }
          
          ctx.restore();
          
          // Draw UI elements without rotation
          ctx.save();
          ctx.translate(opx, opy);
          
          // Username label with background
          ctx.font = "bold 11px sans-serif";
          ctx.textAlign = "center";
          const nameWidth = ctx.measureText(otherPlayer.username).width + 10;
          ctx.fillStyle = "rgba(0,0,0,0.6)";
          if (typeof ctx.roundRect === "function") {
            ctx.beginPath();
            ctx.roundRect(-nameWidth / 2, -player.r - 26, nameWidth, 14, 3);
            ctx.fill();
          } else {
            ctx.fillRect(-nameWidth / 2, -player.r - 26, nameWidth, 14);
          }
          ctx.fillStyle = "#fff";
          ctx.fillText(otherPlayer.username, 0, -player.r - 16);
          
          // Health bar with border
          const hpW = 36;
          ctx.fillStyle = "#222";
          ctx.fillRect(-hpW / 2 - 1, -player.r - 9, hpW + 2, 6);
          ctx.fillStyle = "#333";
          ctx.fillRect(-hpW / 2, -player.r - 8, hpW, 4);
          const healthColor = opHealth > 60 ? "#22c55e" : opHealth > 30 ? "#eab308" : "#ef4444";
          ctx.fillStyle = healthColor;
          ctx.fillRect(-hpW / 2, -player.r - 8, hpW * Math.max(0, opHealth / 100), 4);
          
          ctx.restore();
        }

        // Draw other players' bullets
        const now = Date.now();
        otherPlayersBulletsRef.current.forEach((playerBullets) => {
          playerBullets.forEach(b => {
            const age = (now - b.timestamp) / 1000;
            if (age < b.life) {
              const x = b.x + b.vx * age;
              const y = b.y + b.vy * age;
              ctx.save();
              ctx.fillStyle = b.color;
              ctx.globalAlpha = Math.max(0.3, 1 - age / b.life);
              ctx.beginPath();
              ctx.arc(x, y, b.r, 0, Math.PI * 2);
              ctx.fill();
              // Bullet glow
              ctx.globalAlpha = 0.3;
              ctx.beginPath();
              ctx.arc(x, y, b.r * 1.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          });
        });
      }

      // Draw party members (co-op via party code)
      if (partyActive) {
        drawPartyPlayers(ctx, player.r, WEAPONS as any);
      }

      // Thanksgiving leaves on top of the world, below the HUD.
      for (const l of leaves) {
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.rot);
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = l.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, l.size, l.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw particles
      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / 0.9);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        ctx.restore();
      }

      // Survival Night: darkness everywhere except a light circle around the player.
      if (soloVariant?.lightRadius) {
        ctx.save();
        const lr = soloVariant.lightRadius;
        const dark = ctx.createRadialGradient(player.x, player.y, lr * 0.55, player.x, player.y, lr);
        dark.addColorStop(0, "rgba(0,0,0,0)");
        dark.addColorStop(1, "rgba(0,0,0,0.96)");
        ctx.fillStyle = dark;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(W / 2 - 120, 10, 240, 30);
        ctx.fillStyle = "#fde68a";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`🌙 SURVIVAL NIGHT • Wave ${getNightWave()} • K ${kills}`, W / 2, 30);
        ctx.restore();
      }

      // Draw crosshair only when Control is held
      if (keys["control"]) {
        ctx.save();
        ctx.strokeStyle = "#fff";
        ctx.globalAlpha = 0.9;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(mouse.x - 8, mouse.y);
        ctx.lineTo(mouse.x + 8, mouse.y);
        ctx.moveTo(mouse.x, mouse.y - 8);
        ctx.lineTo(mouse.x, mouse.y + 8);
        ctx.stroke();
        ctx.restore();
      }

      // Debug clip copy (Beta Tester and higher): the game frame plus debug info,
      // drawn on an off-screen canvas that only the clip recorder captures.
      const dbgCanvas = clipCanvasRef.current;
      if (debugClipsRef.current && dbgCanvas) {
        const dctx = dbgCanvas.getContext("2d");
        if (dctx) {
          dctx.drawImage(canvas, 0, 0, dbgCanvas.width, dbgCanvas.height);
          dctx.save();
          dctx.font = "bold 12px monospace";
          dctx.textAlign = "center";
          for (const e of enemies) {
            const vx = player.x - e.x, vy = player.y - e.y;
            const d = Math.hypot(vx, vy) || 1;
            // Red line: current heading for the next 0.5s
            dctx.strokeStyle = "#ef4444";
            dctx.lineWidth = 2;
            dctx.setLineDash([]);
            dctx.beginPath();
            dctx.moveTo(e.x, e.y);
            const step = Math.min(d, e.speed * 0.5);
            dctx.lineTo(e.x + (vx / d) * step, e.y + (vy / d) * step);
            dctx.stroke();
            // Blue dashed line: predicted chase path over the next 1s
            dctx.strokeStyle = "#3b82f6";
            dctx.setLineDash([5, 4]);
            dctx.beginPath();
            let px = e.x, py = e.y;
            dctx.moveTo(px, py);
            for (let s = 0; s < 10; s++) {
              const ddx = player.x - px, ddy = player.y - py;
              const dd = Math.hypot(ddx, ddy);
              if (dd < 1) break;
              const mv = Math.min(dd, e.speed * 0.1);
              px += (ddx / dd) * mv; py += (ddy / dd) * mv;
              dctx.lineTo(px, py);
            }
            dctx.stroke();
            // Exact HP above the enemy
            dctx.setLineDash([]);
            dctx.fillStyle = "#ffffff";
            dctx.strokeStyle = "#000000";
            dctx.lineWidth = 3;
            const label = `${Math.max(0, Math.round(e.hp))}/${Math.round(e.maxHp ?? e.hp)}`;
            dctx.strokeText(label, e.x, e.y - e.r - 8);
            dctx.fillText(label, e.x, e.y - e.r - 8);
          }
          const pLabel = `HP ${Math.max(0, Math.round(player.hp))}/${player.maxHp ?? 100}`;
          dctx.fillStyle = "#22c55e";
          dctx.strokeStyle = "#000000";
          dctx.lineWidth = 3;
          dctx.strokeText(pLabel, player.x, player.y - player.r - 10);
          dctx.fillText(pLabel, player.x, player.y - player.r - 10);
          dctx.restore();
        }
      }

      // Debug Panel overlays (only drawn when a toggle is on; reads flags every frame)
      if (anyDebugFlag()) {
        const df = getDebugFlags();
        const prev = debugPrevPosRef.current;
        const frameSpeed = prev && dt > 0 ? Math.hypot(player.x - prev.x, player.y - prev.y) / dt : 0;
        debugPrevPosRef.current = { x: player.x, y: player.y };
        debugFpsRef.current = debugFpsRef.current * 0.9 + (rawDeltaMs > 0 ? 1000 / rawDeltaMs : 0) * 0.1;
        ctx.save();
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        const label = (text: string, x: number, y: number, color = "#ffffff") => {
          ctx.strokeStyle = "#000000"; ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
        };
        for (const e of enemies) {
          const vx = player.x - e.x, vy = player.y - e.y;
          const d = Math.hypot(vx, vy) || 1;
          if (df.enemyPaths) {
            ctx.setLineDash([]); ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(e.x, e.y);
            const step = Math.min(d, e.speed * 0.5);
            ctx.lineTo(e.x + (vx / d) * step, e.y + (vy / d) * step); ctx.stroke();
            ctx.strokeStyle = "#3b82f6"; ctx.setLineDash([5, 4]);
            ctx.beginPath(); let px = e.x, py = e.y; ctx.moveTo(px, py);
            for (let k = 0; k < 10; k++) {
              const ddx = player.x - px, ddy = player.y - py; const dd = Math.hypot(ddx, ddy);
              if (dd < 1) break;
              const mv = Math.min(dd, e.speed * 0.1); px += (ddx / dd) * mv; py += (ddy / dd) * mv; ctx.lineTo(px, py);
            }
            ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 3;
          }
          if (df.hitboxes) { ctx.strokeStyle = "#facc15"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 3; }
          if (df.enemyHealth) label(`${Math.max(0, Math.round(e.hp))}/${Math.round(e.maxHp ?? e.hp)}`, e.x, e.y - e.r - 16);
          if (df.enemyInfo) label(`spd ${Math.round(e.speed)} · ${Math.round(d)}px`, e.x, e.y + e.r + 14, "#fca5a5");
        }
        if (df.hitboxes) {
          ctx.strokeStyle = "#22c55e"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2); ctx.stroke();
          for (const b of bullets) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke(); }
          ctx.strokeStyle = "#f97316";
          for (const b of enemyBullets) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke(); }
          ctx.lineWidth = 3;
        }
        if (df.bulletPaths) {
          ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
          for (const b of bullets) { ctx.strokeStyle = "#60a5fa"; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + b.vx * 0.5, b.y + b.vy * 0.5); ctx.stroke(); }
          for (const b of enemyBullets) { ctx.strokeStyle = "#f87171"; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + b.vx * 0.5, b.y + b.vy * 0.5); ctx.stroke(); }
          ctx.setLineDash([]); ctx.lineWidth = 3;
        }
        if (df.aimLine) {
          ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(player.x, player.y); ctx.lineTo(player.x + Math.cos(player.angle) * 600, player.y + Math.sin(player.angle) * 600); ctx.stroke();
          ctx.lineWidth = 3;
        }
        if (df.pickupTimers) for (const pk of pickups) label(`${pk.ttl.toFixed(1)}s`, pk.x, pk.y - pk.r - 6, "#86efac");
        if (df.playerHealth) label(`HP ${Math.max(0, Math.round(player.hp))}/${player.maxHp ?? 100}`, player.x, player.y - player.r - 22, "#22c55e");
        // Text readout in the top-left of the screen
        const lines: string[] = [];
        if (df.fps) lines.push(`FPS ${Math.round(debugFpsRef.current)} · ${rawDeltaMs.toFixed(1)} ms`);
        if (df.coords) lines.push(`X ${player.x.toFixed(1)}  Y ${player.y.toFixed(1)}  aim ${((player.angle * 180) / Math.PI).toFixed(0)}°`);
        if (df.speed) lines.push(`Speed ${Math.round(frameSpeed)} px/s (base ${Math.round(player.speed)})`);
        if (df.gunStats) {
          const w = weaponOf(player.weapon);
          lines.push(`Gun ${w.name}: dmg ${w.damage} · ${w.fireRate}s/shot · ammo ${player.ammo}/${player.maxAmmo} · spread ${w.spread} · bullet ${w.bulletSpeed}`);
        }
        if (df.entityCounts) lines.push(`Enemies ${enemies.length} · bullets ${bullets.length} · enemy bullets ${enemyBullets.length} · pickups ${pickups.length}`);
        if (lines.length) {
          ctx.textAlign = "left"; ctx.font = "bold 12px monospace";
          lines.forEach((ln, idx) => label(ln, 12, 110 + idx * 16, "#a5f3fc"));
        }
        ctx.restore();
      } else {
        debugPrevPosRef.current = null;
      }

      gameLoopRef.current = requestAnimationFrame(loop);
    };

    // Only spawn initial enemies if not joining coop (host or solo spawn)
    const shouldSpawnInitial = mode === "solo" || mode === "host" || !coopModeRef.current;
    const hasExistingEnemies = gameStateRef.current.enemies?.length > 0;
    if (shouldSpawnInitial && !hasExistingEnemies) {
      for (let i = 0; i < 3; i++) spawnEnemy();
    }
    if (!hasExistingEnemies) {
      for (let i = 0; i < (LIVE_FX_REF.current.extraPickups ? 6 : 2); i++) spawnPickup();
    }

    gameLoopRef.current = requestAnimationFrame(loop);

    return () => {
      releaseHeldInput();
      window.removeEventListener("mouseup", releaseHeldInput, true);
      window.removeEventListener("pointercancel", releaseHeldInput, true);
      window.removeEventListener("blur", releaseHeldInput);
      // Persist input state for re-initialization
      gameStateRef.current.keys = keys;
      gameStateRef.current.mouse = mouse;
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("mousemove", handleAnyActivity);
      window.removeEventListener("mousedown", handleAnyActivity);
      window.removeEventListener("touchstart", handleAnyActivity);
      window.removeEventListener("touchmove", handleAnyActivity);
      window.removeEventListener("touchend", handleAnyActivity);
      document.removeEventListener("visibilitychange", handleVisibility);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mousedown", handleMouseDown);
      canvas.removeEventListener("mouseup", handleMouseUp);

      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, [mode, soloVariant, deviceProfile, username, warnOrBan]);

  const handleBackWithScoreboard = async () => {
    // Save progress when leaving the game (only if not already saved this round)
    if (!gameSavedRef.current && scoreRef.current > 0) {
      gameSavedRef.current = true;
      await saveProgress(scoreRef.current);
    }
    await saveNightStats();
    
    if (mode === "host" || mode === "join") {
      setShowScoreboard(true);
    } else {
      onBack();
    }
  };

  return (
    <div className="relative">
      {/* ALL HAIL OWNER overlay */}
      {ownerHailOverlay && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center pointer-events-none">
          <div className="text-center animate-pulse">
            <div className="text-6xl font-black drop-shadow-lg" style={{ color: "#FFD700", textShadow: "0 0 30px #FFD700, 0 0 60px #FF8C00" }}>
              👑 {ownerHailOverlay} 👑
            </div>
            <div className="text-2xl mt-4 font-bold" style={{ color: "#FFD700" }}>
              Enemies bow before the Owner!
            </div>
          </div>
        </div>
      )}
      <div className="fixed left-4 top-4 bg-card/80 backdrop-blur-sm border border-border rounded-lg p-4 space-y-2"
        style={{ transform: `scale(${deviceProfile.hudScale})`, transformOrigin: "top left" }}>
        <div className="font-bold text-lg">Food FPS · {soloVariant?.label ?? mode.toUpperCase()}</div>
        <div className="text-sm text-muted-foreground space-y-1">
          <div><span className="text-primary font-mono">WASD</span> move</div>
          <div><span className="text-primary font-mono">Mouse</span> aim</div>
          <div><span className="text-primary font-mono">LMB</span> shoot</div>
          {!weaponOf(currentWeapon).isMelee && <div><span className="text-primary font-mono">R</span> reload</div>}
          <div><span className="text-primary font-mono">1-{unlockedWeapons.length}</span> weapons</div>
          {isOwnerUser && <div><span className="text-primary font-mono">F9</span> aimbot</div>}
        </div>
        {aimbotOn && (
          <div className="flex items-center gap-2 text-xs text-destructive font-bold animate-pulse">🎯 AIMBOT ACTIVE</div>
        )}
      </div>

      <div className="fixed right-4 top-4 bg-card/80 backdrop-blur-sm border border-border rounded-lg p-4 space-y-3 min-w-[180px]"
        style={{ transform: `scale(${deviceProfile.hudScale})`, transformOrigin: "top right" }}>
        <div className="flex justify-between items-center">
          <span className="text-sm text-muted-foreground">Health</span>
          <span className="font-bold text-lg">{Math.round(health)}</span>
        </div>
        <div className="w-full bg-secondary rounded-full h-3 overflow-hidden">
          <div 
            className="bg-gradient-to-r from-red-500 to-green-500 h-full transition-all duration-300"
            style={{ width: `${(health / maxHealth) * 100}%` }}
          />
        </div>

      {spawnImmunity && (
          <div className="flex items-center gap-2 text-yellow-500 text-sm">
            <Shield className="w-4 h-4" />
            <span>Spawn Protection</span>
          </div>
        )}

        {/* Active Power Indicator */}
        {specialPowerRef.current && (
          <div className="flex items-center gap-2 text-sm px-2 py-1 rounded bg-primary/20 border border-primary/30">
            <span className="text-xs">⚡</span>
            <span className="font-medium text-primary capitalize">{specialPowerRef.current.replace(/_/g, " ")}</span>
          </div>
        )}

        <div className="flex justify-between items-center">
          <span className="text-sm text-muted-foreground">Weapon</span>
          <span className="font-bold" style={{ color: weaponOf(currentWeapon).color }}>
            {weaponOf(currentWeapon).name}
          </span>
        </div>
        
        {!weaponOf(currentWeapon).isMelee && (
          <>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Ammo</span>
              <span className="font-bold text-lg">{ammo}/{maxAmmo}</span>
            </div>
            <div className="w-full bg-secondary rounded-full h-2">
              <div 
                className="bg-primary h-full rounded-full transition-all duration-300"
                style={{ width: `${(ammo / maxAmmo) * 100}%` }}
              />
            </div>
          </>
        )}

        <div className="pt-2 border-t border-border">
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Score</span>
            <span className="font-bold text-lg text-primary">{score}</span>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground mt-1">
            <span>K: {kills} | D: {deaths}</span>
            <span>Total: {totalScore}</span>
          </div>
        </div>
      </div>

      {/* Hotbar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-card/90 backdrop-blur-sm border border-border rounded-lg p-2 flex gap-2"
        style={{ transform: `scale(${deviceProfile.hudScale})`, transformOrigin: "bottom center" }}>
        {unlockedWeapons.map((weapon, index) => (
          <div
            key={weapon}
            className={`w-16 h-16 rounded-lg flex flex-col items-center justify-center cursor-pointer transition-all ${
              currentWeapon === weapon
                ? "bg-primary text-primary-foreground ring-2 ring-primary"
                : "bg-secondary hover:bg-secondary/80"
            }`}
            onClick={() => {
              if (playerRef.current) {
                playerRef.current.weapon = weapon;
                const weaponConfig = weaponOf(weapon);
                playerRef.current.ammo = weaponConfig.ammo;
                playerRef.current.maxAmmo = weaponConfig.maxAmmo;
                setCurrentWeapon(weapon);
                setAmmo(weaponConfig.ammo);
                setMaxAmmo(weaponConfig.maxAmmo);
              }
            }}
          >
            <span className="text-xs opacity-70">{index + 1}</span>
            <span className="text-xs font-medium text-center">{weaponOf(weapon).name}</span>
          </div>
        ))}
        
        {WEAPON_ORDER.filter(w => !unlockedWeapons.includes(w)).slice(0, 3).map((weapon) => (
          <div
            key={weapon}
            className="w-16 h-16 rounded-lg flex flex-col items-center justify-center bg-secondary/40 opacity-50 relative"
          >
            <span className="text-xs font-medium text-center">{weaponOf(weapon).name}</span>
            <span className="text-[10px] text-muted-foreground">{weaponOf(weapon).unlockScore}</span>
          </div>
        ))}
      </div>

      <div className="relative">
        <canvas 
          ref={canvasRef} 
          width={deviceProfile.canvasWidth} 
          height={deviceProfile.canvasHeight} 
          className="border-2 border-border rounded-lg shadow-2xl"
          style={{ cursor: ctrlHeld ? 'crosshair' : 'default' }}
        />
        {debugClips && (
          // Off-screen copy of the game with debug info drawn on top; only clips record it.
          <canvas
            ref={clipCanvasRef}
            data-clip-source="debug"
            width={deviceProfile.canvasWidth}
            height={deviceProfile.canvasHeight}
            aria-hidden="true"
            style={{ position: "fixed", left: -100000, top: 0, pointerEvents: "none" }}
          />
        )}
        <WallBuildHud materials={wb.materials} buildMode={wb.buildMode} kind={wb.kind} />
        {touchscreenMode && !gameOver && (
          <WallBuildTouch buildMode={wb.buildMode} kind={wb.kind} onToggle={wb.toggleBuild} onCycle={wb.cycleKind}
            onPlace={() => { const p = playerPosRef.current; wb.tryPlace(p.x, p.y, p.r, p.angle); }} />
        )}
        {touchscreenMode && !gameOver && !healPanelOpen && (
          <button
            onClick={() => openHealPanel()}
            className="absolute top-2 left-2 z-20 rounded-lg bg-background/80 border border-border px-3 py-2 text-xs font-bold text-foreground"
          >
            ❤ Heal
          </button>
        )}
        {healPanelOpen && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/70 backdrop-blur-sm rounded-lg">
            <div className="w-80 max-w-[90%] rounded-xl border border-border bg-card p-4 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">Health Packs</h3>
                <span className="text-xs text-muted-foreground">{coopModeRef.current ? "Game not paused (co-op)" : "Game paused"}</span>
              </div>
              <p className="text-sm text-muted-foreground">HP: {Math.round(health)} / {maxHealth}</p>
              {healPacksLoading ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : healOptions.length === 0 ? (
                <p className="text-sm text-muted-foreground">You don't own any health packs. Buy them in the Shop.</p>
              ) : (
                <div className="space-y-2">
                  {healOptions.map((o) => (
                    <button
                      key={o.key}
                      disabled={healUsing}
                      onClick={() => useHealOption(o)}
                      className="w-full flex items-center justify-between rounded-lg border border-border bg-secondary p-3 text-left hover:bg-secondary/70 disabled:opacity-50"
                    >
                      <span className="font-medium">{o.label} <span className="text-primary">+{o.heal} HP</span></span>
                      <span className="text-xs text-muted-foreground">x{o.count}</span>
                    </button>
                  ))}
                </div>
              )}
              <button onClick={closeHealPanel} className="w-full rounded-lg border border-border p-2 text-sm hover:bg-secondary">
                Close (Esc / H)
              </button>
            </div>
          </div>
        )}
        {gameOver && (
          <div className="absolute inset-0 flex items-center justify-center" style={{ pointerEvents: 'none' }}>
            <button
              onClick={revivePlayer}
              style={{ pointerEvents: 'auto' }}
              className="mt-32 px-8 py-3 rounded-xl bg-green-600 hover:bg-green-500 text-white font-bold text-lg shadow-lg hover:scale-105 transition-all animate-pulse"
            >
              🔄 RESPAWN
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 flex gap-2">
        <Button variant="outline" onClick={handleBackWithScoreboard}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Menu
        </Button>
        <Button variant="outline" onClick={() => setChatOpen(!chatOpen)}>
          <MessageSquare className="w-4 h-4 mr-2" />
          Console
        </Button>
      </div>

      <AdminChat
        open={chatOpen}
        onOpenChange={setChatOpen}
        onCommand={handleCommand}
        onShowOnlinePlayers={() => setOnlinePlayersOpen(true)}
      />

      <OnlinePlayersModal
        open={onlinePlayersOpen}
        onOpenChange={setOnlinePlayersOpen}
        currentUsername={username}
      />

      <BanModal
        open={banModalOpen}
        onOpenChange={setBanModalOpen}
      />

      {touchscreenMode && (
        <TouchControls
          onMove={handleTouchMove}
          onAim={handleTouchAim}
          onShoot={handleTouchShoot}
          onReload={handleTouchReload}
          canvasWidth={deviceProfile.canvasWidth}
          canvasHeight={deviceProfile.canvasHeight}
        />
      )}

      {showScoreboard && (
        <Scoreboard
          players={[
            { username, kills, deaths, score },
            ...players
              .filter(p => p.username !== username)
              .map(p => ({ username: p.username, kills: 0, deaths: 0, score: p.score || 0 }))
          ]}
          currentPlayer={username}
          onBack={() => {
            setShowScoreboard(false);
            onBack();
          }}
        />
      )}

      {isOwnerUser && (
        <OwnerDebugPanel
          values={{
            enemyHealth: debugOverridesRef.current.enemyHealth || 100,
            playerHealth: debugOverridesRef.current.playerHealth || 100,
            maxEnemies: debugOverridesRef.current.maxEnemies || 10,
            enemySpeed: debugOverridesRef.current.enemySpeed,
            playerSpeed: debugOverridesRef.current.playerSpeed,
            spawnInterval: debugOverridesRef.current.spawnInterval || 2,
            enemyHostile: debugOverridesRef.current.enemyHostile,
            godMode: debugOverridesRef.current.godMode,
            infiniteAmmo: debugOverridesRef.current.infiniteAmmo,
            scoreMultiplier: debugOverridesRef.current.scoreMultiplier,
          }}
          onChange={(partial) => {
            debugOverridesRef.current = { ...debugOverridesRef.current, ...partial, active: true };
          }}
          enemyCount={debugEnemyCount}
          playerPos={debugPlayerPos}
          fps={debugFps}
        />
      )}
    </div>
  );
};
