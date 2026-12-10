import { getCustomWeaponIds } from "@/utils/weaponRegistry";
import { matchPotionActive, matchPotionDamage, wanderEnemyInBounds } from "@/lib/matchPotions";
import { bindShootingRelease } from "@/lib/releaseShooting";
import { useMaterialSpotTracker } from "@/features/temporary/localAdapters";
import { useWallLayer } from "@/features/temporary/useTemporaryWallLayer";
import { withRegistryFallback } from "@/utils/weaponRegistry";
import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, MessageSquare, Shield } from "lucide-react";
import { AdminChat } from "@/features/temporary/localUi";
import { TouchControls } from "@/components/game/TouchControls";
import { supabase } from "@/features/temporary/localClient";
import { toast } from "sonner";
import { usePartySync } from "@/features/temporary/localAdapters";
import { getAdminGunProfile } from "@/utils/adminGun";
import { useAdminGunUnlock } from "@/features/temporary/localAdapters";
import { applyScoreEvent } from "@/lib/scoreEvent";

interface CaptureTheFlagModeProps {
  onTemporaryCheckpoint?: (score: number, kills: number, deaths: number) => void;
  username: string;
  onBack: () => void;
  adminAbuseEvents?: { event_type: string; expires_at: string }[];
  touchscreenMode?: boolean;
  playerSkin?: string;
  partyCode?: string | null;
}

type Weapon = "pistol" | "shotgun" | "minigun" | "sniper" | "sword" | "knife" | "axe" | "rifle" | "smg" | "rpg" | "flamethrower" | "railgun" | "crossbow" | "laser_pistol" | "grenade_launcher" | "katana" | "dual_pistols" | "plasma_rifle" | "boomerang" | "whip" | "freeze_ray" | "harpoon_gun"|"admin_gun";

interface WeaponConfig { name: string; fireRate: number; damage: number; ammo: number; maxAmmo: number; spread: number; bulletSpeed: number; color: string; isMelee: boolean; unlockScore: number; }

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

export const CaptureTheFlagMode = ({ username, onBack, adminAbuseEvents = [], touchscreenMode = false, playerSkin = "#FFF3D6", partyCode = null , onTemporaryCheckpoint } : CaptureTheFlagModeProps) => {
  const temporaryCheckpointRef = useRef(onTemporaryCheckpoint);
  temporaryCheckpointRef.current = onTemporaryCheckpoint;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [score, setScore] = useState(0);
  const scoreRef = useRef(score);
  scoreRef.current = score;
  const [ammo, setAmmo] = useState(10);
  const [maxAmmo, setMaxAmmo] = useState(10);
  const [currentWeapon, setCurrentWeapon] = useState<Weapon>("pistol");
  const [health, setHealth] = useState(100);
  const [maxHealth] = useState(100);
  const [unlockedWeapons, setUnlockedWeapons] = useState<Weapon[]>([...TEMP_WEAPON_ORDER]);
  useAdminGunUnlock(unlockedWeapons as any, setUnlockedWeapons as any);
  const [spawnImmunity, setSpawnImmunity] = useState(true);
  const [gameOver, setGameOver] = useState(false);
  const [kills, setKills] = useState(0);
  useEffect(() => {
    temporaryCheckpointRef.current?.(score, kills, 0);
  }, [score, kills]);
  const [blueCaptures, setBlueCaptures] = useState(0);
  const [redCaptures, setRedCaptures] = useState(0);
  const [hasFlag, setHasFlag] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);

  const adminGunActiveRef = useRef(false);
  const adminStateRef = useRef({ active: false, godMode: false, speedMultiplier: 1, infiniteAmmo: false });
  const gameStateRef = useRef<any>({ enemies: [], pickups: [], W: 960, H: 640 });
  const playerRef = useRef<any>(null);
  useMaterialSpotTracker(playerRef, canvasRef);
  const wall = useWallLayer(playerRef, canvasRef, kills, touchscreenMode);
  const localPartyIdRef = useRef(`party_${crypto.randomUUID()}`);
  const { updateLocalState: updatePartyState, broadcastBullets: broadcastPartyBullets, drawRemotePlayers: drawPartyPlayers, isActive: partyActive } = usePartySync(partyCode, localPartyIdRef.current, username, "capturetheflagmode");
  const spawnImmunityRef = useRef(true);
  const gameLoopRef = useRef<number | null>(null);
  const touchMoveRef = useRef({ x: 0, y: 0 });
  const touchAimRef = useRef({ x: 480, y: 320 });
  const touchShootingRef = useRef(false);

  useEffect(() => { checkPermissions(); loadUserProgress(); }, []);

  useEffect(() => {
    const now = new Date();
    for (const event of adminAbuseEvents) {
      if (new Date(event.expires_at) > now) {
        if (event.event_type === "godmode") adminStateRef.current.godMode = true;
        else if (event.event_type === "all_weapons") setUnlockedWeapons([...WEAPON_ORDER]);
      }
    }
  }, [adminAbuseEvents]);

  const checkPermissions = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data: roleData } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").single();
    if (roleData) { setHasPermission(true); adminStateRef.current.active = true; return; }
    const { data: permData } = await supabase.from("chat_permissions").select("can_use_commands").eq("user_id", user.id).single();
    if (permData?.can_use_commands) { setHasPermission(true); adminStateRef.current.active = true; }
  };

  const loadUserProgress = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setUnlockedWeapons([...TEMP_WEAPON_ORDER]); return; }
      const { data: loadout } = await supabase.from("equipped_loadout").select("*").eq("user_id", user.id).maybeSingle();
      if (loadout) {
        const equipped = [loadout.slot_1, loadout.slot_2, loadout.slot_3, loadout.slot_4, loadout.slot_5].filter(Boolean) as Weapon[];
        setUnlockedWeapons(equipped.length > 0 ? equipped : [...TEMP_WEAPON_ORDER]);
      }
    } catch { setUnlockedWeapons([...TEMP_WEAPON_ORDER]); }
  };

  const saveProgress = async (newScore: number) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || newScore <= 0) return;
      const { data: currentProfile } = await supabase.from("profiles").select("total_score").eq("user_id", user.id).single();
      const currentTotal = currentProfile?.total_score || 0;
      await supabase.from("profiles").update({ total_score: currentTotal + applyScoreEvent(newScore, adminAbuseEvents) }).eq("user_id", user.id);
    } catch (error) { console.error("Error saving progress:", error); }
  };

  const revivePlayer = useCallback(() => {
    if (playerRef.current) {
      playerRef.current.hp = 100; setHealth(100); setGameOver(false);
      spawnImmunityRef.current = true; setSpawnImmunity(true);
      setTimeout(() => { spawnImmunityRef.current = false; setSpawnImmunity(false); }, 5000);
      toast.success("Player revived!");
    }
  }, []);

  const handleCommand = useCallback((cmd: string) => {
    if (!hasPermission && !adminStateRef.current.active) return;
    if (cmd.startsWith("/godmode")) { adminStateRef.current.godMode = !adminStateRef.current.godMode; if (adminStateRef.current.godMode && playerRef.current) { playerRef.current.hp = 100; playerRef.current.ammo = 999; setHealth(100); setAmmo(999); setMaxAmmo(999); } }
    else if (cmd.startsWith("/nuke")) { gameStateRef.current.enemies.length = 0; }
    else if (cmd.startsWith("/revive")) { revivePlayer(); }
    else if (cmd.startsWith("/give")) { setUnlockedWeapons([...WEAPON_ORDER]); toast.success("All weapons unlocked!"); }
    else if (cmd.startsWith("/heal")) { if (playerRef.current) { playerRef.current.hp = Math.min(100, playerRef.current.hp + 100); setHealth(playerRef.current.hp); } }
    else if (cmd.startsWith("/infiniteammo")) { adminStateRef.current.infiniteAmmo = !adminStateRef.current.infiniteAmmo; }
  }, [hasPermission, revivePlayer]);

  const handleTouchMove = useCallback((dx: number, dy: number) => { touchMoveRef.current = { x: dx, y: dy }; }, []);
  const handleTouchAim = useCallback((x: number, y: number) => { touchAimRef.current = { x, y }; }, []);
  const handleTouchShoot = useCallback((shooting: boolean) => { touchShootingRef.current = shooting; }, []);
  const handleTouchReload = useCallback(() => { if (playerRef.current) { const wc = WEAPONS[playerRef.current.weapon as Weapon]; playerRef.current.ammo = wc.maxAmmo; setAmmo(wc.maxAmmo); } }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width, H = canvas.height;
    gameStateRef.current.W = W; gameStateRef.current.H = H;

    spawnImmunityRef.current = true; setSpawnImmunity(true);
    setTimeout(() => { spawnImmunityRef.current = false; setSpawnImmunity(false); }, 5000);

    let keys: Record<string, boolean> = {};
    let mouse = { x: W / 2, y: H / 2, down: false };

    // Player is on blue team, spawns on left side
    const player = { x: 100, y: H / 2, r: 14, speed: 180, angle: 0, weapon: "pistol" as Weapon, lastShot: -1, lastMelee: -1, hp: 100, maxHp: 100, score: 0, ammo: 10, maxAmmo: 10, carryingFlag: false };
    playerRef.current = player;

    let bullets: any[] = [];
    let enemyBullets: any[] = [];
    let enemies: any[] = [];
    let pickups: any[] = [];
    let particles: any[] = [];
    let time = 0;
    let lastSpawn = 0;
    let blueCaps = 0;
    let redCaps = 0;
    let last = performance.now();

    // Flag positions
    const blueBase = { x: 60, y: H / 2 };
    const redBase = { x: W - 60, y: H / 2 };
    let redFlag = { x: redBase.x, y: redBase.y, taken: false };
    let blueFlag = { x: blueBase.x, y: blueBase.y, taken: false, takenBy: -1 };

    gameStateRef.current.enemies = enemies;
    gameStateRef.current.pickups = pickups;

    const rand = (min: number, max: number) => Math.random() * (max - min) + min;

    // Red team enemies that guard and try to capture blue flag
    const spawnRedEnemy = () => {
      const id = `e_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
      enemies.push({
        id, x: W - rand(50, 150), y: rand(80, H - 80), r: 16,
        speed: rand(60, 100), hp: 80, maxHp: 80,
        color: "#FF4444", stun: 0, lastShot: -1,
        role: Math.random() < 0.3 ? "attacker" : "defender" // attackers go for blue flag
      });
    };

    const spawnPickup = () => { pickups.push({ x: rand(200, W - 200), y: rand(80, H - 80), r: 10, amt: 3, ttl: 20 }); };

    const spawnParticles = (x: number, y: number, color: string, count = 10) => {
      for (let i = 0; i < count; i++) particles.push({ x, y, vx: rand(-120, 120), vy: rand(-120, 120), life: rand(0.3, 0.9), color });
    };

    const tryShoot = (t: number) => {
      // Admin Gun: cycling profiles + godmode + infinite ammo
      const isAdminGun = player.weapon === "admin_gun";
      if (isAdminGun) {
        adminGunActiveRef.current = true;
        adminStateRef.current.godMode = true;
        adminStateRef.current.infiniteAmmo = true;
      } else if (adminGunActiveRef.current) {
        adminGunActiveRef.current = false;
        adminStateRef.current.godMode = false;
        adminStateRef.current.infiniteAmmo = false;
      }
      const weapon = WEAPONS[player.weapon];
      if (weapon.isMelee) {
        if (mouse.down && t - player.lastMelee >= weapon.fireRate) {
          player.lastMelee = t;
          const meleeRange = 50;
          spawnParticles(player.x + Math.cos(player.angle) * meleeRange, player.y + Math.sin(player.angle) * meleeRange, weapon.color, 10);
          for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            const dx = e.x - player.x, dy = e.y - player.y;
            const dist = Math.hypot(dx, dy);
            const angleDiff = Math.abs(Math.atan2(dy, dx) - player.angle);
            if (dist <= meleeRange && angleDiff < 0.5) {
              e.hp -= matchPotionDamage(weapon.damage); e.stun = 0.6;
              spawnParticles(e.x, e.y, weapon.color, 12);
              if (e.hp <= 0) {
                spawnParticles(e.x, e.y, "#FF4444", 20);
                setScore(prev => { const ns = prev + 10; player.score = ns; return ns; });
                setKills(prev => prev + 1);
                // Drop flag if carrying
                if (e.carryingFlag) { blueFlag.taken = false; blueFlag.x = e.x; blueFlag.y = e.y; toast.info("Blue flag dropped!"); }
                enemies.splice(i, 1);
              }
            }
          }
        }
        return;
      }
      const fireRate = adminStateRef.current.godMode ? 0 : weapon.fireRate;
      const hasInfinite = adminStateRef.current.godMode || adminStateRef.current.infiniteAmmo;
      if (mouse.down && t - player.lastShot >= fireRate && (hasInfinite || player.ammo > 0)) {
        player.lastShot = t;
        if (!hasInfinite) { player.ammo--; setAmmo(player.ammo); }
        const adminProfile = isAdminGun ? getAdminGunProfile(t) : null;
        const bulletsToFire = isAdminGun ? (adminProfile?.count || 1) : (player.weapon === "shotgun" ? 5 : 1);
        for (let i = 0; i < bulletsToFire; i++) {
          const spread = weapon.spread * (Math.PI / 180);
          const finalAngle = player.angle + rand(-spread, spread);
          bullets.push({
            x: player.x + Math.cos(player.angle) * player.r * 1.6,
            y: player.y + Math.sin(player.angle) * player.r * 1.6,
            vx: Math.cos(finalAngle) * weapon.bulletSpeed, vy: Math.sin(finalAngle) * weapon.bulletSpeed,
            r: player.weapon === "sniper" ? 6 : 8, life: 2.5, dmg: matchPotionDamage(weapon.damage), color: weapon.color,
          });
        }
        spawnParticles(player.x + Math.cos(player.angle) * player.r * 1.6, player.y + Math.sin(player.angle) * player.r * 1.6, weapon.color, 6);
        if (partyActive) { broadcastPartyBullets(bullets.slice(-bulletsToFire || -1).map(b => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: b.r, dmg: b.dmg, color: b.color, life: b.life }))); }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = true;
      if (e.key.toLowerCase() === "r" && player.ammo < player.maxAmmo && !WEAPONS[player.weapon].isMelee) { player.ammo = player.maxAmmo; setAmmo(player.ammo); }
      const keyNum = parseInt(e.key);
      if (keyNum >= 1 && keyNum <= unlockedWeapons.length) {
        const w = unlockedWeapons[keyNum - 1];
        if (w) { player.weapon = w; const wc = WEAPONS[w]; player.ammo = wc.ammo; player.maxAmmo = wc.maxAmmo; setCurrentWeapon(w); setAmmo(player.ammo); setMaxAmmo(player.maxAmmo); }
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => { keys[e.key.toLowerCase()] = false; };
    const handleMouseMove = (e: MouseEvent) => { const rect = canvas.getBoundingClientRect(); mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width); mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height); };
    const handleMouseDown = (e: MouseEvent) => { if (e.button === 0) mouse.down = true; };
    const handleMouseUp = (e: MouseEvent) => { if (e.button === 0) mouse.down = false; };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mousedown", handleMouseDown);
    canvas.addEventListener("mouseup", handleMouseUp);
    const cleanupShootingRelease = bindShootingRelease(() => handleMouseUp({ button: 0 } as MouseEvent));
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    for (let i = 0; i < 6; i++) spawnRedEnemy();
    for (let i = 0; i < 3; i++) spawnPickup();

    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now; time += dt;

      if (player.hp <= 0 && !adminStateRef.current.godMode) {
        if (!gameOver) { setGameOver(true); saveProgress(scoreRef.current); if (player.carryingFlag) { redFlag.taken = false; redFlag.x = player.x; redFlag.y = player.y; player.carryingFlag = false; setHasFlag(false); } }
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.85)";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#4488FF"; ctx.font = "bold 48px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("CAPTURED!", W / 2, H / 2 - 30);
        ctx.fillStyle = "#fff"; ctx.font = "24px sans-serif";
        ctx.fillText(`Blue: ${blueCaps} • Red: ${redCaps} • Score: ${score}`, W / 2, H / 2 + 20);
        ctx.font = "14px sans-serif"; ctx.fillStyle = "#aaa";
        ctx.fillText("Use /revive or press Back to Menu", W / 2, H / 2 + 60);
        ctx.restore();
        // Draw party members
      if (partyActive) {
        drawPartyPlayers(ctx, player.r, WEAPONS as any);
      }

      gameLoopRef.current = requestAnimationFrame(loop); return;
      }

      // Input
      let dx = 0, dy = 0;
      if (touchscreenMode) { dx = touchMoveRef.current.x; dy = touchMoveRef.current.y; mouse.x = touchAimRef.current.x; mouse.y = touchAimRef.current.y; mouse.down = touchShootingRef.current && !wall.buildModeRef.current; }
      else { if (keys["w"] || keys["arrowup"]) dy -= 1; if (keys["s"] || keys["arrowdown"]) dy += 1; if (keys["a"] || keys["arrowleft"]) dx -= 1; if (keys["d"] || keys["arrowright"]) dx += 1; }
      player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x); wall.tick(player, enemies, enemyBullets, setHealth);

      // Sync state to party members
      if (partyActive) {
        updatePartyState({ x: player.x, y: player.y, angle: player.angle, hp: player.hp, weapon: player.weapon, skin: playerSkin || "#FFF3D6", score: player.score || 0 });
      }
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy); dx /= len; dy /= len;
        const spd = player.speed * adminStateRef.current.speedMultiplier * (player.carryingFlag ? 0.8 : 1);
        player.x = Math.max(20, Math.min(W - 20, player.x + dx * spd * dt));
        player.y = Math.max(20, Math.min(H - 20, player.y + dy * spd * dt));
      }

      tryShoot(time);

      // Flag pickup - player picks up red flag
      if (!redFlag.taken && Math.hypot(player.x - redFlag.x, player.y - redFlag.y) < 30) {
        redFlag.taken = true; player.carryingFlag = true; setHasFlag(true);
        toast.success("🏳️ You grabbed the Red flag! Return to base!");
      }
      // Flag capture - return to blue base with red flag
      if (player.carryingFlag && Math.hypot(player.x - blueBase.x, player.y - blueBase.y) < 40) {
        blueCaps++; setBlueCaptures(blueCaps);
        player.carryingFlag = false; setHasFlag(false);
        redFlag = { x: redBase.x, y: redBase.y, taken: false };
        setScore(prev => { const ns = prev + 100; player.score = ns; return ns; });
        toast.success(`🏆 FLAG CAPTURED! Blue: ${blueCaps}`);
        spawnParticles(blueBase.x, blueBase.y, "#4488FF", 30);
      }

      // Bullets vs enemies
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0 || b.x < -50 || b.x > W + 50 || b.y < -50 || b.y > H + 50) { bullets.splice(i, 1); continue; }
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 <= (b.r + e.r) ** 2) {
            e.hp -= b.dmg; e.stun = 0.6;
            spawnParticles(b.x, b.y, "#FFF3D6", 8);
            if (e.hp <= 0) {
              spawnParticles(e.x, e.y, "#FF4444", 16);
              setScore(prev => { const ns = prev + 10; player.score = ns; return ns; });
              setKills(prev => prev + 1);
              if (e.carryingFlag) { blueFlag.taken = false; blueFlag.x = e.x; blueFlag.y = e.y; toast.info("Blue flag dropped!"); }
              enemies.splice(j, 1);
            }
            bullets.splice(i, 1); break;
          }
        }
      }

      // Enemy bullets
      const isImmune = spawnImmunityRef.current;
      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i];
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0 || b.x < -50 || b.x > W + 50 || b.y < -50 || b.y > H + 50) { enemyBullets.splice(i, 1); continue; }
        if ((b.x - player.x) ** 2 + (b.y - player.y) ** 2 <= (b.r + player.r) ** 2) {
          if (!adminStateRef.current.godMode && !isImmune && !matchPotionActive("invisibility")) { player.hp -= b.dmg; setHealth(Math.max(0, player.hp)); spawnParticles(b.x, b.y, "#FF6B6B", 8); }
          enemyBullets.splice(i, 1);
        }
      }

      // Enemies AI
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.stun > 0) { e.stun -= dt; continue; }
        
        if (matchPotionActive("invisibility")) { wanderEnemyInBounds(e, dt, W, H); continue; }
        let targetX, targetY;
        if (e.role === "attacker" && !blueFlag.taken) {
          // Go for blue flag
          targetX = blueFlag.x; targetY = blueFlag.y;
          // Pick up blue flag
          if (Math.hypot(e.x - blueFlag.x, e.y - blueFlag.y) < 20 && !blueFlag.taken) {
            blueFlag.taken = true; blueFlag.takenBy = i; e.carryingFlag = true;
            toast.error("🚨 Red team grabbed your flag!");
          }
          // If carrying, return to red base
          if (e.carryingFlag) { targetX = redBase.x; targetY = redBase.y; }
          if (e.carryingFlag && Math.hypot(e.x - redBase.x, e.y - redBase.y) < 40) {
            redCaps++; setRedCaptures(redCaps);
            e.carryingFlag = false; blueFlag = { x: blueBase.x, y: blueBase.y, taken: false, takenBy: -1 };
            toast.error(`💀 Red captured your flag! Red: ${redCaps}`);
          }
        } else {
          // Defend / chase player
          targetX = player.x; targetY = player.y;
        }

        const vx = targetX - e.x, vy = targetY - e.y;
        const d = Math.hypot(vx, vy);
        if (d > 0) { e.x += (vx / d) * e.speed * dt; e.y += (vy / d) * e.speed * dt; }
        
        // Shoot at player if close
        const dToPlayer = Math.hypot(player.x - e.x, player.y - e.y);
        if (dToPlayer < player.r + e.r && !adminStateRef.current.godMode && !isImmune && !matchPotionActive("invisibility")) { player.hp -= 5 * dt; setHealth(Math.max(0, player.hp)); }
        if (dToPlayer < 350 && time - e.lastShot >= 3.0) {
          e.lastShot = time;
          const ang = Math.atan2(player.y - e.y, player.x - e.x);
          enemyBullets.push({ x: e.x, y: e.y, vx: Math.cos(ang) * 200, vy: Math.sin(ang) * 200, r: 6, life: 3, dmg: 10, color: "#FF8844" });
        }
      }

      // Respawn enemies
      if (time - lastSpawn > 5 && enemies.length < 8) { lastSpawn = time; spawnRedEnemy(); }

      // Pickups
      for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i]; p.ttl -= dt;
        if (p.ttl <= 0) { pickups.splice(i, 1); continue; }
        if ((player.x - p.x) ** 2 + (player.y - p.y) ** 2 <= (player.r + p.r) ** 2) {
          if (!WEAPONS[player.weapon].isMelee) { player.ammo = Math.min(player.maxAmmo, player.ammo + p.amt); setAmmo(player.ammo); }
          spawnParticles(p.x, p.y, "#A6FFB3", 10); pickups.splice(i, 1);
        }
      }
      if (Math.random() < 0.002) spawnPickup();

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.98; p.vy *= 0.98; p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      // DRAW
      ctx.clearRect(0, 0, W, H);

      // Two-tone background: blue left, red right
      ctx.fillStyle = "#080818"; ctx.fillRect(0, 0, W / 2, H);
      ctx.fillStyle = "#180808"; ctx.fillRect(W / 2, 0, W / 2, H);
      // Center line
      ctx.save(); ctx.strokeStyle = "rgba(255,255,255,0.15)"; ctx.lineWidth = 2; ctx.setLineDash([10, 10]);
      ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      // Grid
      ctx.save(); ctx.globalAlpha = 0.04; ctx.strokeStyle = "#fff";
      for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.restore();

      // Blue base
      ctx.save();
      ctx.fillStyle = "rgba(68, 136, 255, 0.15)"; ctx.beginPath(); ctx.arc(blueBase.x, blueBase.y, 40, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#4488FF"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#4488FF"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center"; ctx.fillText("BLUE BASE", blueBase.x, blueBase.y - 50);
      ctx.restore();

      // Red base
      ctx.save();
      ctx.fillStyle = "rgba(255, 68, 68, 0.15)"; ctx.beginPath(); ctx.arc(redBase.x, redBase.y, 40, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#FF4444"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#FF4444"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center"; ctx.fillText("RED BASE", redBase.x, redBase.y - 50);
      ctx.restore();

      // Flags
      if (!redFlag.taken) {
        ctx.save(); ctx.translate(redFlag.x, redFlag.y);
        ctx.fillStyle = "#FF4444"; ctx.fillRect(-3, -20, 6, 20); ctx.fillRect(3, -20, 15, 10);
        ctx.restore();
      }
      if (!blueFlag.taken) {
        ctx.save(); ctx.translate(blueFlag.x, blueFlag.y);
        ctx.fillStyle = "#4488FF"; ctx.fillRect(-3, -20, 6, 20); ctx.fillRect(3, -20, 15, 10);
        ctx.restore();
      }

      // Score banner
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(W / 2 - 100, 8, 200, 34);
      ctx.fillStyle = "#4488FF"; ctx.font = "bold 16px sans-serif"; ctx.textAlign = "right"; ctx.fillText(`${blueCaps}`, W / 2 - 10, 30);
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.fillText("vs", W / 2, 30);
      ctx.fillStyle = "#FF4444"; ctx.textAlign = "left"; ctx.fillText(`${redCaps}`, W / 2 + 10, 30);
      ctx.restore();

      // Pickups
      for (const p of pickups) { ctx.save(); ctx.translate(p.x, p.y); ctx.fillStyle = "#A6FFB3"; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#073"; ctx.font = "10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("+" + p.amt, 0, 0); ctx.restore(); }

      // Bullets
      for (const b of bullets) { ctx.save(); ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      for (const b of enemyBullets) { ctx.save(); ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }

      // Enemies
      for (const e of enemies) {
        ctx.save(); ctx.translate(e.x, e.y);
        ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill();
        if (e.carryingFlag) { ctx.fillStyle = "#4488FF"; ctx.fillRect(-3, -e.r - 18, 6, 14); ctx.fillRect(3, -e.r - 18, 10, 7); }
        const hpW = 28;
        ctx.fillStyle = "#333"; ctx.fillRect(-hpW / 2, -e.r - 12, hpW, 6);
        ctx.fillStyle = "#FF4444"; ctx.fillRect(-hpW / 2, -e.r - 12, hpW * Math.max(0, e.hp / e.maxHp), 6);
        ctx.restore();
      }

      // Player
      ctx.save(); ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(player.x, player.y + player.r * 0.8, player.r * 1.1, player.r * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(player.angle);
      if (isImmune) { ctx.strokeStyle = "#4488FF"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, player.r + 5, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = playerSkin; ctx.beginPath(); ctx.arc(0, 0, player.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2b2b2b"; ctx.beginPath(); ctx.arc(player.r * 0.45, -4, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = WEAPONS[player.weapon].color;
      if (WEAPONS[player.weapon].isMelee) ctx.fillRect(player.r - 2, -3, 25, 6);
      else ctx.fillRect(player.r - 2, -6, 18, 12);
      ctx.restore();
      // Draw flag on player if carrying
      if (player.carryingFlag) {
        ctx.save(); ctx.translate(player.x + 5, player.y - 20);
        ctx.fillStyle = "#FF4444"; ctx.fillRect(-2, -10, 4, 12); ctx.fillRect(2, -10, 10, 6);
        ctx.restore();
      }

      // Particles
      for (const p of particles) { ctx.save(); ctx.globalAlpha = Math.max(0, p.life / 0.9); ctx.fillStyle = p.color; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); ctx.restore(); }

      // Crosshair
      ctx.save(); ctx.strokeStyle = "#4488FF"; ctx.globalAlpha = 0.9; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(mouse.x - 10, mouse.y); ctx.lineTo(mouse.x + 10, mouse.y); ctx.moveTo(mouse.x, mouse.y - 10); ctx.lineTo(mouse.x, mouse.y + 10); ctx.stroke();
      ctx.restore();

      // Draw party members during active gameplay
      if (partyActive) { drawPartyPlayers(ctx, player.r, WEAPONS as any); }

      gameLoopRef.current = requestAnimationFrame(loop);
    };

    gameLoopRef.current = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mousedown", handleMouseDown);
      cleanupShootingRelease(); canvas.removeEventListener("mouseup", handleMouseUp);
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, [unlockedWeapons, playerSkin, touchscreenMode]);

  return (
    <div className="relative">
      <div className="fixed left-4 top-4 bg-card/80 backdrop-blur-sm border border-border rounded-lg p-4 space-y-2">
        <div className="font-bold text-lg text-blue-400">🏳️ Capture the Flag</div>
        <div className="text-sm text-muted-foreground space-y-1">
          <div><span className="text-blue-400 font-mono">WASD</span> move</div>
          <div><span className="text-blue-400 font-mono">Mouse</span> aim</div>
          <div><span className="text-blue-400 font-mono">LMB</span> shoot</div>
          {!WEAPONS[currentWeapon].isMelee && <div><span className="text-blue-400 font-mono">R</span> reload</div>}
          <div><span className="text-blue-400 font-mono">1-{unlockedWeapons.length}</span> weapons</div>
        </div>
      </div>

      <div className="fixed right-4 top-4 bg-card/80 backdrop-blur-sm border border-blue-500/30 rounded-lg p-4 space-y-3 min-w-[180px]">
        <div className="text-center font-bold">
          <span className="text-blue-400">{blueCaptures}</span>
          <span className="text-muted-foreground mx-2">vs</span>
          <span className="text-red-400">{redCaptures}</span>
        </div>
        {hasFlag && <div className="text-center text-yellow-400 font-bold animate-pulse">🏳️ CARRYING FLAG!</div>}
        <div className="flex justify-between items-center">
          <span className="text-sm text-muted-foreground">Health</span>
          <span className="font-bold text-lg">{Math.round(health)}</span>
        </div>
        <div className="w-full bg-secondary rounded-full h-3 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-blue-400 h-full transition-all duration-300" style={{ width: `${(health / maxHealth) * 100}%` }} />
        </div>
        {spawnImmunity && <div className="flex items-center gap-2 text-blue-400 text-sm"><Shield className="w-4 h-4" /><span>Spawn Protection</span></div>}
        <div className="flex justify-between items-center">
          <span className="text-sm text-muted-foreground">Weapon</span>
          <span className="font-bold" style={{ color: WEAPONS[currentWeapon].color }}>{WEAPONS[currentWeapon].name}</span>
        </div>
        {!WEAPONS[currentWeapon].isMelee && (
          <>
            <div className="flex justify-between items-center"><span className="text-sm text-muted-foreground">Ammo</span><span className="font-bold text-lg">{ammo}/{maxAmmo}</span></div>
            <div className="w-full bg-secondary rounded-full h-2"><div className="bg-blue-400 h-full rounded-full transition-all duration-300" style={{ width: `${(ammo / maxAmmo) * 100}%` }} /></div>
          </>
        )}
        <div className="pt-2 border-t border-blue-500/20">
          <div className="flex justify-between"><span className="text-sm text-muted-foreground">Score</span><span className="font-bold text-lg text-blue-400">{score}</span></div>
          <div className="flex justify-between text-xs text-muted-foreground"><span>Kills: {kills}</span></div>
        </div>
      </div>

      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-card/90 backdrop-blur-sm border border-blue-500/30 rounded-lg p-2 flex gap-2">
        {unlockedWeapons.map((weapon, index) => (
          <div key={weapon} className={`w-16 h-16 rounded-lg flex flex-col items-center justify-center cursor-pointer transition-all ${currentWeapon === weapon ? "bg-blue-600 text-white ring-2 ring-blue-400" : "bg-secondary hover:bg-secondary/80"}`}
            onClick={() => { if (playerRef.current) { playerRef.current.weapon = weapon; const wc = WEAPONS[weapon]; playerRef.current.ammo = wc.ammo; playerRef.current.maxAmmo = wc.maxAmmo; setCurrentWeapon(weapon); setAmmo(wc.ammo); setMaxAmmo(wc.maxAmmo); } }}>
            <span className="text-xs opacity-70">{index + 1}</span>
            <span className="text-xs font-medium text-center">{WEAPONS[weapon].name}</span>
          </div>
        ))}
      </div>

      <canvas ref={canvasRef} width={960} height={640} className="border-2 border-blue-500/30 rounded-lg shadow-2xl" />

      {wall.layer}

      <div className="mt-4 flex gap-2">
        <Button variant="outline" onClick={() => { if (score > 0) saveProgress(scoreRef.current); onBack(); }}><ArrowLeft className="w-4 h-4 mr-2" />Back to Menu</Button>
        <Button variant="outline" onClick={() => setChatOpen(!chatOpen)}><MessageSquare className="w-4 h-4 mr-2" />Console</Button>
      </div>

      <AdminChat open={chatOpen} onOpenChange={setChatOpen} onCommand={handleCommand} onShowOnlinePlayers={() => {}} />
      {touchscreenMode && <TouchControls onMove={handleTouchMove} onAim={handleTouchAim} onShoot={handleTouchShoot} onReload={handleTouchReload} canvasWidth={960} canvasHeight={640} />}
    </div>
  );
};
