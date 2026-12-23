import { getCustomWeaponIds } from "@/utils/weaponRegistry";
import { matchPotionActive, matchPotionDamage, wanderEnemyInBounds } from "@/lib/matchPotions";
import { bindShootingRelease } from "@/lib/releaseShooting";
import { useMaterialSpotTracker } from "@/features/temporary/localAdapters";
import { useWallLayer } from "@/features/temporary/useTemporaryWallLayer";
import { withRegistryFallback } from "@/utils/weaponRegistry";
import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, MessageSquare, Shield, Trophy, Medal, Swords } from "lucide-react";
import { AdminChat } from "@/features/temporary/localUi";
import { TouchControls } from "@/components/game/TouchControls";
import { supabase } from "@/features/temporary/localClient";
import { toast } from "sonner";
import { usePartySync } from "@/features/temporary/localAdapters";
import { getAdminGunProfile } from "@/utils/adminGun";
import { useAdminGunUnlock } from "@/features/temporary/localAdapters";

interface RankedModeProps {
  onTemporaryCheckpoint?: (score: number, kills: number, deaths: number) => void;
  username: string;
  onBack: () => void;
  touchscreenMode?: boolean;
  playerSkin?: string;
  adminAbuseEvents?: { event_type: string; expires_at: string }[];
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
const TEMP_WEAPON_ORDER = [...WEAPON_ORDER, "admin_gun" as Weapon, ...getCustomWeaponIds() as Weapon[]];

const TOTAL_WAVES = 100;

const generateWaveConfig = (wave: number) => {
  if (wave === 100) {
    // Ultimate Boss wave
    return { count: 1, types: ["ultimate_boss"], spawnDelay: 100, hpMultiplier: 1 };
  }
  const baseCount = Math.min(8 + wave * 2, 80);
  const spawnDelay = Math.max(100, 1000 - wave * 9);
  const hpMult = 1 + (wave - 1) * 0.15;
  let types: string[];
  if (wave <= 5) types = ["normal"];
  else if (wave <= 15) types = ["normal", "fast"];
  else if (wave <= 30) types = ["normal", "fast", "tank"];
  else if (wave <= 50) types = ["fast", "tank", "elite"];
  else if (wave <= 75) types = ["tank", "elite"];
  else types = ["elite"];
  return { count: baseCount, types, spawnDelay, hpMultiplier: hpMult };
};

const RANK_THRESHOLDS = [
  { rank: "unranked", minWaves: 0, tier: 1 },
  { rank: "rookie", minWaves: 1, tier: 1 },
  { rank: "rookie", minWaves: 2, tier: 2 },
  { rank: "rookie", minWaves: 3, tier: 3 },
  { rank: "iron", minWaves: 5, tier: 1 },
  { rank: "iron", minWaves: 7, tier: 2 },
  { rank: "iron", minWaves: 9, tier: 3 },
  { rank: "bronze", minWaves: 11, tier: 1 },
  { rank: "bronze", minWaves: 13, tier: 2 },
  { rank: "bronze", minWaves: 15, tier: 3 },
  { rank: "silver", minWaves: 18, tier: 1 },
  { rank: "silver", minWaves: 20, tier: 2 },
  { rank: "silver", minWaves: 22, tier: 3 },
  { rank: "gold", minWaves: 25, tier: 1 },
  { rank: "gold", minWaves: 28, tier: 2 },
  { rank: "gold", minWaves: 30, tier: 3 },
  { rank: "platinum", minWaves: 33, tier: 1 },
  { rank: "platinum", minWaves: 36, tier: 2 },
  { rank: "platinum", minWaves: 40, tier: 3 },
  { rank: "diamond", minWaves: 43, tier: 1 },
  { rank: "diamond", minWaves: 46, tier: 2 },
  { rank: "diamond", minWaves: 50, tier: 3 },
  { rank: "master", minWaves: 53, tier: 1 },
  { rank: "master", minWaves: 56, tier: 2 },
  { rank: "master", minWaves: 60, tier: 3 },
  { rank: "grandmaster", minWaves: 63, tier: 1 },
  { rank: "grandmaster", minWaves: 66, tier: 2 },
  { rank: "grandmaster", minWaves: 70, tier: 3 },
  { rank: "champion", minWaves: 73, tier: 1 },
  { rank: "champion", minWaves: 76, tier: 2 },
  { rank: "champion", minWaves: 80, tier: 3 },
  { rank: "pro", minWaves: 83, tier: 1 },
  { rank: "legend", minWaves: 86, tier: 1 },
  { rank: "mythic", minWaves: 89, tier: 1 },
  { rank: "immortal", minWaves: 92, tier: 1 },
  { rank: "titan", minWaves: 95, tier: 1 },
  { rank: "apex", minWaves: 98, tier: 1 },
  { rank: "transcendent", minWaves: 100, tier: 1 },
];

// Ranks at or above master earn weekly rewards
const WEEKLY_REWARD_RANKS: Record<string, { coins: number; gems: number; gold: number }> = {
  master: { coins: 500, gems: 100, gold: 50 },
  grandmaster: { coins: 1000, gems: 250, gold: 100 },
  champion: { coins: 1500, gems: 400, gold: 200 },
  pro: { coins: 2000, gems: 500, gold: 300 },
  legend: { coins: 3000, gems: 750, gold: 500 },
  mythic: { coins: 5000, gems: 1000, gold: 750 },
  immortal: { coins: 7500, gems: 1500, gold: 1000 },
  titan: { coins: 10000, gems: 2000, gold: 1500 },
  apex: { coins: 15000, gems: 3000, gold: 2000 },
  transcendent: { coins: 25000, gems: 5000, gold: 3000 },
};

const RANK_COLORS: Record<string, string> = {
  unranked: "#6B7280",
  rookie: "#9CA3AF",
  iron: "#78716C",
  bronze: "#CD7F32",
  silver: "#C0C0C0",
  gold: "#FFD700",
  platinum: "#00CED1",
  diamond: "#B9F2FF",
  master: "#FF6B6B",
  grandmaster: "#FF4500",
  champion: "#DC143C",
  pro: "#8B5CF6",
  legend: "#F59E0B",
  mythic: "#EC4899",
  immortal: "#06B6D4",
  titan: "#64748B",
  apex: "#EF4444",
  transcendent: "#FFFFFF",
};

interface Enemy {
  id: string;
  x: number;
  y: number;
  r: number;
  speed: number;
  hp: number;
  maxHp: number;
  color: string;
  type: "normal" | "fast" | "tank" | "elite" | "ultimate_boss";
  stun: number;
  lastShot: number;
}

export const RankedMode = ({ username, onBack, touchscreenMode = false, playerSkin = "#FFF3D6", adminAbuseEvents = [], partyCode = null , onTemporaryCheckpoint } : RankedModeProps) => {
  const temporaryCheckpointRef = useRef(onTemporaryCheckpoint);
  temporaryCheckpointRef.current = onTemporaryCheckpoint;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [gameState, setGameState] = useState<"ready" | "playing" | "waveComplete" | "victory" | "defeat">("ready");
  const [currentWave, setCurrentWave] = useState(1);
  const [score, setScore] = useState(0);
  const [health, setHealth] = useState(100);
  const [maxHealth] = useState(100);
  const [ammo, setAmmo] = useState(10);
  const [maxAmmo, setMaxAmmo] = useState(10);
  const [currentWeapon, setCurrentWeapon] = useState<Weapon>("pistol");
  const [unlockedWeapons, setUnlockedWeapons] = useState<Weapon[]>([...TEMP_WEAPON_ORDER]);
  useAdminGunUnlock(unlockedWeapons as any, setUnlockedWeapons as any);
  const [kills, setKills] = useState(0);
  useEffect(() => {
    temporaryCheckpointRef.current?.(score, kills, 0);
  }, [score, kills]);
  const [earnedRank, setEarnedRank] = useState<string | null>(null);
  const [earnedTier, setEarnedTier] = useState<number | null>(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [spawnImmunity, setSpawnImmunity] = useState(true);
  const [enemiesRemaining, setEnemiesRemaining] = useState(0);

  const playerRef = useRef<any>(null);
  useMaterialSpotTracker(playerRef, canvasRef);
  const wall = useWallLayer(playerRef as any, canvasRef, kills, touchscreenMode);
  const localPartyIdRef = useRef(`party_${crypto.randomUUID()}`);
  const { updateLocalState: updatePartyState, broadcastBullets: broadcastPartyBullets, drawRemotePlayers: drawPartyPlayers, isActive: partyActive } = usePartySync(partyCode, localPartyIdRef.current, username, "rankedmode");
  const enemiesRef = useRef<Enemy[]>([]);
  const bulletsRef = useRef<any[]>([]);
  const enemyBulletsRef = useRef<any[]>([]);
  const pickupsRef = useRef<any[]>([]);
  const particlesRef = useRef<any[]>([]);
  const keysRef = useRef<Record<string, boolean>>({});
  const mouseRef = useRef({ x: 480, y: 320, down: false });
  const spawnedCountRef = useRef(0);
  const animationFrameRef = useRef<number | undefined>(undefined);
  const lastSpawnTimeRef = useRef(0);
  const adminGunActiveRef = useRef(false);
  const adminStateRef = useRef<AdminState>({ active: false, godMode: false, speedMultiplier: 1, infiniteAmmo: false });
  const specialPowerRef = useRef<string | null>(null);
  const teleportCooldownRef = useRef(0);
  const spawnImmunityRef = useRef(true);
  const waveRef = useRef(1);

  const touchMoveRef = useRef({ x: 0, y: 0 });
  const touchAimRef = useRef({ x: 480, y: 320 });
  const touchShootingRef = useRef(false);

  useEffect(() => {
    checkPermissions();
    loadWeapons();
    loadSpecialPower();
    applyAdminAbuseEvents();
  }, []);

  const applyAdminAbuseEvents = () => {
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
  };

  const loadSpecialPower = () => {
    try {
      const customSkinData = localStorage.getItem("selectedCustomSkin");
      if (customSkinData) {
        const parsed = JSON.parse(customSkinData);
        specialPowerRef.current = parsed.specialPower || null;
      }
      const equippedPower = localStorage.getItem("equippedPower");
      if (equippedPower) {
        specialPowerRef.current = equippedPower;
      }
    } catch (e) {
      console.error("Error loading special power:", e);
    }
  };

  const checkPermissions = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .in("role", ["admin", "owner"]);

    if (roleData && roleData.length > 0) {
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

  const loadWeapons = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select("total_score")
      .eq("user_id", user.id)
      .single();

    const { data: progress } = await supabase
      .from("player_progress")
      .select("unlocked_weapons")
      .eq("user_id", user.id)
      .single();

    const currentTotalScore = profile?.total_score || 0;
    
    const scoreUnlocked: Weapon[] = [];
    for (const weapon of WEAPON_ORDER) {
      if (WEAPONS[weapon].unlockScore <= currentTotalScore) {
        scoreUnlocked.push(weapon);
      }
    }
    
    const dbUnlocked = (progress?.unlocked_weapons as Weapon[]) || [];
    const allUnlocked = [...new Set([...scoreUnlocked, ...dbUnlocked])];
    const sortedUnlocked = WEAPON_ORDER.filter(w => allUnlocked.includes(w));
    setUnlockedWeapons(sortedUnlocked.length > 0 ? sortedUnlocked : [...TEMP_WEAPON_ORDER]);
  };

  const getEnemyStats = (type: string, wave: number) => {
    const config = generateWaveConfig(wave);
    const hpMult = config.hpMultiplier;
    if (type === "ultimate_boss") {
      // Level 15 hard boss: massive HP, moderate speed, huge size
      return { hp: Math.floor(15000 * hpMult), speed: 35, color: "#FF0000", r: 50 };
    }
    switch (type) {
      case "fast":
        return { hp: Math.floor(40 * hpMult), speed: 120, color: "#00FF00", r: 14 };
      case "tank":
        return { hp: Math.floor(150 * hpMult), speed: 40, color: "#0000FF", r: 22 };
      case "elite":
        return { hp: Math.floor(100 * hpMult), speed: 80, color: "#FF00FF", r: 18 };
      default:
        return { hp: Math.floor(60 * hpMult), speed: 60, color: "#FF6B6B", r: 16 };
    }
  };

  const spawnEnemy = useCallback((wave: number) => {
    const waveConfig = generateWaveConfig(wave);
    if (spawnedCountRef.current >= waveConfig.count) return;

    // Use fixed canvas dimensions instead of checking canvas ref
    const W = 960;
    const H = 640;

    const types = waveConfig.types;
    const type = types[Math.floor(Math.random() * types.length)] as Enemy["type"];
    const stats = getEnemyStats(type, wave);

    const side = Math.floor(Math.random() * 4);
    let x = 0, y = 0;
    switch (side) {
      case 0: x = Math.random() * W; y = -30; break;
      case 1: x = W + 30; y = Math.random() * H; break;
      case 2: x = Math.random() * W; y = H + 30; break;
      case 3: x = -30; y = Math.random() * H; break;
    }

    const newEnemy: Enemy = {
      id: `enemy_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      x, y,
      r: stats.r,
      speed: stats.speed,
      hp: stats.hp,
      maxHp: stats.hp,
      color: stats.color,
      type,
      stun: 0,
      lastShot: -1,
    };

    enemiesRef.current.push(newEnemy);
    spawnedCountRef.current++;
    setEnemiesRemaining(prev => prev + 1);
  }, []);

  const startWave = useCallback(() => {
    try {
      const waveConfig = generateWaveConfig(currentWave);
      if (!waveConfig) return;

      setGameState("playing");
      keysRef.current = {};
      enemiesRef.current = [];
      bulletsRef.current = [];
      enemyBulletsRef.current = [];
      pickupsRef.current = [];
      particlesRef.current = [];
      spawnedCountRef.current = 0;
      lastSpawnTimeRef.current = 0;
      waveRef.current = currentWave;
      setEnemiesRemaining(0);

      const startHp = specialPowerRef.current === "shield" ? 125 : 100;
      playerRef.current = {
        x: 480,
        y: 320,
        r: 14,
        speed: 180,
        angle: 0,
        weapon: currentWeapon,
        lastShot: -1,
        lastMelee: -1,
        hp: startHp,
        ammo: WEAPONS[currentWeapon].ammo,
        maxAmmo: WEAPONS[currentWeapon].maxAmmo,
      };

      setHealth(startHp);
      setAmmo(WEAPONS[currentWeapon].ammo);
      setMaxAmmo(WEAPONS[currentWeapon].maxAmmo);

      spawnImmunityRef.current = true;
      setSpawnImmunity(true);
      setTimeout(() => {
        spawnImmunityRef.current = false;
        setSpawnImmunity(false);
      }, 3000);
    } catch (error) {
      console.error("Error starting Ranked wave:", error);
    }
  }, [currentWave, currentWeapon]);

  const calculateRank = (wavesCompleted: number): { rank: string; tier: number } | null => {
    if (wavesCompleted === 0) return null;

    let bestRank = RANK_THRESHOLDS[0]!;
    for (const threshold of RANK_THRESHOLDS) {
      if (wavesCompleted >= threshold.minWaves) {
        bestRank = threshold;
      }
    }
    return { rank: bestRank.rank, tier: bestRank.tier };
  };

  const endMatch = async (victory: boolean) => {
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);

    const wavesCompleted = victory ? TOTAL_WAVES : currentWave - 1;
    const rankResult = calculateRank(wavesCompleted);

    if (rankResult) {
      setEarnedRank(rankResult.rank);
      setEarnedTier(rankResult.tier);
    }

    setGameState(victory ? "victory" : "defeat");

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from("ranked_matches").insert({
          user_id: user.id,
          waves_completed: wavesCompleted,
          enemies_killed: kills,
          victory,
          rank_earned: rankResult?.rank || null,
          tier_earned: rankResult?.tier || null,
        });

        if (rankResult) {
          const { data: currentProfile } = await supabase
            .from("profiles")
            .select("ranked_rank, ranked_tier, total_score")
            .eq("user_id", user.id)
            .single();

          const rankOrder = ["unranked", "rookie", "iron", "bronze", "silver", "gold", "platinum", "diamond", "master", "grandmaster", "champion", "pro", "legend", "mythic", "immortal", "titan", "apex", "transcendent"];
          // getRankColor is also updated below
          const currentRankIndex = currentProfile?.ranked_rank ? rankOrder.indexOf(currentProfile.ranked_rank) : -1;
          const newRankIndex = rankOrder.indexOf(rankResult.rank);

          const shouldUpdate = newRankIndex > currentRankIndex ||
            (newRankIndex === currentRankIndex && (rankResult.tier || 0) > (currentProfile?.ranked_tier || 0));

          if (shouldUpdate) {
            await supabase
              .from("profiles")
              .update({
                ranked_rank: rankResult.rank,
                ranked_tier: rankResult.tier,
              })
              .eq("user_id", user.id);

            toast.success(`New rank achieved: ${rankResult.rank.toUpperCase()} ${rankResult.tier}!`);
          }

          // Update total score
          const currentScore = currentProfile?.total_score || 0;
          await supabase
            .from("profiles")
            .update({ total_score: currentScore + score })
            .eq("user_id", user.id);
        }
      }
    } catch (error) {
      console.error("Error saving ranked match:", error);
    }
  };

  const nextWave = () => {
    if (currentWave < TOTAL_WAVES) {
      setCurrentWave(prev => prev + 1);
      setGameState("ready");
    } else {
      endMatch(true);
    }
  };

  const handleCommand = useCallback((cmd: string) => {
    if (!hasPermission && !adminStateRef.current.active) return;

    if (cmd.startsWith("/godmode")) {
      adminStateRef.current.godMode = !adminStateRef.current.godMode;
      toast.success(adminStateRef.current.godMode ? "Godmode ON" : "Godmode OFF");
    } else if (cmd.startsWith("/infiniteammo")) {
      adminStateRef.current.infiniteAmmo = !adminStateRef.current.infiniteAmmo;
      toast.success(adminStateRef.current.infiniteAmmo ? "Infinite ammo ON" : "Infinite ammo OFF");
    } else if (cmd.startsWith("/give")) {
      setUnlockedWeapons([...WEAPON_ORDER]);
      toast.success("All weapons unlocked!");
    } else if (cmd.startsWith("/heal")) {
      const match = cmd.match(/\/heal\s+(\d+)/);
      const amount = match ? parseInt(match[1]!) : 100;
      if (playerRef.current) {
        playerRef.current.hp = Math.min(maxHealth, playerRef.current.hp + amount);
        setHealth(playerRef.current.hp);
        toast.success(`Healed ${amount} HP`);
      }
    } else if (cmd.startsWith("/nuke")) {
      enemiesRef.current.length = 0;
      setEnemiesRemaining(0);
      toast.success("All enemies nuked!");
    } else if (cmd.startsWith("/speed")) {
      const match = cmd.match(/\/speed\s+(\d+(?:\.\d+)?)/);
      if (match) {
        adminStateRef.current.speedMultiplier = parseFloat(match[1]!);
        toast.success(`Speed set to ${match[1]}x`);
      }
    }
  }, [hasPermission, maxHealth]);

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
      const weaponConfig = WEAPONS[playerRef.current.weapon as Weapon];
      playerRef.current.ammo = weaponConfig.maxAmmo;
      setAmmo(weaponConfig.maxAmmo);
    }
  }, []);

  // Main game loop
  useEffect(() => {
    if (gameState !== "playing") return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    let time = 0;
    let last = performance.now();

    const rand = (min: number, max: number) => Math.random() * (max - min) + min;

    const spawnParticles = (x: number, y: number, color: string, count = 10) => {
      for (let i = 0; i < count; i++) {
        particlesRef.current.push({ x, y, vx: rand(-120, 120), vy: rand(-120, 120), life: rand(0.3, 0.9), color });
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = true;
      
      const player = playerRef.current;
      if (!player) return;

      if (e.key.toLowerCase() === "r" && player.ammo < player.maxAmmo && !WEAPONS[player.weapon as Weapon].isMelee) {
        player.ammo = player.maxAmmo;
        setAmmo(player.ammo);
      }

      // Teleport power
      if (e.key.toLowerCase() === "shift" && specialPowerRef.current === "teleport") {
        const now = performance.now();
        if (now - teleportCooldownRef.current >= 3000) {
          teleportCooldownRef.current = now;
          const teleportDist = 150;
          const newX = player.x + Math.cos(player.angle) * teleportDist;
          const newY = player.y + Math.sin(player.angle) * teleportDist;
          player.x = Math.max(20, Math.min(W - 20, newX));
          player.y = Math.max(20, Math.min(H - 20, newY));
          spawnParticles(player.x, player.y, "#00FFFF", 20);
          toast.info("Teleported!");
        }
      }

      const keyNum = parseInt(e.key);
      if (keyNum >= 1 && keyNum <= unlockedWeapons.length) {
        const weapon = unlockedWeapons[keyNum - 1];
        if (weapon) {
          player.weapon = weapon;
          const weaponConfig = WEAPONS[weapon];
          player.ammo = weaponConfig.ammo;
          player.maxAmmo = weaponConfig.maxAmmo;
          setCurrentWeapon(weapon);
          setAmmo(player.ammo);
          setMaxAmmo(player.maxAmmo);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseRef.current.x = (e.clientX - rect.left) * (canvas.width / rect.width);
      mouseRef.current.y = (e.clientY - rect.top) * (canvas.height / rect.height);
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 0) mouseRef.current.down = true;
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 0) mouseRef.current.down = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mousedown", handleMouseDown);
    canvas.addEventListener("mouseup", handleMouseUp);
    const cleanupShootingRelease = bindShootingRelease(() => handleMouseUp({ button: 0 } as MouseEvent));
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    const gameLoop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      time += dt;

      const player = playerRef.current;
      if (!player) {
        animationFrameRef.current = requestAnimationFrame(gameLoop);
        return;
      }

      const enemies = enemiesRef.current;
      const bullets = bulletsRef.current;
      const enemyBullets = enemyBulletsRef.current;
      wall.tick(player, enemies, enemyBullets, setHealth);
      const pickups = pickupsRef.current;
      const particles = particlesRef.current;

      // Check game over
      if (player.hp <= 0 && !adminStateRef.current.godMode) {
        endMatch(false);
        return;
      }

      // Spawn enemies inside game loop (timer-based)
      const wave = waveRef.current;
      const waveConfig = generateWaveConfig(wave);
      if (spawnedCountRef.current < waveConfig.count) {
        const spawnDelaySeconds = waveConfig.spawnDelay / 1000;
        if (time - lastSpawnTimeRef.current >= spawnDelaySeconds) {
          lastSpawnTimeRef.current = time;
          spawnEnemy(wave);
        }
      }

      // Check wave complete
      if (spawnedCountRef.current >= waveConfig.count && enemies.length === 0) {
        setGameState("waveComplete");
        return;
      }

      // Handle input
      let dx = 0, dy = 0;
      if (touchscreenMode) {
        dx = touchMoveRef.current.x;
        dy = touchMoveRef.current.y;
        mouseRef.current.x = touchAimRef.current.x;
        mouseRef.current.y = touchAimRef.current.y;
        mouseRef.current.down = touchShootingRef.current && !wall.buildModeRef.current;
      } else {
        if (keysRef.current["w"] || keysRef.current["arrowup"]) dy -= 1;
        if (keysRef.current["s"] || keysRef.current["arrowdown"]) dy += 1;
        if (keysRef.current["a"] || keysRef.current["arrowleft"]) dx -= 1;
        if (keysRef.current["d"] || keysRef.current["arrowright"]) dx += 1;
      }

      player.angle = Math.atan2(mouseRef.current.y - player.y, mouseRef.current.x - player.x);

      // Sync state to party members
      if (partyActive) {
        updatePartyState({ x: player.x, y: player.y, angle: player.angle, hp: player.hp, weapon: player.weapon, skin: playerSkin || "#FFF3D6", score: 0 });
      }

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        dx /= len; dy /= len;
        let speedMult = adminStateRef.current.speedMultiplier;
        if (specialPowerRef.current === "speed") speedMult *= 1.3;
        player.x = Math.max(20, Math.min(W - 20, player.x + dx * player.speed * speedMult * dt));
        player.y = Math.max(20, Math.min(H - 20, player.y + dy * player.speed * speedMult * dt));
      }

      // Shooting
      const weapon = WEAPONS[player.weapon as Weapon];
      const hasInfiniteAmmo = adminStateRef.current.godMode || adminStateRef.current.infiniteAmmo;

      if (weapon.isMelee) {
        if (mouseRef.current.down && time - player.lastMelee >= weapon.fireRate) {
          player.lastMelee = time;
          const meleeRange = 50;
          spawnParticles(player.x + Math.cos(player.angle) * meleeRange, player.y + Math.sin(player.angle) * meleeRange, weapon.color, 10);
          
          for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i]!;
            const edx = e.x - player.x;
            const edy = e.y - player.y;
            const dist = Math.hypot(edx, edy);
            const angleToEnemy = Math.atan2(edy, edx);
            const angleDiff = Math.abs(angleToEnemy - player.angle);
            
            if (dist <= meleeRange && angleDiff < 0.5) {
              const damageMultiplier = specialPowerRef.current === "double_damage" ? 2 : 1;
              e.hp -= matchPotionDamage(weapon.damage) * damageMultiplier;
              e.stun = 0.6;
              spawnParticles(e.x, e.y, weapon.color, 12);
              if (e.hp <= 0) {
                spawnParticles(e.x, e.y, "#FF6B6B", 20);
                setScore(prev => prev + 10);
                setKills(prev => prev + 1);
                setEnemiesRemaining(prev => prev - 1);
                if (Math.random() < 0.35) pickups.push({ x: e.x, y: e.y, r: 10, amt: 2, ttl: 18 });
                enemies.splice(i, 1);
              }
            }
          }
        }
      } else {
        const isAdminGun = player.weapon === "admin_gun";
        if (isAdminGun) { adminStateRef.current.godMode = true; adminStateRef.current.infiniteAmmo = true; }
        const adminProfile = isAdminGun ? getAdminGunProfile(time) : null;
        const effectiveFireRate = isAdminGun ? (adminProfile?.fireRate || 0.04) : weapon.fireRate;
        if (mouseRef.current.down && time - player.lastShot >= effectiveFireRate && (hasInfiniteAmmo || player.ammo > 0)) {
          player.lastShot = time;
          if (!hasInfiniteAmmo) {
            player.ammo--;
            setAmmo(player.ammo);
          }

          const bulletsToFire = isAdminGun ? (adminProfile?.count || 1) : (player.weapon === "shotgun" ? 5 : 1);
          const dmgMult = specialPowerRef.current === "double_damage" ? 2 : 1;
          
          for (let i = 0; i < bulletsToFire; i++) {
            const spread = weapon.spread * (Math.PI / 180);
            const finalAngle = player.angle + rand(-spread, spread);
            bullets.push({
              x: player.x + Math.cos(player.angle) * player.r * 1.6,
              y: player.y + Math.sin(player.angle) * player.r * 1.6,
              vx: Math.cos(finalAngle) * weapon.bulletSpeed,
              vy: Math.sin(finalAngle) * weapon.bulletSpeed,
              r: 8,
              life: 2.5,
              dmg: matchPotionDamage(weapon.damage) * dmgMult,
              color: weapon.color,
            });
          }
          spawnParticles(player.x + Math.cos(player.angle) * player.r * 1.6, player.y + Math.sin(player.angle) * player.r * 1.6, weapon.color, 6);
          if (partyActive) { broadcastPartyBullets(bullets.slice(-bulletsToFire).map(b => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: b.r, dmg: b.dmg, color: b.color, life: b.life }))); }
        }
      }

      // Update bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        if (b.life <= 0 || b.x < -50 || b.x > W + 50 || b.y < -50 || b.y > H + 50) {
          bullets.splice(i, 1);
          continue;
        }

        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j]!;
          const edx = b.x - e.x, edy = b.y - e.y;
          if (edx * edx + edy * edy <= (b.r + e.r) * (b.r + e.r)) {
            e.hp -= b.dmg;
            e.stun = 0.6;
            spawnParticles(b.x, b.y, "#FFF3D6", 8);
            if (e.hp <= 0) {
              spawnParticles(e.x, e.y, "#FF6B6B", 16);
              setScore(prev => prev + 10);
              setKills(prev => prev + 1);
              setEnemiesRemaining(prev => prev - 1);
              if (Math.random() < 0.35) pickups.push({ x: e.x, y: e.y, r: 10, amt: 2, ttl: 18 });
              enemies.splice(j, 1);
            }
            bullets.splice(i, 1);
            break;
          }
        }
      }

      // Update enemy bullets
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
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i]!;
        if (e.stun > 0) {
          e.stun = Math.max(0, e.stun - dt);
          continue;
        }
        if (matchPotionActive("invisibility")) { wanderEnemyInBounds(e, dt, W, H); continue; }
        const vx = player.x - e.x, vy = player.y - e.y;
        const d = Math.hypot(vx, vy);
        
        // Slow motion power
        let speedMult = 1;
        if (specialPowerRef.current === "slow_motion" && d < 200) {
          speedMult = 0.5;
        }
        
        if (d > 0) {
          e.x += (vx / d) * e.speed * speedMult * dt;
          e.y += (vy / d) * e.speed * speedMult * dt;
        }

        // Enemy collision damage
        if (d < player.r + e.r) {
          if (!adminStateRef.current.godMode && !isImmune && !matchPotionActive("invisibility")) {
            player.hp -= 5 * dt;
            setHealth(Math.max(0, player.hp));
          }
        }

        // Enemy shooting
        const shootInterval = e.type === "ultimate_boss" ? 1.0 : 3.5;
        const shootRange = e.type === "ultimate_boss" ? 600 : 350;
        if (d < shootRange && time - e.lastShot >= shootInterval) {
          e.lastShot = time;
          const ang = Math.atan2(player.y - e.y, player.x - e.x);
          const spreadMod = specialPowerRef.current === "invisibility" ? rand(-0.5, 0.5) : 0;
          const bulletCount = e.type === "ultimate_boss" ? 5 : 1;
          const bulletDmg = e.type === "ultimate_boss" ? 25 : 10;
          for (let b = 0; b < bulletCount; b++) {
            const bSpread = e.type === "ultimate_boss" ? rand(-0.4, 0.4) : 0;
            enemyBullets.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(ang + spreadMod + bSpread) * 250,
              vy: Math.sin(ang + spreadMod + bSpread) * 250,
              r: e.type === "ultimate_boss" ? 10 : 6,
              life: 3,
              dmg: bulletDmg,
              color: e.type === "ultimate_boss" ? "#FF0000" : "#FF4444",
            });
          }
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
          if (!WEAPONS[player.weapon as Weapon].isMelee) {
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

      // Draw
      ctx.clearRect(0, 0, W, H);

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
      for (const e of enemies) {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(0, 0, e.r, 0, Math.PI * 2);
        ctx.fill();
        // Ultimate boss gets special rendering
        if (e.type === "ultimate_boss") {
          // Pulsing red glow
          ctx.save();
          ctx.globalAlpha = 0.3 + Math.sin(time * 4) * 0.2;
          ctx.fillStyle = "#FF0000";
          ctx.beginPath();
          ctx.arc(0, 0, e.r + 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          // Boss label
          ctx.font = "bold 14px sans-serif";
          ctx.fillStyle = "#FFD700";
          ctx.textAlign = "center";
          ctx.fillText("⚠ ULTIMATE BOSS ⚠", 0, -e.r - 20);
          // Wide HP bar
          const bossHpW = 80;
          ctx.fillStyle = "#333";
          ctx.fillRect(-bossHpW / 2, -e.r - 14, bossHpW, 8);
          ctx.fillStyle = "#FF0000";
          ctx.fillRect(-bossHpW / 2, -e.r - 14, bossHpW * Math.max(0, e.hp / e.maxHp), 8);
        } else {
          const hpW = 28;
          ctx.fillStyle = "#333";
          ctx.fillRect(-hpW / 2, -e.r - 12, hpW, 6);
          ctx.fillStyle = e.color;
          ctx.fillRect(-hpW / 2, -e.r - 12, hpW * Math.max(0, e.hp / e.maxHp), 6);
          ctx.font = "8px sans-serif";
          ctx.fillStyle = "#fff";
          ctx.textAlign = "center";
          ctx.fillText(e.type[0]!.toUpperCase(), 0, 4);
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
      
      if (isImmune) {
        ctx.strokeStyle = "#FFD700";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, player.r + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      
      ctx.fillStyle = playerSkin;
      ctx.beginPath();
      ctx.arc(0, 0, player.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2b2b2b";
      ctx.beginPath();
      ctx.arc(player.r * 0.45, -4, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = weapon.color;
      if (weapon.isMelee) {
        ctx.fillRect(player.r - 2, -3, 25, 6);
      } else {
        ctx.fillRect(player.r - 2, -6, 18, 12);
      }
      ctx.restore();

      // Draw party members
      if (partyActive) {
        drawPartyPlayers(ctx, player.r, WEAPONS as any);
      }

      // Draw particles
      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / 0.9);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        ctx.restore();
      }

      // Draw crosshair
      ctx.save();
      ctx.strokeStyle = "#fff";
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(mouseRef.current.x - 8, mouseRef.current.y);
      ctx.lineTo(mouseRef.current.x + 8, mouseRef.current.y);
      ctx.moveTo(mouseRef.current.x, mouseRef.current.y - 8);
      ctx.lineTo(mouseRef.current.x, mouseRef.current.y + 8);
      ctx.stroke();
      ctx.restore();

      // Draw party members during active gameplay
      if (partyActive) { drawPartyPlayers(ctx, player.r, WEAPONS as any); }

      animationFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animationFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mousedown", handleMouseDown);
      cleanupShootingRelease(); canvas.removeEventListener("mouseup", handleMouseUp);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [gameState, unlockedWeapons, currentWave, playerSkin, touchscreenMode]);

  const getRankColor = (rank: string) => {
    return RANK_COLORS[rank] ? `text-[${RANK_COLORS[rank]}]` : "text-muted-foreground";
  };

  const getRankStyle = (rank: string) => {
    return { color: RANK_COLORS[rank] || "#6B7280" };
  };

  // Ready screen
  if (gameState === "ready") {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <Card className="p-8 max-w-md w-full text-center space-y-6">
          <div className="flex items-center justify-center gap-2">
            <Swords className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-bold">Ranked Mode</h1>
          </div>
          <div className="space-y-2">
            <Badge variant="secondary" className="text-lg px-4 py-2">
              Wave {currentWave} of {TOTAL_WAVES}
            </Badge>
            <p className="text-muted-foreground">
              {currentWave === 1 ? `Survive ${TOTAL_WAVES} waves to earn Transcendent rank!` : currentWave === TOTAL_WAVES ? "⚠️ ULTIMATE BOSS AWAITS!" : "Get ready for the next wave..."}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="bg-secondary/50 p-3 rounded-lg">
              <p className="text-muted-foreground">Score</p>
              <p className="text-xl font-bold text-primary">{score}</p>
            </div>
            <div className="bg-secondary/50 p-3 rounded-lg">
              <p className="text-muted-foreground">Kills</p>
              <p className="text-xl font-bold">{kills}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onBack} className="flex-1">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Exit
            </Button>
            <Button variant="gaming" onClick={startWave} className="flex-1">
              {currentWave === 1 ? "Start Match" : "Next Wave"}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // Wave complete screen
  if (gameState === "waveComplete") {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <Card className="p-8 max-w-md w-full text-center space-y-6">
          <div className="flex items-center justify-center gap-2">
            <Trophy className="w-8 h-8 text-yellow-400" />
            <h1 className="text-3xl font-bold">Wave {currentWave} Complete!</h1>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="bg-secondary/50 p-3 rounded-lg">
              <p className="text-muted-foreground">Score</p>
              <p className="text-xl font-bold text-primary">{score}</p>
            </div>
            <div className="bg-secondary/50 p-3 rounded-lg">
              <p className="text-muted-foreground">Kills</p>
              <p className="text-xl font-bold">{kills}</p>
            </div>
          </div>
          <Button variant="gaming" onClick={nextWave} className="w-full">
            {currentWave < TOTAL_WAVES ? `Continue to Wave ${currentWave + 1}${currentWave + 1 === TOTAL_WAVES ? " (ULTIMATE BOSS)" : ""}` : "Claim Victory!"}
          </Button>
        </Card>
      </div>
    );
  }

  // Victory/Defeat screen
  if (gameState === "victory" || gameState === "defeat") {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <Card className="p-8 max-w-md w-full text-center space-y-6">
          <div className="flex items-center justify-center gap-2">
            {gameState === "victory" ? (
              <Trophy className="w-10 h-10 text-yellow-400" />
            ) : (
              <Shield className="w-10 h-10 text-red-500" />
            )}
            <h1 className="text-3xl font-bold">
              {gameState === "victory" ? "Victory!" : "Defeat"}
            </h1>
          </div>
          {earnedRank && (
            <div className="space-y-2">
              <p className="text-muted-foreground">Rank Earned</p>
              <div className="text-4xl font-bold" style={getRankStyle(earnedRank)}>
                {earnedRank.toUpperCase()} {earnedTier}
              </div>
              {WEEKLY_REWARD_RANKS[earnedRank] && (
                <div className="mt-2 p-3 rounded-lg bg-primary/10 border border-primary/30 text-sm">
                  <p className="font-semibold text-primary">🎁 Weekly Rank Reward</p>
                  <p className="text-muted-foreground text-xs mt-1">
                    As a <span className="font-bold" style={getRankStyle(earnedRank)}>{earnedRank.toUpperCase()}</span> player, you earn weekly:
                  </p>
                  <div className="flex gap-3 justify-center mt-2 text-xs">
                    <span className="text-yellow-400">🪙 {WEEKLY_REWARD_RANKS[earnedRank].coins}</span>
                    <span className="text-purple-400">💎 {WEEKLY_REWARD_RANKS[earnedRank].gems}</span>
                    <span className="text-amber-400">⭐ {WEEKLY_REWARD_RANKS[earnedRank].gold}</span>
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div className="bg-secondary/50 p-3 rounded-lg">
              <p className="text-muted-foreground">Waves</p>
              <p className="text-xl font-bold">{gameState === "victory" ? TOTAL_WAVES : currentWave - 1}</p>
            </div>
            <div className="bg-secondary/50 p-3 rounded-lg">
              <p className="text-muted-foreground">Score</p>
              <p className="text-xl font-bold text-primary">{score}</p>
            </div>
            <div className="bg-secondary/50 p-3 rounded-lg">
              <p className="text-muted-foreground">Kills</p>
              <p className="text-xl font-bold">{kills}</p>
            </div>
          </div>
          <Button variant="outline" onClick={onBack} className="w-full">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Menu
          </Button>
        </Card>
      </div>
    );
  }

  // Game screen
  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen">
      {/* HUD - Left */}
      <div className="fixed left-4 top-4 bg-card/80 backdrop-blur-sm border border-border rounded-lg p-4 space-y-2">
        <div className="font-bold text-lg flex items-center gap-2">
          <Swords className="w-5 h-5 text-primary" />
          Ranked
        </div>
        <div className="text-sm text-muted-foreground space-y-1">
          <div><span className="text-primary font-mono">WASD</span> move</div>
          <div><span className="text-primary font-mono">Mouse</span> aim</div>
          <div><span className="text-primary font-mono">LMB</span> shoot</div>
          {!WEAPONS[currentWeapon].isMelee && <div><span className="text-primary font-mono">R</span> reload</div>}
        </div>
      </div>

      {/* HUD - Right */}
      <div className="fixed right-4 top-4 bg-card/80 backdrop-blur-sm border border-border rounded-lg p-4 space-y-3 min-w-[180px]">
        <div className="flex items-center gap-2">
          <Badge variant="secondary">Wave {currentWave}/{TOTAL_WAVES}</Badge>
          <span className="text-sm text-muted-foreground">{enemiesRemaining} left</span>
        </div>
        
        <div className="flex justify-between items-center">
          <span className="text-sm text-muted-foreground">Health</span>
          <span className="font-bold text-lg">{Math.round(health)}</span>
        </div>
        <Progress value={(health / maxHealth) * 100} className="h-3" />

        {spawnImmunity && (
          <div className="flex items-center gap-2 text-yellow-500 text-sm">
            <Shield className="w-4 h-4" />
            <span>Spawn Protection</span>
          </div>
        )}

        <div className="flex justify-between items-center">
          <span className="text-sm text-muted-foreground">Weapon</span>
          <span className="font-bold" style={{ color: WEAPONS[currentWeapon].color }}>
            {WEAPONS[currentWeapon].name}
          </span>
        </div>
        
        {!WEAPONS[currentWeapon].isMelee && (
          <>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Ammo</span>
              <span className="font-bold text-lg">{ammo}/{maxAmmo}</span>
            </div>
            <Progress value={(ammo / maxAmmo) * 100} className="h-2" />
          </>
        )}

        <div className="pt-2 border-t border-border">
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Score</span>
            <span className="font-bold text-lg text-primary">{score}</span>
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            Kills: {kills}
          </div>
        </div>
      </div>

      {/* Weapon Hotbar - Organized layout */}
      <div className="fixed bottom-4 left-4 right-4 flex justify-center z-10">
        <div className="bg-card/90 backdrop-blur-sm border border-border rounded-lg p-2 flex gap-1 flex-wrap justify-center max-w-[600px]">
          {unlockedWeapons.slice(0, 8).map((weapon, index) => (
            <div
              key={weapon}
              className={`w-10 h-10 rounded-lg flex flex-col items-center justify-center cursor-pointer transition-all ${
                currentWeapon === weapon
                  ? "bg-primary text-primary-foreground ring-2 ring-primary"
                  : "bg-secondary hover:bg-secondary/80"
              }`}
              onClick={() => {
                if (playerRef.current) {
                  playerRef.current.weapon = weapon;
                  const weaponConfig = WEAPONS[weapon];
                  playerRef.current.ammo = weaponConfig.ammo;
                  playerRef.current.maxAmmo = weaponConfig.maxAmmo;
                  setCurrentWeapon(weapon);
                  setAmmo(weaponConfig.ammo);
                  setMaxAmmo(weaponConfig.maxAmmo);
                }
              }}
            >
              <span className="text-[9px] opacity-70">{index + 1}</span>
              <span className="text-[9px] font-medium text-center leading-tight">{WEAPONS[weapon].name.slice(0, 4)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Buttons above hotbar */}
      <div className="fixed bottom-[72px] left-1/2 -translate-x-1/2 flex gap-2 z-20">
        <Button variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-1" />
          Exit
        </Button>
        <Button variant="outline" size="sm" onClick={() => setChatOpen(!chatOpen)}>
          <MessageSquare className="w-4 h-4 mr-1" />
          Console
        </Button>
      </div>

      {wall.layer}

      <canvas 
        ref={canvasRef} 
        width={960} 
        height={640} 
        className="border-2 border-border rounded-lg shadow-2xl"
      />

      <AdminChat
        open={chatOpen}
        onOpenChange={setChatOpen}
        onCommand={handleCommand}
        onShowOnlinePlayers={() => {}}
      />

      {touchscreenMode && (
        <TouchControls
          onMove={handleTouchMove}
          onAim={handleTouchAim}
          onShoot={handleTouchShoot}
          onReload={handleTouchReload}
          canvasWidth={960}
          canvasHeight={640}
        />
      )}
    </div>
  );
};
