import { bindShootingRelease } from "@/lib/releaseShooting";
import { withRegistryFallback } from "@/utils/weaponRegistry";
import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, MessageSquare, Shield, Trophy } from "lucide-react";
import { AdminChat } from "@/features/temporary/localUi";
import { TouchControls } from "@/components/game/TouchControls";
import { supabase } from "@/features/temporary/localClient";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

// Tournament FFA — 50 players (you + 49 bots), very big map, no shrinking zone.
// Winner (last alive OR top kills if timer runs out) submits a wish that is
// DM'd to every owner via the messages table.
interface TournamentModeProps {
  onTemporaryCheckpoint?: (score: number, kills: number, deaths: number) => void;
  username: string;
  onBack: () => void;
  adminAbuseEvents?: { event_type: string; expires_at: string }[];
  touchscreenMode?: boolean;
  playerSkin?: string;
  tournamentId?: string | null;
}

type Weapon = "pistol"|"shotgun"|"rifle"|"sniper"|"smg"|"rpg";
interface WC { name:string; fireRate:number; damage:number; ammo:number; maxAmmo:number; spread:number; bulletSpeed:number; color:string; }
const WEAPONS: Record<Weapon, WC> = withRegistryFallback({
  pistol:{name:"Pistol",fireRate:0.18,damage:40,ammo:10,maxAmmo:10,spread:10,bulletSpeed:420,color:"#FFB84D"},
  shotgun:{name:"Shotgun",fireRate:0.5,damage:25,ammo:6,maxAmmo:6,spread:40,bulletSpeed:380,color:"#FF6B6B"},
  rifle:{name:"Rifle",fireRate:0.12,damage:35,ammo:30,maxAmmo:30,spread:5,bulletSpeed:600,color:"#8B7355"},
  sniper:{name:"Sniper",fireRate:1.0,damage:120,ammo:5,maxAmmo:5,spread:0,bulletSpeed:800,color:"#A6FFB3"},
  smg:{name:"SMG",fireRate:0.08,damage:25,ammo:40,maxAmmo:40,spread:15,bulletSpeed:480,color:"#FFD700"},
  rpg:{name:"RPG",fireRate:2.5,damage:200,ammo:3,maxAmmo:3,spread:0,bulletSpeed:300,color:"#FF00FF"},
});
const WEAPON_KEYS: Weapon[] = ["pistol","shotgun","rifle","sniper","smg","rpg"];

const MAP_W = 2400;
const MAP_H = 1600;
const VIEW_W = 960;
const VIEW_H = 640;
const TOTAL_PLAYERS = 50;

export const TournamentMode = ({ username, onBack, adminAbuseEvents = [], touchscreenMode = false, playerSkin = "#FFF3D6", tournamentId = null , onTemporaryCheckpoint } : TournamentModeProps) => {
  const temporaryCheckpointRef = useRef(onTemporaryCheckpoint);
  temporaryCheckpointRef.current = onTemporaryCheckpoint;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [score, setScore] = useState(0);
  const [ammo, setAmmo] = useState(10);
  const [maxAmmo, setMaxAmmo] = useState(10);
  const [currentWeapon, setCurrentWeapon] = useState<Weapon>("pistol");
  const [health, setHealth] = useState(100);
  const [unlockedWeapons] = useState<Weapon[]>(WEAPON_KEYS);
  const [spawnImmunity, setSpawnImmunity] = useState(true);
  const [gameOver, setGameOver] = useState(false);
  const [kills, setKills] = useState(0);
  useEffect(() => {
    temporaryCheckpointRef.current?.(score, kills, 0);
  }, [score, kills]);
  const [alive, setAlive] = useState(TOTAL_PLAYERS);
  const [placement, setPlacement] = useState(0);
  const [victory, setVictory] = useState(false);
  const [wishOpen, setWishOpen] = useState(false);
  const [wishText, setWishText] = useState("");
  const [wishSent, setWishSent] = useState(false);

  const adminStateRef = useRef({ godMode: false, infiniteAmmo: false });
  const playerRef = useRef<any>(null);
  const spawnImmunityRef = useRef(true);
  const gameLoopRef = useRef<number | null>(null);
  const touchMoveRef = useRef({ x: 0, y: 0 });
  const touchAimRef = useRef({ x: VIEW_W / 2, y: VIEW_H / 2 });
  const touchShootingRef = useRef(false);

  useEffect(() => {
    const now = new Date();
    for (const event of adminAbuseEvents) {
      if (new Date(event.expires_at) > now && event.event_type === "godmode") {
        adminStateRef.current.godMode = true;
      }
    }
  }, [adminAbuseEvents]);

  // Send wish to all owners + record in tournament_wishes
  const submitWish = async () => {
    const text = wishText.trim();
    if (!text) { toast.error("Type your wish first"); return; }
    if (wishSent) return;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { toast.error("Not signed in"); return; }
      // Save the wish row
      await supabase.from("tournament_wishes").insert({
        tournament_id: tournamentId, user_id: user.id, username, wish: text,
      });
      // DM every owner
      const { data: owners } = await supabase.from("user_roles")
        .select("user_id").eq("role", "owner");
      const ownerIds = (owners || []).map((o: any) => o.user_id);
      if (ownerIds.length) {
        const { data: ownerProfiles } = await supabase.from("profiles")
          .select("user_id, username").in("user_id", ownerIds);
        for (const op of ownerProfiles || []) {
          await supabase.from("messages").insert({
            from_user_id: user.id, to_user_id: op.user_id,
            from_username: username, to_username: op.username,
            subject: "🏆 Tournament Wish",
            content: `Tournament winner ${username} wishes for:\n\n${text}`,
          });
        }
      }
      setWishSent(true);
      toast.success("Wish sent to the owners' inbox!");
      setTimeout(() => setWishOpen(false), 1200);
    } catch (e) {
      console.error(e);
      toast.error("Failed to send wish");
    }
  };

  const revivePlayer = useCallback(() => {
    if (playerRef.current) {
      playerRef.current.hp = 100; setHealth(100); setGameOver(false);
      spawnImmunityRef.current = true; setSpawnImmunity(true);
      setTimeout(() => { spawnImmunityRef.current = false; setSpawnImmunity(false); }, 5000);
      toast.success("Revived!");
    }
  }, []);
  const handleCommand = useCallback((cmd: string) => {
    if (cmd.startsWith("/godmode")) adminStateRef.current.godMode = !adminStateRef.current.godMode;
    else if (cmd.startsWith("/revive")) revivePlayer();
    else if (cmd.startsWith("/infiniteammo")) adminStateRef.current.infiniteAmmo = !adminStateRef.current.infiniteAmmo;
  }, [revivePlayer]);
  const handleTouchMove = useCallback((dx: number, dy: number) => { touchMoveRef.current = { x: dx, y: dy }; }, []);
  const handleTouchAim = useCallback((x: number, y: number) => { touchAimRef.current = { x, y }; }, []);
  const handleTouchShoot = useCallback((s: boolean) => { touchShootingRef.current = s; }, []);
  const handleTouchReload = useCallback(() => {
    if (playerRef.current) {
      const wc = WEAPONS[playerRef.current.weapon as Weapon];
      playerRef.current.ammo = wc.maxAmmo; setAmmo(wc.maxAmmo);
    }
  }, []);

  // Show wish modal once on victory
  useEffect(() => { if (victory && !wishSent) setWishOpen(true); }, [victory, wishSent]);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    spawnImmunityRef.current = true; setSpawnImmunity(true);
    const immT = setTimeout(() => { spawnImmunityRef.current = false; setSpawnImmunity(false); }, 5000);

    const keys: Record<string, boolean> = {};
    const mouse = { x: VIEW_W / 2, y: VIEW_H / 2, down: false };
    const player = {
      x: MAP_W / 2, y: MAP_H / 2, r: 14, speed: 220, angle: 0,
      weapon: "pistol" as Weapon, lastShot: -1, hp: 100,
      ammo: 10, maxAmmo: 10, score: 0,
    };
    playerRef.current = player;

    const rand = (a: number, b: number) => Math.random() * (b - a) + a;
    const enemies: any[] = [];
    // 49 AI bots scattered across the big map
    for (let i = 0; i < TOTAL_PLAYERS - 1; i++) {
      enemies.push({
        id: `t_${i}`, name: `Bot${i + 1}`,
        x: rand(80, MAP_W - 80), y: rand(80, MAP_H - 80),
        r: 14, speed: rand(80, 150), hp: 100, maxHp: 100,
        color: `hsl(${rand(0, 360)},65%,55%)`, stun: 0, lastShot: -1,
        weapon: WEAPON_KEYS[Math.floor(rand(0, WEAPON_KEYS.length))],
        wanderAngle: rand(0, Math.PI * 2), alive: true,
      });
    }
    let bullets: any[] = [], enemyBullets: any[] = [], particles: any[] = [];
    let aliveCount = TOTAL_PLAYERS;
    let last = performance.now();
    let time = 0;

    const spawnParticles = (x: number, y: number, c: string, n = 10) => {
      for (let i = 0; i < n; i++) particles.push({ x, y, vx: rand(-120, 120), vy: rand(-120, 120), life: rand(0.3, 0.9), color: c });
    };

    const tryShoot = (t: number) => {
      const w = WEAPONS[player.weapon];
      const fr = adminStateRef.current.godMode ? 0 : w.fireRate;
      const inf = adminStateRef.current.godMode || adminStateRef.current.infiniteAmmo;
      if (mouse.down && t - player.lastShot >= fr && (inf || player.ammo > 0)) {
        player.lastShot = t;
        if (!inf) { player.ammo--; setAmmo(player.ammo); }
        const count = player.weapon === "shotgun" ? 5 : 1;
        for (let i = 0; i < count; i++) {
          const sp = w.spread * (Math.PI / 180);
          const ang = player.angle + rand(-sp, sp);
          bullets.push({
            x: player.x + Math.cos(player.angle) * player.r * 1.6,
            y: player.y + Math.sin(player.angle) * player.r * 1.6,
            vx: Math.cos(ang) * w.bulletSpeed, vy: Math.sin(ang) * w.bulletSpeed,
            r: 7, life: 2.5, dmg: w.damage, color: w.color,
          });
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = true;
      if (e.key.toLowerCase() === "r") { player.ammo = player.maxAmmo; setAmmo(player.ammo); }
      const n = parseInt(e.key);
      if (n >= 1 && n <= unlockedWeapons.length) {
        const w = unlockedWeapons[n - 1];
        player.weapon = w!; const wc = WEAPONS[w!];
        player.ammo = wc.ammo; player.maxAmmo = wc.maxAmmo;
        setCurrentWeapon(w!); setAmmo(player.ammo); setMaxAmmo(player.maxAmmo);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => { keys[e.key.toLowerCase()] = false; };
    const onMM = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    };
    const onMD = (e: MouseEvent) => { if (e.button === 0) mouse.down = true; };
    const onMU = (e: MouseEvent) => { if (e.button === 0) mouse.down = false; };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("mousemove", onMM);
    canvas.addEventListener("mousedown", onMD);
    canvas.addEventListener("mouseup", onMU);
    const cleanupShootingRelease = bindShootingRelease(() => onMU({ button: 0 } as MouseEvent));
    canvas.addEventListener("contextmenu", e => e.preventDefault());

    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now; time += dt;

      if (aliveCount <= 1 && player.hp > 0 && !victory) {
        setVictory(true); setPlacement(1);
        toast.success("🏆 TOURNAMENT VICTORY!");
      }

      // Camera centered on player but clamped to map
      const camX = Math.max(0, Math.min(MAP_W - VIEW_W, player.x - VIEW_W / 2));
      const camY = Math.max(0, Math.min(MAP_H - VIEW_H, player.y - VIEW_H / 2));

      if (player.hp <= 0 && !adminStateRef.current.godMode) {
        if (!gameOver) { setGameOver(true); setPlacement(aliveCount); }
        ctx.fillStyle = "rgba(0,0,0,0.85)"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        ctx.fillStyle = "#EF4444"; ctx.font = "bold 48px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("ELIMINATED", VIEW_W / 2, VIEW_H / 2 - 40);
        ctx.fillStyle = "#fff"; ctx.font = "28px sans-serif";
        ctx.fillText(`#${placement} / ${TOTAL_PLAYERS}`, VIEW_W / 2, VIEW_H / 2 + 10);
        ctx.fillStyle = "#aaa"; ctx.font = "18px sans-serif";
        ctx.fillText(`Kills: ${kills}`, VIEW_W / 2, VIEW_H / 2 + 50);
        gameLoopRef.current = requestAnimationFrame(loop); return;
      }
      if (victory) {
        ctx.fillStyle = "rgba(0,0,0,0.8)"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        ctx.fillStyle = "#FFD700"; ctx.font = "bold 48px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("🏆 TOURNAMENT WINNER!", VIEW_W / 2, VIEW_H / 2 - 30);
        ctx.fillStyle = "#fff"; ctx.font = "22px sans-serif";
        ctx.fillText(`Kills: ${kills}`, VIEW_W / 2, VIEW_H / 2 + 20);
        ctx.fillStyle = "#aaa"; ctx.font = "14px sans-serif";
        ctx.fillText(wishSent ? "Wish sent to owners ✓" : "Submit your wish to the owners!", VIEW_W / 2, VIEW_H / 2 + 50);
        gameLoopRef.current = requestAnimationFrame(loop); return;
      }

      // Movement
      let dx = 0, dy = 0;
      if (touchscreenMode) {
        dx = touchMoveRef.current.x; dy = touchMoveRef.current.y;
        mouse.x = touchAimRef.current.x; mouse.y = touchAimRef.current.y;
        mouse.down = touchShootingRef.current;
      } else {
        if (keys["w"] || keys["arrowup"]) dy -= 1;
        if (keys["s"] || keys["arrowdown"]) dy += 1;
        if (keys["a"] || keys["arrowleft"]) dx -= 1;
        if (keys["d"] || keys["arrowright"]) dx += 1;
      }
      // Aim is in screen-space; convert to world-space by adding camera offset
      const worldMouseX = mouse.x + camX, worldMouseY = mouse.y + camY;
      player.angle = Math.atan2(worldMouseY - player.y, worldMouseX - player.x);
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy); dx /= len; dy /= len;
        player.x = Math.max(20, Math.min(MAP_W - 20, player.x + dx * player.speed * dt));
        player.y = Math.max(20, Math.min(MAP_H - 20, player.y + dy * player.speed * dt));
      }
      tryShoot(time);

      // Player bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0 || b.x < -40 || b.x > MAP_W + 40 || b.y < -40 || b.y > MAP_H + 40) {
          bullets.splice(i, 1); continue;
        }
        for (const e of enemies) {
          if (!e.alive) continue;
          if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 <= (b.r + e.r) ** 2) {
            e.hp -= b.dmg; e.stun = 0.4; spawnParticles(b.x, b.y, "#fff", 6);
            if (e.hp <= 0) {
              e.alive = false; aliveCount--; setAlive(aliveCount);
              spawnParticles(e.x, e.y, e.color, 16);
              setScore(p => p + 25); setKills(p => p + 1);
            }
            bullets.splice(i, 1); break;
          }
        }
      }

      // Enemy bullets
      const isImmune = spawnImmunityRef.current;
      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0) { enemyBullets.splice(i, 1); continue; }
        if ((b.x - player.x) ** 2 + (b.y - player.y) ** 2 <= (b.r + player.r) ** 2) {
          if (!adminStateRef.current.godMode && !isImmune) {
            player.hp -= b.dmg; setHealth(Math.max(0, player.hp));
          }
          enemyBullets.splice(i, 1); continue;
        }
        for (const e of enemies) {
          if (!e.alive || e.id === b.shooterId) continue;
          if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 <= (b.r + e.r) ** 2) {
            e.hp -= b.dmg; e.stun = 0.3;
            if (e.hp <= 0) { e.alive = false; aliveCount--; setAlive(aliveCount); }
            enemyBullets.splice(i, 1); break;
          }
        }
      }

      // AI behavior — engage nearest of player or another bot
      const aliveEnemies = enemies.filter(e => e.alive);
      for (const e of aliveEnemies) {
        if (e.stun > 0) { e.stun -= dt; continue; }
        let nd = 9999, nx = e.x, ny = e.y;
        const dp = Math.hypot(player.x - e.x, player.y - e.y);
        if (dp < 320) { nd = dp; nx = player.x; ny = player.y; }
        for (const o of aliveEnemies) {
          if (o.id === e.id) continue;
          const d = Math.hypot(o.x - e.x, o.y - e.y);
          if (d < nd) { nd = d; nx = o.x; ny = o.y; }
        }
        if (nd < 260) {
          const a = Math.atan2(ny - e.y, nx - e.x);
          e.x += Math.cos(a) * e.speed * 0.55 * dt;
          e.y += Math.sin(a) * e.speed * 0.55 * dt;
        } else {
          e.wanderAngle += rand(-1, 1) * dt;
          e.x += Math.cos(e.wanderAngle) * e.speed * 0.4 * dt;
          e.y += Math.sin(e.wanderAngle) * e.speed * 0.4 * dt;
        }
        e.x = Math.max(16, Math.min(MAP_W - 16, e.x));
        e.y = Math.max(16, Math.min(MAP_H - 16, e.y));
        if (nd < 280 && time - e.lastShot >= 1.6) {
          e.lastShot = time;
          const a = Math.atan2(ny - e.y, nx - e.x) + rand(-0.15, 0.15);
          enemyBullets.push({
            x: e.x, y: e.y, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320,
            r: 5, life: 2, dmg: 12, color: e.color, shooterId: e.id,
          });
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]; p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.98; p.vy *= 0.98; p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      // === DRAW (with camera offset) ===
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      bg.addColorStop(0, "#0a0a1a"); bg.addColorStop(1, "#020208");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Grid
      ctx.save(); ctx.globalAlpha = 0.06; ctx.strokeStyle = "#60A5FA";
      const gx = -((camX) % 60);
      for (let x = gx; x < VIEW_W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VIEW_H); ctx.stroke(); }
      const gy = -((camY) % 60);
      for (let y = gy; y < VIEW_H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); ctx.stroke(); }
      ctx.restore();

      // Map border
      ctx.save(); ctx.strokeStyle = "#3B82F6"; ctx.lineWidth = 3;
      ctx.strokeRect(-camX, -camY, MAP_W, MAP_H); ctx.restore();

      for (const b of bullets) {
        ctx.save(); ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(b.x - camX, b.y - camY, b.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      for (const b of enemyBullets) {
        ctx.save(); ctx.fillStyle = b.color; ctx.globalAlpha = 0.7;
        ctx.beginPath(); ctx.arc(b.x - camX, b.y - camY, b.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      for (const e of enemies) {
        if (!e.alive) continue;
        const sx = e.x - camX, sy = e.y - camY;
        if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) continue;
        ctx.save(); ctx.translate(sx, sy);
        ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill();
        const hpW = 28; ctx.fillStyle = "#333"; ctx.fillRect(-hpW / 2, -e.r - 12, hpW, 5);
        ctx.fillStyle = "#22C55E"; ctx.fillRect(-hpW / 2, -e.r - 12, hpW * Math.max(0, e.hp / e.maxHp), 5);
        ctx.restore();
      }

      // Player
      const psx = player.x - camX, psy = player.y - camY;
      ctx.save(); ctx.translate(psx, psy); ctx.rotate(player.angle);
      if (isImmune) { ctx.strokeStyle = "#F97316"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, player.r + 5, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = playerSkin; ctx.beginPath(); ctx.arc(0, 0, player.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2b2b2b"; ctx.beginPath(); ctx.arc(player.r * 0.45, -4, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = WEAPONS[player.weapon].color;
      ctx.fillRect(player.r - 2, -6, 18, 12);
      ctx.restore();

      for (const p of particles) {
        ctx.save(); ctx.globalAlpha = Math.max(0, p.life / 0.9);
        ctx.fillStyle = p.color; ctx.fillRect(p.x - camX - 2, p.y - camY - 2, 4, 4);
        ctx.restore();
      }
      // Crosshair
      ctx.save(); ctx.strokeStyle = "#F97316"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(mouse.x - 10, mouse.y); ctx.lineTo(mouse.x + 10, mouse.y);
      ctx.moveTo(mouse.x, mouse.y - 10); ctx.lineTo(mouse.x, mouse.y + 10); ctx.stroke();
      ctx.restore();

      // Minimap (top-right corner)
      const mmW = 140, mmH = 90;
      const mmX = VIEW_W - mmW - 10, mmY = 10;
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(mmX, mmY, mmW, mmH);
      ctx.strokeStyle = "#3B82F6"; ctx.strokeRect(mmX, mmY, mmW, mmH);
      const sxr = mmW / MAP_W, syr = mmH / MAP_H;
      for (const e of enemies) if (e.alive) {
        ctx.fillStyle = "#EF4444"; ctx.fillRect(mmX + e.x * sxr - 1, mmY + e.y * syr - 1, 2, 2);
      }
      ctx.fillStyle = "#FBBF24"; ctx.fillRect(mmX + player.x * sxr - 2, mmY + player.y * syr - 2, 4, 4);
      ctx.restore();

      gameLoopRef.current = requestAnimationFrame(loop);
    };
    gameLoopRef.current = requestAnimationFrame(loop);

    return () => {
      clearTimeout(immT);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousemove", onMM);
      canvas.removeEventListener("mousedown", onMD);
      cleanupShootingRelease(); canvas.removeEventListener("mouseup", onMU);
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlockedWeapons, playerSkin, touchscreenMode]);

  return (
    <div className="relative">
      <div className="fixed left-4 top-4 bg-card/80 backdrop-blur-sm border border-yellow-500/30 rounded-lg p-4 space-y-2">
        <div className="font-bold text-lg text-yellow-400 flex items-center gap-2">
          <Trophy className="w-5 h-5" /> Weekly Tournament
        </div>
        <div className="text-sm text-muted-foreground space-y-1">
          <div><span className="text-yellow-400 font-mono">WASD</span> move</div>
          <div><span className="text-yellow-400 font-mono">Mouse</span> aim</div>
          <div><span className="text-yellow-400 font-mono">LMB</span> shoot</div>
          <div><span className="text-yellow-400 font-mono">R</span> reload</div>
          <div><span className="text-yellow-400 font-mono">1-{unlockedWeapons.length}</span> weapons</div>
          <div className="text-yellow-300 text-xs mt-2">FFA — 50 fighters. Last alive wins a wish!</div>
        </div>
      </div>
      <div className="fixed right-4 top-4 bg-card/80 backdrop-blur-sm border border-yellow-500/30 rounded-lg p-4 space-y-3 min-w-[180px]">
        <div className="text-center font-bold text-yellow-400">👥 Alive: {alive}/{TOTAL_PLAYERS}</div>
        <div className="flex justify-between items-center"><span className="text-sm text-muted-foreground">Health</span><span className="font-bold text-lg">{Math.round(health)}</span></div>
        <div className="w-full bg-secondary rounded-full h-3 overflow-hidden"><div className="bg-gradient-to-r from-red-500 to-yellow-400 h-full transition-all" style={{ width: `${health}%` }} /></div>
        {spawnImmunity && <div className="flex items-center gap-2 text-yellow-400 text-sm"><Shield className="w-4 h-4" /><span>Spawn Protection</span></div>}
        <div className="flex justify-between items-center"><span className="text-sm text-muted-foreground">Weapon</span><span className="font-bold" style={{ color: WEAPONS[currentWeapon].color }}>{WEAPONS[currentWeapon].name}</span></div>
        <div className="flex justify-between items-center"><span className="text-sm text-muted-foreground">Ammo</span><span className="font-bold text-lg">{ammo}/{maxAmmo}</span></div>
        <div className="pt-2 border-t border-yellow-500/20">
          <div className="flex justify-between"><span className="text-sm text-muted-foreground">Score</span><span className="font-bold text-lg text-yellow-400">{score}</span></div>
          <div className="flex justify-between text-xs text-muted-foreground mt-1"><span>Kills: {kills}</span></div>
        </div>
      </div>
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-card/90 backdrop-blur-sm border border-yellow-500/30 rounded-lg p-2 flex gap-2">
        {unlockedWeapons.map((w, idx) => (
          <div key={w} className={`w-16 h-16 rounded-lg flex flex-col items-center justify-center cursor-pointer transition-all ${currentWeapon === w ? "bg-yellow-500 text-black ring-2 ring-yellow-400" : "bg-secondary hover:bg-secondary/80"}`}
            onClick={() => {
              if (playerRef.current) {
                playerRef.current.weapon = w;
                const wc = WEAPONS[w];
                playerRef.current.ammo = wc.ammo;
                playerRef.current.maxAmmo = wc.maxAmmo;
                setCurrentWeapon(w); setAmmo(wc.ammo); setMaxAmmo(wc.maxAmmo);
              }
            }}>
            <span className="text-xs opacity-70">{idx + 1}</span>
            <span className="text-xs font-medium text-center">{WEAPONS[w].name}</span>
          </div>
        ))}
      </div>
      <canvas ref={canvasRef} width={VIEW_W} height={VIEW_H} className="border-2 border-yellow-500/30 rounded-lg shadow-2xl" />
      <div className="mt-4 flex gap-2">
        <Button variant="outline" onClick={onBack}><ArrowLeft className="w-4 h-4 mr-2" />Back to Menu</Button>
        <Button variant="outline" onClick={() => setChatOpen(!chatOpen)}><MessageSquare className="w-4 h-4 mr-2" />Console</Button>
        {victory && !wishSent && (
          <Button onClick={() => setWishOpen(true)} className="bg-yellow-500 text-black hover:bg-yellow-400">
            <Trophy className="w-4 h-4 mr-2" /> Submit Wish
          </Button>
        )}
      </div>
      <AdminChat open={chatOpen} onOpenChange={setChatOpen} onCommand={handleCommand} onShowOnlinePlayers={() => {}} />
      {touchscreenMode && <TouchControls onMove={handleTouchMove} onAim={handleTouchAim} onShoot={handleTouchShoot} onReload={handleTouchReload} canvasWidth={VIEW_W} canvasHeight={VIEW_H} />}

      <Dialog open={wishOpen} onOpenChange={setWishOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Trophy className="w-5 h-5 text-yellow-400" />You won the Weekly Tournament!</DialogTitle>
            <DialogDescription>
              As the champion you get one wish — type it below and it will be sent straight to the owners' inbox.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="My wish is..."
            value={wishText}
            onChange={(e) => setWishText(e.target.value.slice(0, 1000))}
            rows={5}
            disabled={wishSent}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setWishOpen(false)} disabled={wishSent}>Later</Button>
            <Button onClick={submitWish} disabled={wishSent || !wishText.trim()}>
              {wishSent ? "Sent ✓" : "Send Wish"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
