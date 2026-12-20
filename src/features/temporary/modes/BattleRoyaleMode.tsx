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

interface BattleRoyaleModeProps {
  onTemporaryCheckpoint?: (score: number, kills: number, deaths: number) => void; username: string; onBack: () => void; adminAbuseEvents?: { event_type: string; expires_at: string }[]; touchscreenMode?: boolean; playerSkin?: string; partyCode?: string | null; }
type Weapon = "pistol"|"shotgun"|"minigun"|"sniper"|"sword"|"knife"|"axe"|"rifle"|"smg"|"rpg"|"flamethrower"|"railgun"|"crossbow"|"laser_pistol"|"grenade_launcher"|"katana"|"dual_pistols"|"plasma_rifle"|"boomerang"|"whip"|"freeze_ray"|"harpoon_gun"|"admin_gun";
interface WeaponConfig { name: string; fireRate: number; damage: number; ammo: number; maxAmmo: number; spread: number; bulletSpeed: number; color: string; isMelee: boolean; unlockScore: number; }
const WEAPONS: Record<Weapon, WeaponConfig> = withRegistryFallback({pistol:{name:"Pistol",fireRate:0.18,damage:40,ammo:10,maxAmmo:10,spread:10,bulletSpeed:420,color:"#FFB84D",isMelee:false,unlockScore:0},shotgun:{name:"Shotgun",fireRate:0.5,damage:25,ammo:6,maxAmmo:6,spread:40,bulletSpeed:380,color:"#FF6B6B",isMelee:false,unlockScore:100},sword:{name:"Sword",fireRate:0.4,damage:80,ammo:999,maxAmmo:999,spread:0,bulletSpeed:0,color:"#C0C0C0",isMelee:true,unlockScore:200},rifle:{name:"Rifle",fireRate:0.12,damage:35,ammo:30,maxAmmo:30,spread:5,bulletSpeed:600,color:"#8B7355",isMelee:false,unlockScore:250},sniper:{name:"Sniper",fireRate:1.0,damage:120,ammo:5,maxAmmo:5,spread:0,bulletSpeed:800,color:"#A6FFB3",isMelee:false,unlockScore:300},smg:{name:"SMG",fireRate:0.08,damage:25,ammo:40,maxAmmo:40,spread:15,bulletSpeed:480,color:"#FFD700",isMelee:false,unlockScore:350},knife:{name:"Knife",fireRate:0.2,damage:50,ammo:999,maxAmmo:999,spread:0,bulletSpeed:0,color:"#888888",isMelee:true,unlockScore:400},rpg:{name:"RPG",fireRate:2.5,damage:200,ammo:3,maxAmmo:3,spread:0,bulletSpeed:300,color:"#FF00FF",isMelee:false,unlockScore:450},axe:{name:"Axe",fireRate:0.6,damage:100,ammo:999,maxAmmo:999,spread:0,bulletSpeed:0,color:"#8B4513",isMelee:true,unlockScore:500},flamethrower:{name:"Flamethrower",fireRate:0.03,damage:15,ammo:200,maxAmmo:200,spread:25,bulletSpeed:200,color:"#FF4500",isMelee:false,unlockScore:550},minigun:{name:"Minigun",fireRate:0.05,damage:20,ammo:100,maxAmmo:100,spread:20,bulletSpeed:500,color:"#6BAFFF",isMelee:false,unlockScore:600},railgun:{name:"Railgun",fireRate:1.8,damage:250,ammo:4,maxAmmo:4,spread:0,bulletSpeed:1200,color:"#00FFFF",isMelee:false,unlockScore:700},crossbow:{name:"Crossbow",fireRate:0.8,damage:90,ammo:8,maxAmmo:8,spread:2,bulletSpeed:700,color:"#A0522D",isMelee:false,unlockScore:750},laser_pistol:{name:"Laser Pistol",fireRate:0.15,damage:45,ammo:15,maxAmmo:15,spread:3,bulletSpeed:900,color:"#FF1493",isMelee:false,unlockScore:800},grenade_launcher:{name:"Grenade Launcher",fireRate:1.5,damage:180,ammo:4,maxAmmo:4,spread:8,bulletSpeed:250,color:"#228B22",isMelee:false,unlockScore:850},katana:{name:"Katana",fireRate:0.3,damage:110,ammo:999,maxAmmo:999,spread:0,bulletSpeed:0,color:"#DC143C",isMelee:true,unlockScore:900},dual_pistols:{name:"Dual Pistols",fireRate:0.1,damage:30,ammo:20,maxAmmo:20,spread:18,bulletSpeed:420,color:"#DAA520",isMelee:false,unlockScore:950},plasma_rifle:{name:"Plasma Rifle",fireRate:0.2,damage:55,ammo:25,maxAmmo:25,spread:6,bulletSpeed:650,color:"#7B68EE",isMelee:false,unlockScore:1000},boomerang:{name:"Boomerang",fireRate:0.7,damage:70,ammo:999,maxAmmo:999,spread:0,bulletSpeed:350,color:"#FF8C00",isMelee:false,unlockScore:1050},whip:{name:"Whip",fireRate:0.35,damage:65,ammo:999,maxAmmo:999,spread:0,bulletSpeed:0,color:"#8B0000",isMelee:true,unlockScore:1100},freeze_ray:{name:"Freeze Ray",fireRate:0.12,damage:20,ammo:30,maxAmmo:30,spread:12,bulletSpeed:400,color:"#ADD8E6",isMelee:false,unlockScore:1150},harpoon_gun:{name:"Harpoon Gun",fireRate:1.2,damage:160,ammo:3,maxAmmo:3,spread:0,bulletSpeed:550,color:"#4682B4",isMelee:false,unlockScore:1200},admin_gun:{name:"Admin Gun",fireRate:0.04,damage:80,ammo:999,maxAmmo:999,spread:5,bulletSpeed:600,color:"#FF4444",isMelee:false,unlockScore:-1}});
const WEAPON_ORDER: Weapon[] = ["pistol","shotgun","sword","rifle","sniper","smg","knife","rpg","axe","flamethrower","minigun","railgun","crossbow","laser_pistol","grenade_launcher","katana","dual_pistols","plasma_rifle","boomerang","whip","freeze_ray","harpoon_gun"];
const TEMP_WEAPON_ORDER = [...WEAPON_ORDER, "admin_gun" as Weapon, ...getCustomWeaponIds() as Weapon[]];

// BATTLE ROYALE MODE: Shrinking safe zone, 20 AI opponents, be the last one alive. No respawns.
export const BattleRoyaleMode = ({ username, onBack, adminAbuseEvents = [], touchscreenMode = false, playerSkin = "#FFF3D6", partyCode = null , onTemporaryCheckpoint } : BattleRoyaleModeProps) => {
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
  const [alive, setAlive] = useState(21); // player + 20 AI
  const [placement, setPlacement] = useState(0);
  const [hasPermission, setHasPermission] = useState(false);
  const [victory, setVictory] = useState(false);

  const adminGunActiveRef = useRef(false);
  const adminStateRef = useRef({ active: false, godMode: false, speedMultiplier: 1, infiniteAmmo: false });
  const gameStateRef = useRef<any>({ enemies: [], pickups: [] });
  const playerRef = useRef<any>(null);
  useMaterialSpotTracker(playerRef, canvasRef);
  const wall = useWallLayer(playerRef, canvasRef, kills, touchscreenMode);
  const localPartyIdRef = useRef(`party_${crypto.randomUUID()}`);
  const { updateLocalState: updatePartyState, broadcastBullets: broadcastPartyBullets, drawRemotePlayers: drawPartyPlayers, isActive: partyActive } = usePartySync(partyCode, localPartyIdRef.current, username, "battleroyale");
  const spawnImmunityRef = useRef(true);
  const gameLoopRef = useRef<number | null>(null);
  const touchMoveRef = useRef({ x: 0, y: 0 });
  const touchAimRef = useRef({ x: 480, y: 320 });
  const touchShootingRef = useRef(false);

  useEffect(() => { checkPermissions(); loadUserProgress(); }, []);
  useEffect(() => { const now = new Date(); for (const event of adminAbuseEvents) { if (new Date(event.expires_at) > now) { if (event.event_type === "godmode") adminStateRef.current.godMode = true; else if (event.event_type === "all_weapons") setUnlockedWeapons([...WEAPON_ORDER]); } } }, [adminAbuseEvents]);

  const checkPermissions = async () => { const { data: { user } } = await supabase.auth.getUser(); if (!user) return; const { data: roleData } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").single(); if (roleData) { setHasPermission(true); adminStateRef.current.active = true; return; } const { data: permData } = await supabase.from("chat_permissions").select("can_use_commands").eq("user_id", user.id).single(); if (permData?.can_use_commands) { setHasPermission(true); adminStateRef.current.active = true; } };
  const loadUserProgress = async () => { try { const { data: { user } } = await supabase.auth.getUser(); if (!user) { setUnlockedWeapons([...TEMP_WEAPON_ORDER]); return; } const { data: loadout } = await supabase.from("equipped_loadout").select("*").eq("user_id", user.id).maybeSingle(); if (loadout) { const equipped = [loadout.slot_1, loadout.slot_2, loadout.slot_3, loadout.slot_4, loadout.slot_5].filter(Boolean) as Weapon[]; setUnlockedWeapons(equipped.length > 0 ? equipped : [...TEMP_WEAPON_ORDER]); } } catch { setUnlockedWeapons([...TEMP_WEAPON_ORDER]); } };
  const saveProgress = async (newScore: number) => { try { const { data: { user } } = await supabase.auth.getUser(); if (!user || newScore <= 0) return; const { data: p } = await supabase.from("profiles").select("total_score").eq("user_id", user.id).single(); await supabase.from("profiles").update({ total_score: (p?.total_score || 0) + applyScoreEvent(newScore, adminAbuseEvents) }).eq("user_id", user.id); } catch {} };
  const revivePlayer = useCallback(() => { if (playerRef.current) { playerRef.current.hp = 100; setHealth(100); setGameOver(false); spawnImmunityRef.current = true; setSpawnImmunity(true); setTimeout(() => { spawnImmunityRef.current = false; setSpawnImmunity(false); }, 5000); toast.success("Revived!"); } }, []);
  const handleCommand = useCallback((cmd: string) => { if (!hasPermission && !adminStateRef.current.active) return; if (cmd.startsWith("/godmode")) { adminStateRef.current.godMode = !adminStateRef.current.godMode; } else if (cmd.startsWith("/nuke")) { gameStateRef.current.enemies.length = 0; } else if (cmd.startsWith("/revive")) { revivePlayer(); } else if (cmd.startsWith("/give")) { setUnlockedWeapons([...WEAPON_ORDER]); toast.success("All weapons unlocked!"); } else if (cmd.startsWith("/infiniteammo")) { adminStateRef.current.infiniteAmmo = !adminStateRef.current.infiniteAmmo; } }, [hasPermission, revivePlayer]);
  const handleTouchMove = useCallback((dx: number, dy: number) => { touchMoveRef.current = { x: dx, y: dy }; }, []);
  const handleTouchAim = useCallback((x: number, y: number) => { touchAimRef.current = { x, y }; }, []);
  const handleTouchShoot = useCallback((shooting: boolean) => { touchShootingRef.current = shooting; }, []);
  const handleTouchReload = useCallback(() => { if (playerRef.current) { const wc = WEAPONS[playerRef.current.weapon as Weapon]; playerRef.current.ammo = wc.maxAmmo; setAmmo(wc.maxAmmo); } }, []);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    spawnImmunityRef.current = true; setSpawnImmunity(true);
    setTimeout(() => { spawnImmunityRef.current = false; setSpawnImmunity(false); }, 5000);

    let keys: Record<string, boolean> = {};
    let mouse = { x: W / 2, y: H / 2, down: false };
    const player = { x: W / 2, y: H / 2, r: 14, speed: 200, angle: 0, weapon: "pistol" as Weapon, lastShot: -1, lastMelee: -1, hp: 100, maxHp: 100, score: 0, ammo: 10, maxAmmo: 10 };
    playerRef.current = player;

    // Zone shrinking
    let zone = { x: W / 2, y: H / 2, radius: 500 };
    let targetZone = { x: W / 2, y: H / 2, radius: 500 };
    let zoneShrinkTimer = 15; // seconds until next shrink
    let zonePhase = 0;
    const ZONE_PHASES = [
      { radius: 400, time: 15 },
      { radius: 300, time: 12 },
      { radius: 200, time: 10 },
      { radius: 130, time: 8 },
      { radius: 70, time: 6 },
      { radius: 30, time: 5 },
    ];

    let bullets: any[] = [], enemyBullets: any[] = [], enemies: any[] = [], pickups: any[] = [], particles: any[] = [];
    let time = 0, aliveCount = 21;
    let last = performance.now();
    gameStateRef.current.enemies = enemies; gameStateRef.current.pickups = pickups;
    const rand = (min: number, max: number) => Math.random() * (max - min) + min;
    const AI_NAMES = ["Bot_Alpha","Bot_Bravo","Bot_Charlie","Bot_Delta","Bot_Echo","Bot_Foxtrot","Bot_Golf","Bot_Hotel","Bot_India","Bot_Juliet","Bot_Kilo","Bot_Lima","Bot_Mike","Bot_Nov","Bot_Oscar","Bot_Papa","Bot_Quebec","Bot_Romeo","Bot_Sierra","Bot_Tango"];

    // Spawn 20 AI opponents spread around the map
    for (let i = 0; i < 20; i++) {
      const angle = (Math.PI * 2 / 20) * i + rand(-0.2, 0.2);
      const dist = rand(150, 400);
      enemies.push({
        id: `ai_${i}`, name: AI_NAMES[i],
        x: W / 2 + Math.cos(angle) * dist, y: H / 2 + Math.sin(angle) * dist,
        r: 14, speed: rand(80, 140), hp: 100, maxHp: 100,
        color: `hsl(${rand(0, 360)}, 60%, 50%)`, stun: 0, lastShot: -1,
        weapon: WEAPON_ORDER[Math.floor(rand(0, 6))] as Weapon,
        targetId: null as string | null, wanderAngle: rand(0, Math.PI * 2),
        alive: true,
      });
    }

    // Scatter pickups
    for (let i = 0; i < 8; i++) pickups.push({ x: rand(60, W - 60), y: rand(60, H - 60), r: 10, amt: 5, ttl: 999 });

    const spawnParticles = (x: number, y: number, color: string, count = 10) => { for (let i = 0; i < count; i++) particles.push({ x, y, vx: rand(-120, 120), vy: rand(-120, 120), life: rand(0.3, 0.9), color }); };

    const tryShoot = (t: number) => {
      const isAdminGun = player.weapon === "admin_gun";
      if (isAdminGun) { adminGunActiveRef.current = true; adminStateRef.current.godMode = true; adminStateRef.current.infiniteAmmo = true; } else if (adminGunActiveRef.current) { adminGunActiveRef.current = false; adminStateRef.current.godMode = false; adminStateRef.current.infiniteAmmo = false; }
      const weapon = WEAPONS[player.weapon];
      if (weapon.isMelee) {
        if (mouse.down && t - player.lastMelee >= weapon.fireRate) {
          player.lastMelee = t;
          spawnParticles(player.x + Math.cos(player.angle) * 50, player.y + Math.sin(player.angle) * 50, weapon.color, 10);
          for (const e of enemies) {
            if (!e.alive) continue;
            const dx = e.x - player.x, dy = e.y - player.y;
            if (Math.hypot(dx, dy) <= 50 && Math.abs(Math.atan2(dy, dx) - player.angle) < 0.5) {
              e.hp -= matchPotionDamage(weapon.damage); e.stun = 0.6; spawnParticles(e.x, e.y, weapon.color, 12);
              if (e.hp <= 0) { e.alive = false; aliveCount--; setAlive(aliveCount); spawnParticles(e.x, e.y, e.color, 20); setScore(p => { const ns = p + 25; player.score = ns; return ns; }); setKills(p => p + 1); pickups.push({ x: e.x, y: e.y, r: 10, amt: 8, ttl: 30 }); }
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
        const count = isAdminGun ? (adminProfile?.count || 1) : (player.weapon === "shotgun" ? 5 : 1);
        for (let i = 0; i < count; i++) {
          const spread = weapon.spread * (Math.PI / 180);
          const ang = player.angle + rand(-spread, spread);
          bullets.push({ x: player.x + Math.cos(player.angle) * player.r * 1.6, y: player.y + Math.sin(player.angle) * player.r * 1.6, vx: Math.cos(ang) * weapon.bulletSpeed, vy: Math.sin(ang) * weapon.bulletSpeed, r: 8, life: 2.5, dmg: matchPotionDamage(weapon.damage), color: weapon.color });
        }
        if (partyActive) { broadcastPartyBullets(bullets.slice(-1).map(b => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: b.r, dmg: b.dmg, color: b.color, life: b.life }))); }
        spawnParticles(player.x + Math.cos(player.angle) * player.r * 1.6, player.y + Math.sin(player.angle) * player.r * 1.6, weapon.color, 6);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = true;
      if (e.key.toLowerCase() === "r" && !WEAPONS[player.weapon].isMelee) { player.ammo = player.maxAmmo; setAmmo(player.ammo); }
      const keyNum = parseInt(e.key);
      if (keyNum >= 1 && keyNum <= unlockedWeapons.length) { const w = unlockedWeapons[keyNum - 1]; if (w) { player.weapon = w; const wc = WEAPONS[w]; player.ammo = wc.ammo; player.maxAmmo = wc.maxAmmo; setCurrentWeapon(w); setAmmo(player.ammo); setMaxAmmo(player.maxAmmo); } }
    };
    const handleKeyUp = (e: KeyboardEvent) => { keys[e.key.toLowerCase()] = false; };
    const handleMouseMove = (e: MouseEvent) => { const rect = canvas.getBoundingClientRect(); mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width); mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height); };
    const handleMouseDown = (e: MouseEvent) => { if (e.button === 0) mouse.down = true; };
    const handleMouseUp = (e: MouseEvent) => { if (e.button === 0) mouse.down = false; };
    window.addEventListener("keydown", handleKeyDown); window.addEventListener("keyup", handleKeyUp);
    canvas.addEventListener("mousemove", handleMouseMove); canvas.addEventListener("mousedown", handleMouseDown); canvas.addEventListener("mouseup", handleMouseUp);
    const cleanupShootingRelease = bindShootingRelease(() => handleMouseUp({ button: 0 } as MouseEvent));
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now; time += dt;

      // Check victory
      if (aliveCount <= 1 && player.hp > 0 && !victory) {
        setVictory(true);
        setPlacement(1);
        setScore(p => { const ns = p + 500; player.score = ns; return ns; });
        saveProgress(scoreRef.current + 500);
        toast.success("🏆 VICTORY ROYALE! #1");
      }

      if (player.hp <= 0 && !adminStateRef.current.godMode) {
        if (!gameOver) { setGameOver(true); setPlacement(aliveCount); saveProgress(scoreRef.current); }
        ctx.fillStyle = "rgba(0,0,0,0.85)"; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#EF4444"; ctx.font = "bold 48px sans-serif"; ctx.textAlign = "center"; ctx.fillText("ELIMINATED", W / 2, H / 2 - 40);
        ctx.fillStyle = "#fff"; ctx.font = "28px sans-serif"; ctx.fillText(`#${placement} / 21`, W / 2, H / 2 + 10);
        ctx.fillStyle = "#aaa"; ctx.font = "18px sans-serif"; ctx.fillText(`Kills: ${kills} • Score: ${score}`, W / 2, H / 2 + 50);
        ctx.font = "14px sans-serif"; ctx.fillText("Use /revive or press Back", W / 2, H / 2 + 80);
        if (partyActive) drawPartyPlayers(ctx, player.r, WEAPONS as any);
        gameLoopRef.current = requestAnimationFrame(loop); return;
      }

      if (victory) {
        ctx.fillStyle = "rgba(0,0,0,0.8)"; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#FFD700"; ctx.font = "bold 52px sans-serif"; ctx.textAlign = "center"; ctx.fillText("🏆 VICTORY ROYALE!", W / 2, H / 2 - 30);
        ctx.fillStyle = "#fff"; ctx.font = "24px sans-serif"; ctx.fillText(`Kills: ${kills} • Score: ${score}`, W / 2, H / 2 + 20);
        gameLoopRef.current = requestAnimationFrame(loop); return;
      }

      // Zone shrinking
      zoneShrinkTimer -= dt;
      if (zoneShrinkTimer <= 0 && zonePhase < ZONE_PHASES.length) {
        const p = ZONE_PHASES[zonePhase]!;
        targetZone = { x: W / 2 + rand(-50, 50), y: H / 2 + rand(-50, 50), radius: p.radius };
        zoneShrinkTimer = p.time;
        zonePhase++;
        toast.warning("⚠️ The zone is shrinking!");
      }
      // Lerp zone
      zone.x += (targetZone.x - zone.x) * dt * 0.5;
      zone.y += (targetZone.y - zone.y) * dt * 0.5;
      zone.radius += (targetZone.radius - zone.radius) * dt * 0.5;

      // Zone damage to player
      const playerDistFromCenter = Math.hypot(player.x - zone.x, player.y - zone.y);
      if (playerDistFromCenter > zone.radius && !adminStateRef.current.godMode && !spawnImmunityRef.current) {
        player.hp -= 8 * dt;
        setHealth(Math.max(0, player.hp));
      }

      let dx = 0, dy = 0;
      if (touchscreenMode) { dx = touchMoveRef.current.x; dy = touchMoveRef.current.y; mouse.x = touchAimRef.current.x; mouse.y = touchAimRef.current.y; mouse.down = touchShootingRef.current && !wall.buildModeRef.current; }
      else { if (keys["w"]||keys["arrowup"]) dy -= 1; if (keys["s"]||keys["arrowdown"]) dy += 1; if (keys["a"]||keys["arrowleft"]) dx -= 1; if (keys["d"]||keys["arrowright"]) dx += 1; }
      player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x); wall.tick(player, enemies, enemyBullets, setHealth);
      if (partyActive) { updatePartyState({ x: player.x, y: player.y, angle: player.angle, hp: player.hp, weapon: player.weapon, skin: playerSkin || "#FFF3D6", score: player.score || 0 }); }
      if (dx !== 0 || dy !== 0) { const len = Math.hypot(dx, dy); dx /= len; dy /= len; player.x = Math.max(20, Math.min(W - 20, player.x + dx * player.speed * adminStateRef.current.speedMultiplier * dt)); player.y = Math.max(20, Math.min(H - 20, player.y + dy * player.speed * adminStateRef.current.speedMultiplier * dt)); }
      tryShoot(time);

      // Player bullets hit AI
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0 || b.x < -50 || b.x > W + 50 || b.y < -50 || b.y > H + 50) { bullets.splice(i, 1); continue; }
        for (const e of enemies) {
          if (!e.alive) continue;
          if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 <= (b.r + e.r) ** 2) {
            e.hp -= b.dmg; e.stun = 0.4; spawnParticles(b.x, b.y, "#fff", 8);
            if (e.hp <= 0) { e.alive = false; aliveCount--; setAlive(aliveCount); spawnParticles(e.x, e.y, e.color, 20); setScore(p => { const ns = p + 25; player.score = ns; return ns; }); setKills(p => p + 1); pickups.push({ x: e.x, y: e.y, r: 10, amt: 6, ttl: 30 }); }
            bullets.splice(i, 1); break;
          }
        }
      }

      // Enemy bullets hit player
      const isImmune = spawnImmunityRef.current;
      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0) { enemyBullets.splice(i, 1); continue; }
        // Hit player
        if ((b.x - player.x) ** 2 + (b.y - player.y) ** 2 <= (b.r + player.r) ** 2) {
          if (!adminStateRef.current.godMode && !isImmune && !matchPotionActive("invisibility")) { player.hp -= b.dmg; setHealth(Math.max(0, player.hp)); }
          enemyBullets.splice(i, 1); continue;
        }
        // Hit other AI
        for (const e of enemies) {
          if (!e.alive || e.id === b.shooterId) continue;
          if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 <= (b.r + e.r) ** 2) {
            e.hp -= b.dmg; e.stun = 0.3;
            if (e.hp <= 0) { e.alive = false; aliveCount--; setAlive(aliveCount); spawnParticles(e.x, e.y, e.color, 15); pickups.push({ x: e.x, y: e.y, r: 10, amt: 4, ttl: 25 }); }
            enemyBullets.splice(i, 1); break;
          }
        }
      }

      // AI behavior
      const aliveEnemies = enemies.filter(e => e.alive);
      for (const e of aliveEnemies) {
        // Zone damage
        const eDist = Math.hypot(e.x - zone.x, e.y - zone.y);
        if (eDist > zone.radius) { e.hp -= 6 * dt; if (e.hp <= 0) { e.alive = false; aliveCount--; setAlive(aliveCount); spawnParticles(e.x, e.y, "#EF4444", 10); continue; } }

        if (e.stun > 0) { e.stun -= dt; continue; }

        if (matchPotionActive("invisibility")) { wanderEnemyInBounds(e, dt, W, H); continue; }
        // Find nearest target (player or other AI)
        let nearestDist = 999, nearestX = zone.x, nearestY = zone.y;
        const dp = Math.hypot(player.x - e.x, player.y - e.y);
        if (dp < 250) { nearestDist = dp; nearestX = player.x; nearestY = player.y; }
        for (const o of aliveEnemies) { if (o.id === e.id) continue; const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < nearestDist) { nearestDist = d; nearestX = o.x; nearestY = o.y; } }

        // Move: if outside zone, move toward center. Otherwise engage nearest.
        if (eDist > zone.radius * 0.8) {
          const a = Math.atan2(zone.y - e.y, zone.x - e.x);
          e.x += Math.cos(a) * e.speed * dt; e.y += Math.sin(a) * e.speed * dt;
        } else if (nearestDist < 200) {
          const a = Math.atan2(nearestY - e.y, nearestX - e.x);
          e.x += Math.cos(a) * e.speed * 0.5 * dt; e.y += Math.sin(a) * e.speed * 0.5 * dt;
        } else {
          e.wanderAngle += rand(-1, 1) * dt;
          e.x += Math.cos(e.wanderAngle) * e.speed * 0.4 * dt;
          e.y += Math.sin(e.wanderAngle) * e.speed * 0.4 * dt;
        }
        e.x = Math.max(16, Math.min(W - 16, e.x)); e.y = Math.max(16, Math.min(H - 16, e.y));

        // Shoot
        if (nearestDist < 250 && time - e.lastShot >= 1.5) {
          e.lastShot = time;
          const ang = Math.atan2(nearestY - e.y, nearestX - e.x) + rand(-0.15, 0.15);
          enemyBullets.push({ x: e.x, y: e.y, vx: Math.cos(ang) * 300, vy: Math.sin(ang) * 300, r: 5, life: 2, dmg: 12, color: e.color, shooterId: e.id });
        }
      }

      for (let i = pickups.length - 1; i >= 0; i--) { const p = pickups[i]; p.ttl -= dt; if (p.ttl <= 0) { pickups.splice(i, 1); continue; } if ((player.x - p.x) ** 2 + (player.y - p.y) ** 2 <= (player.r + p.r) ** 2) { if (!WEAPONS[player.weapon].isMelee) { player.ammo = Math.min(player.maxAmmo, player.ammo + p.amt); setAmmo(player.ammo); } spawnParticles(p.x, p.y, "#A6FFB3", 10); pickups.splice(i, 1); } }
      for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.98; p.vy *= 0.98; p.life -= dt; if (p.life <= 0) particles.splice(i, 1); }

      // === DRAW ===
      ctx.clearRect(0, 0, W, H);
      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#1a0a00"); bg.addColorStop(1, "#0d0500"); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalAlpha = 0.05; ctx.strokeStyle = "#F97316";
      for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.restore();

      // Draw zone
      ctx.save();
      // Red danger area outside zone
      ctx.fillStyle = "rgba(239,68,68,0.12)";
      ctx.fillRect(0, 0, W, H);
      // Clear safe zone
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath(); ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      // Zone border
      ctx.strokeStyle = "#3B82F6"; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Alive indicator
      ctx.save();
      ctx.fillStyle = "rgba(249,115,22,0.2)"; ctx.fillRect(W / 2 - 80, 8, 160, 30);
      ctx.strokeStyle = "#F97316"; ctx.lineWidth = 1; ctx.strokeRect(W / 2 - 80, 8, 160, 30);
      ctx.fillStyle = "#F97316"; ctx.font = "bold 14px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`👥 Alive: ${alive} / 21`, W / 2, 28);
      ctx.restore();

      // Zone timer
      ctx.save(); ctx.fillStyle = "#60A5FA"; ctx.font = "12px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`Zone shrinks in ${Math.ceil(zoneShrinkTimer)}s`, W / 2, 52);
      ctx.restore();

      for (const p of pickups) { ctx.save(); ctx.translate(p.x, p.y); ctx.fillStyle = "#A6FFB3"; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#073"; ctx.font = "10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("+" + p.amt, 0, 0); ctx.restore(); }
      for (const b of bullets) { ctx.save(); ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      for (const b of enemyBullets) { ctx.save(); ctx.fillStyle = b.color; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      // AI opponents
      for (const e of enemies) {
        if (!e.alive) continue;
        ctx.save(); ctx.translate(e.x, e.y);
        ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill();
        const hpW = 28; ctx.fillStyle = "#333"; ctx.fillRect(-hpW / 2, -e.r - 12, hpW, 6); ctx.fillStyle = "#22C55E"; ctx.fillRect(-hpW / 2, -e.r - 12, hpW * Math.max(0, e.hp / e.maxHp), 6);
        ctx.fillStyle = "#aaa"; ctx.font = "8px sans-serif"; ctx.textAlign = "center"; ctx.fillText(e.name.replace("Bot_", ""), 0, -e.r - 16);
        ctx.restore();
      }

      // Player
      ctx.save(); ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(player.x, player.y + player.r * 0.8, player.r * 1.1, player.r * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(player.angle);
      if (isImmune) { ctx.strokeStyle = "#F97316"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, player.r + 5, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = playerSkin; ctx.beginPath(); ctx.arc(0, 0, player.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2b2b2b"; ctx.beginPath(); ctx.arc(player.r * 0.45, -4, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = WEAPONS[player.weapon].color;
      if (WEAPONS[player.weapon].isMelee) ctx.fillRect(player.r - 2, -3, 25, 6); else ctx.fillRect(player.r - 2, -6, 18, 12);
      ctx.restore();

      for (const p of particles) { ctx.save(); ctx.globalAlpha = Math.max(0, p.life / 0.9); ctx.fillStyle = p.color; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); ctx.restore(); }
      ctx.save(); ctx.strokeStyle = "#F97316"; ctx.globalAlpha = 0.9; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(mouse.x - 10, mouse.y); ctx.lineTo(mouse.x + 10, mouse.y); ctx.moveTo(mouse.x, mouse.y - 10); ctx.lineTo(mouse.x, mouse.y + 10); ctx.stroke(); ctx.restore();
      if (partyActive) { drawPartyPlayers(ctx, player.r, WEAPONS as any); }
      gameLoopRef.current = requestAnimationFrame(loop);
    };
    gameLoopRef.current = requestAnimationFrame(loop);
    return () => { window.removeEventListener("keydown", handleKeyDown); window.removeEventListener("keyup", handleKeyUp); canvas.removeEventListener("mousemove", handleMouseMove); canvas.removeEventListener("mousedown", handleMouseDown); cleanupShootingRelease(); canvas.removeEventListener("mouseup", handleMouseUp); if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current); };
  }, [unlockedWeapons, playerSkin, touchscreenMode]);

  return (
    <div className="relative">
      <div className="fixed left-4 top-4 bg-card/80 backdrop-blur-sm border border-orange-500/30 rounded-lg p-4 space-y-2">
        <div className="font-bold text-lg text-orange-400">🏆 Battle Royale</div>
        <div className="text-sm text-muted-foreground space-y-1">
          <div><span className="text-orange-400 font-mono">WASD</span> move</div>
          <div><span className="text-orange-400 font-mono">Mouse</span> aim</div>
          <div><span className="text-orange-400 font-mono">LMB</span> shoot</div>
          {!WEAPONS[currentWeapon].isMelee && <div><span className="text-orange-400 font-mono">R</span> reload</div>}
          <div><span className="text-orange-400 font-mono">1-{unlockedWeapons.length}</span> weapons</div>
          <div className="text-orange-300 text-xs mt-2">Stay in the zone! Last one alive wins!</div>
        </div>
      </div>
      <div className="fixed right-4 top-4 bg-card/80 backdrop-blur-sm border border-orange-500/30 rounded-lg p-4 space-y-3 min-w-[180px]">
        <div className="text-center font-bold text-orange-400">👥 Alive: {alive}/21</div>
        <div className="flex justify-between items-center"><span className="text-sm text-muted-foreground">Health</span><span className="font-bold text-lg">{Math.round(health)}</span></div>
        <div className="w-full bg-secondary rounded-full h-3 overflow-hidden"><div className="bg-gradient-to-r from-red-500 to-orange-400 h-full transition-all" style={{ width: `${(health / maxHealth) * 100}%` }} /></div>
        {spawnImmunity && <div className="flex items-center gap-2 text-orange-400 text-sm"><Shield className="w-4 h-4" /><span>Spawn Protection</span></div>}
        <div className="flex justify-between items-center"><span className="text-sm text-muted-foreground">Weapon</span><span className="font-bold" style={{ color: WEAPONS[currentWeapon].color }}>{WEAPONS[currentWeapon].name}</span></div>
        {!WEAPONS[currentWeapon].isMelee && (
          <>
            <div className="flex justify-between items-center"><span className="text-sm text-muted-foreground">Ammo</span><span className="font-bold text-lg">{ammo}/{maxAmmo}</span></div>
            <div className="w-full bg-secondary rounded-full h-2"><div className="bg-orange-400 h-full rounded-full" style={{ width: `${(ammo / maxAmmo) * 100}%` }} /></div>
          </>
        )}
        <div className="pt-2 border-t border-orange-500/20">
          <div className="flex justify-between"><span className="text-sm text-muted-foreground">Score</span><span className="font-bold text-lg text-orange-400">{score}</span></div>
          <div className="flex justify-between text-xs text-muted-foreground mt-1"><span>Kills: {kills}</span></div>
        </div>
      </div>
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-card/90 backdrop-blur-sm border border-orange-500/30 rounded-lg p-2 flex gap-2">
        {unlockedWeapons.map((weapon, index) => (
          <div key={weapon} className={`w-16 h-16 rounded-lg flex flex-col items-center justify-center cursor-pointer transition-all ${currentWeapon === weapon ? "bg-orange-500 text-white ring-2 ring-orange-400" : "bg-secondary hover:bg-secondary/80"}`}
            onClick={() => { if (playerRef.current) { playerRef.current.weapon = weapon; const wc = WEAPONS[weapon]; playerRef.current.ammo = wc.ammo; playerRef.current.maxAmmo = wc.maxAmmo; setCurrentWeapon(weapon); setAmmo(wc.ammo); setMaxAmmo(wc.maxAmmo); } }}>
            <span className="text-xs opacity-70">{index + 1}</span>
            <span className="text-xs font-medium text-center">{WEAPONS[weapon].name}</span>
          </div>
        ))}
      </div>
      <canvas ref={canvasRef} width={960} height={640} className="border-2 border-orange-500/30 rounded-lg shadow-2xl" />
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
