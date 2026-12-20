import { useEffect, useRef, useState } from "react";
import { tickMatchPotions, matchPotionActive, resetMatchPotions, wanderEnemy } from "@/lib/matchPotions";
import { basketballThrowSpeed, basketballStamina } from "@/lib/basketballPotions";
import { Progress } from "@/components/ui/progress";
import { useWallLayer } from "@/features/temporary/useTemporaryWallLayer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Bot, Target, Timer, User, Zap } from "lucide-react";
import { createScoreCheckpoint } from "@/lib/modeScore";
import { saveModeScore } from "@/features/temporary/localAdapters";
import { applyScoreEvent } from "@/lib/scoreEvent";
import { supabase } from "@/features/temporary/localClient";
import { toast } from "sonner";

interface BasketballModeProps {
  onTemporaryCheckpoint?: (score: number, kills: number, deaths: number) => void;
  username: string;
  onBack: () => void;
  adminAbuseEvents?: any[];
  touchscreenMode?: boolean;
  playerSkin?: string;
  partyCode?: string | null;
}

type Variant = "solo" | "duel" | "freethrow";

interface Ball {
  x: number; y: number; prevX: number; prevY: number;
  vx: number; vy: number;
  active: boolean; scored: boolean; owner: "player" | "bot";
}
interface Hoop { x: number; y: number; w: number; }

/**
 * After a made shot the hoop jumps to a new random spot.
 * x stays within [minX, maxX] and at least `minMove` away from the old x; y stays in 100–200.
 */
export const nextHoopPosition = (hoop: Hoop, minX: number, maxX: number, rnd: () => number = Math.random, minMove = 120): Hoop => {
  const span = maxX - minX;
  let x = hoop.x;
  for (let i = 0; i < 20; i++) {
    x = minX + rnd() * span;
    if (Math.abs(x - hoop.x) >= Math.min(minMove, span / 2)) break;
  }
  // Fallback if every random try was too close: go to the far side.
  if (Math.abs(x - hoop.x) < Math.min(minMove, span / 2)) x = hoop.x - minX > maxX - hoop.x ? minX : maxX;
  const y = 100 + rnd() * 100;
  return { x, y, w: hoop.w };
};

const W = 800;
const H = 600;
const GRAV = 0.35;
const SHOT_COOLDOWN_MS = 250;

// Solve a ballistic arc from (x0,y0) to (tx,ty) under GRAV so the ball
// arrives at the target on a descending path. One tap = one made-able shot.
const solveArc = (x0: number, y0: number, tx: number, ty: number, speed = 1) => {
  const dx = tx - x0;
  const dy = ty - y0;
  const dist = Math.hypot(dx, dy);
  // Flight time in frames — longer shots get more hang time.
  const T = Math.max(26, Math.min(75, dist / 6 + 22)) / speed;
  return {
    vx: dx / T,
    vy: dy / T - 0.5 * GRAV * T,
  };
};

// Basketball mode: auto-starts in Solo so there's never a blank screen.
// Players can switch variants at any time from the top bar.
export const BasketballMode = ({ username, onBack, touchscreenMode, playerSkin, adminAbuseEvents = [] , onTemporaryCheckpoint } : BasketballModeProps) => {
  const temporaryCheckpointRef = useRef(onTemporaryCheckpoint);
  temporaryCheckpointRef.current = onTemporaryCheckpoint;

  const earnedScoreRef = useRef(0);
  const eventsRef = useRef(adminAbuseEvents);
  eventsRef.current = adminAbuseEvents;
  const [saving, setSaving] = useState(false);
  const [saveScore] = useState(() => createScoreCheckpoint(async delta => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Sign in to save your score");
    return saveModeScore(user.id, applyScoreEvent(delta, eventsRef.current));
  }));
  const checkpointScore = async () => {
    try { await saveScore(earnedScoreRef.current); return true; }
    catch { toast.error("Couldn't save your Basketball score. Please try again."); return false; }
  };
  const leaveGame = async () => {
    setSaving(true);
    if (await checkpointScore()) onBack();
    setSaving(false);
  };
  const [variant, setVariant] = useState<Variant>("solo");
  const [playerScore, setPlayerScore] = useState(0);
  useEffect(() => {
    temporaryCheckpointRef.current?.(playerScore, 0, 0);
  }, [playerScore]);
  const [botScore, setBotScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [gameOver, setGameOver] = useState<string | null>(null);
  const [stamina, setStamina] = useState(100);
  const potionPlayerRef = useRef({ x: 400, y: 500, hp: 1, maxHp: 1 });
  const wanderingBot = useRef({ x: 600, y: 500, speed: 40 });

  // Scores also live in refs so the canvas loop and timers never read stale values.
  const playerScoreRef = useRef(0);
  const botScoreRef = useRef(0);
  const gameOverRef = useRef<string | null>(null);
  gameOverRef.current = gameOver;
  const variantRef = useRef<Variant>("solo");
  variantRef.current = variant;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Wall building: virtual player for the shared wall layer (no enemies here, so no kill materials).
  const wallPlayerRef = useRef<any>({ x: 400, y: 500, r: 16, angle: -Math.PI / 2, hp: 1 });
  const wall = useWallLayer(wallPlayerRef, canvasRef, 0, !!touchscreenMode);
  const stateRef = useRef({
    playerX: 400, playerY: 500, botX: 600, botY: 500,
    aimX: 400, aimY: 200,
    lastShot: 0,
    moveDir: 0, // -1 / 0 / 1 from on-screen buttons
    sprint: false, stamina: 100,
    balls: [] as Ball[],
    hoops: [] as Hoop[],
    keys: new Set<string>(),
  });

  const addPlayerScore = () => {
    earnedScoreRef.current += 1;
    playerScoreRef.current += 1;
    setPlayerScore(playerScoreRef.current);
  };
  const addBotScore = () => {
    botScoreRef.current += 1;
    setBotScore(botScoreRef.current);
  };

  const resetRound = (v: Variant) => {
    resetMatchPotions("basketball");
    playerScoreRef.current = 0;
    botScoreRef.current = 0;
    setPlayerScore(0);
    setBotScore(0);
    setGameOver(null);
    gameOverRef.current = null;
    setTimeLeft(v === "freethrow" ? 60 : 0);
    const s = stateRef.current;
    s.balls = [];
    s.lastShot = 0;
    s.moveDir = 0;
    s.sprint = false; s.stamina = 100; setStamina(100);
    if (v === "solo") {
      s.playerX = 400; s.playerY = 500;
      s.hoops = [{ x: 400, y: 120, w: 110 }];
    } else if (v === "duel") {
      s.playerX = 150; s.playerY = 500;
      s.botX = 650; s.botY = 500;
      s.hoops = [{ x: 100, y: 150, w: 110 }, { x: 700, y: 150, w: 110 }];
    } else {
      s.playerX = 400; s.playerY = 520;
      s.hoops = [{ x: 400, y: 140, w: 110 }];
    }
  };

  // Reset scores/state when variant changes
  useEffect(() => {
    resetRound(variant);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant]);

  // Countdown for freethrow
  useEffect(() => {
    if (variant !== "freethrow" || gameOver) return;
    const t = setInterval(() => {
      setTimeLeft((v) => {
        if (v <= 1) {
          setGameOver(`Time! Final score: ${playerScoreRef.current}`);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [variant, gameOver]);

  // Duel win condition
  useEffect(() => {
    if (variant !== "duel" || gameOver) return;
    if (playerScore >= 11) setGameOver(`${username} wins ${playerScore}-${botScore}!`);
    else if (botScore >= 11) setGameOver(`Bot wins ${botScore}-${playerScore}.`);
  }, [variant, playerScore, botScore, gameOver, username]);

  useEffect(() => {
    if (gameOver) void checkpointScore();
  }, [gameOver]);

  // Main game loop — runs once; reads mutable refs so scoring never goes stale.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const s = stateRef.current;
    let raf = 0;
    let botCooldown = 0;
    let frame = 0;
    let lastFrame = performance.now();

    const onKey = (e: KeyboardEvent, down: boolean) => {
      const k = e.key.toLowerCase();
      if (down) s.keys.add(k);
      else s.keys.delete(k);
    };
    const kd = (e: KeyboardEvent) => onKey(e, true);
    const ku = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);

    const toCanvas = (clientX: number, clientY: number) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: (clientX - r.left) * (W / r.width),
        y: (clientY - r.top) * (H / r.height),
      };
    };

    const shoot = (owner: "player" | "bot", x: number, y: number, tx: number, ty: number) => {
      const { vx, vy } = solveArc(x, y, tx, ty, basketballThrowSpeed(owner === "player" && matchPotionActive("strength")));
      s.balls.push({
        x, y, prevX: x, prevY: y,
        vx, vy,
        active: true, scored: false, owner,
      });
    };

    // Player shot: use the exact tap/click target without aim snapping.
    const playerShoot = (tx: number, ty: number) => {
      if (gameOverRef.current) return;
      const now = performance.now();
      if (now - s.lastShot < SHOT_COOLDOWN_MS) return;
      s.lastShot = now;

      shoot("player", s.playerX, s.playerY - 30, tx, ty);
    };

    const onMove = (e: MouseEvent) => {
      const p = toCanvas(e.clientX, e.clientY);
      s.aimX = p.x; s.aimY = p.y;
    };
    const onMouseDown = (e: MouseEvent) => {
      const p = toCanvas(e.clientX, e.clientY);
      s.aimX = p.x; s.aimY = p.y;
      playerShoot(p.x, p.y);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!e.touches[0]) return;
      e.preventDefault();
      const p = toCanvas(e.touches[0].clientX, e.touches[0].clientY);
      s.aimX = p.x; s.aimY = p.y;
    };
    const onTouchStart = (e: TouchEvent) => {
      if (!e.touches[0]) return;
      e.preventDefault();
      if (wall.buildModeRef.current) return; // build mode: no shooting
      const p = toCanvas(e.touches[0].clientX, e.touches[0].clientY);
      s.aimX = p.x; s.aimY = p.y;
      playerShoot(p.x, p.y);
    };
    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mousedown", onMouseDown);
    canvas.addEventListener("touchstart", onTouchStart, { passive: false });
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(.05, Math.max(0, (now - lastFrame) / 1000)); lastFrame = now;
      frame++;
      const variantNow = variantRef.current;
      const over = !!gameOverRef.current;
      let dir = s.moveDir;
      if (s.keys.has("a") || s.keys.has("arrowleft")) dir -= 1;
      if (s.keys.has("d") || s.keys.has("arrowright")) dir += 1;
      Object.assign(potionPlayerRef.current, { x: s.playerX, y: s.playerY, hp: over ? 0 : 1 });
      tickMatchPotions(potionPlayerRef.current);
      const sprinting = !over && variantNow !== "freethrow" && dir !== 0 && (s.sprint || s.keys.has("shift")) && s.stamina > 0;
      s.stamina = basketballStamina(s.stamina, dt, sprinting, matchPotionActive("regeneration"));
      if (frame % 6 === 0) setStamina(Math.round(s.stamina));
      const spd = sprinting ? 6 : 4;
      s.playerX += Math.sign(dir) * spd;
      if (variantNow === "duel") s.playerX = Math.max(30, Math.min(W / 2 - 30, s.playerX));
      else if (variantNow === "freethrow") s.playerX = 400;
      else s.playerX = Math.max(30, Math.min(W - 30, s.playerX));

      if (variantNow === "duel" && !over && matchPotionActive("invisibility")) {
        Object.assign(wanderingBot.current, { x: s.botX, y: s.botY });
        wanderEnemy(wanderingBot.current, dt);
        s.botX = Math.max(W / 2 + 30, Math.min(W - 30, wanderingBot.current.x));
        s.botY = Math.max(450, Math.min(520, wanderingBot.current.y));
      } else if (variantNow === "duel" && !over) {
        botCooldown--;
        if (botCooldown <= 0) {
          const hoop = s.hoops[0];
          if (hoop) {
            // Bot misses sometimes — offset its aim.
            const miss = Math.random() < 0.45 ? (Math.random() - 0.5) * 60 : (Math.random() - 0.5) * 10;
            shoot("bot", s.botX, s.botY - 30, hoop.x + miss, hoop.y - 2);
          }
          botCooldown = 90 + Math.floor(Math.random() * 60);
        }
        s.botX += Math.sin(Date.now() / 800) * 1.2;
        s.botX = Math.max(W / 2 + 30, Math.min(W - 30, s.botX));
      }

      for (const b of s.balls) {
        if (!b.active) continue;
        b.prevX = b.x; b.prevY = b.y;
        b.vy += GRAV;
        b.x += b.vx; b.y += b.vy;

        // Swish detection: the ball crossed the rim plane downward this frame,
        // inside the rim width. Uses the swept segment so fast shots can't tunnel.
        // Ball rising up through the rim from underneath can never count.
        if (!b.scored && b.vy < 0) {
          for (const h of s.hoops) {
            if (b.prevY >= h.y && b.y <= h.y) {
              const t = (b.prevY - h.y) / Math.max(0.0001, b.prevY - b.y);
              const crossX = b.prevX + (b.x - b.prevX) * t;
              if (Math.abs(crossX - h.x) < h.w / 2 + 6) { b.scored = true; break; }
            }
          }
        }
        if (!b.scored && b.vy > 0 && !over) {
          for (let i = 0; i < s.hoops.length; i++) {
            const h = s.hoops[i]!;
            if (b.prevY <= h.y && b.y >= h.y) {
              const t = (h.y - b.prevY) / Math.max(0.0001, b.y - b.prevY);
              const crossX = b.prevX + (b.x - b.prevX) * t;
              if (Math.abs(crossX - h.x) < h.w / 2 - 6) {
                b.scored = true;
                if (b.owner === "player" && (variantNow !== "duel" || i === 1)) {
                  // Player made a shot: move that hoop (duel keeps it on its own half).
                  const [minX, maxX] = variantNow === "duel" ? (i === 0 ? [80, 360] : [440, 720]) : [80, 720];
                  s.hoops[i] = nextHoopPosition(h, minX, maxX);
                }
                if (variantNow === "duel") {
                  if (b.owner === "player" && i === 1) addPlayerScore();
                  else if (b.owner === "bot" && i === 0) addBotScore();
                } else if (b.owner === "player") {
                  addPlayerScore();
                }
                break;
              }
            }
          }
        }

        if (b.y > H + 40 || b.x < -40 || b.x > W + 40) b.active = false;
      }
      // Walls block the bot's balls and the player.
      {
        const P = { x: s.playerX, y: s.playerY, r: 16 };
        const botBalls = s.balls.filter((b) => b.owner === "bot").map((b) => ({ x: b.x, y: b.y, r: 10, src: b }));
        wall.tick(P, null, botBalls as any);
        const kept = new Set(botBalls.map((b) => b.src));
        for (const b of s.balls) if (b.owner === "bot" && !kept.has(b)) b.active = false;
        s.playerX = P.x; s.playerY = P.y;
        wallPlayerRef.current = { x: s.playerX, y: s.playerY - 30, r: 16, angle: Math.atan2(s.aimY - (s.playerY - 30), s.aimX - s.playerX), hp: 1 };
      }
      s.balls = s.balls.filter((b) => b.active);

      // ---- Draw ----
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#1e293b");
      bg.addColorStop(0.6, "#334155");
      bg.addColorStop(1, "#78350f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Crowd silhouette
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      for (let i = 0; i < 20; i++) {
        const cx = ((i * 43 + (frame * 0.05)) % W);
        ctx.beginPath();
        ctx.arc(cx, H - 60, 12, 0, Math.PI * 2);
        ctx.fill();
      }

      // Wooden court floor
      const floorGrad = ctx.createLinearGradient(0, H - 50, 0, H);
      floorGrad.addColorStop(0, "#b45309");
      floorGrad.addColorStop(1, "#78350f");
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, H - 50, W, 50);
      ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, H - 50); ctx.lineTo(W, H - 50); ctx.stroke();

      // Free-throw arc
      ctx.strokeStyle = "rgba(251,191,36,0.4)"; ctx.lineWidth = 2;
      for (const h of s.hoops) {
        ctx.beginPath();
        ctx.arc(h.x, H - 50, 120, Math.PI, 0);
        ctx.stroke();
      }

      // Center divider in duel
      if (variantNow === "duel") {
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = "#fbbf24";
        ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H - 50); ctx.stroke();
        ctx.setLineDash([]);
      }

      // Hoops
      for (const h of s.hoops) {
        ctx.strokeStyle = "#64748b"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(h.x, 0); ctx.lineTo(h.x, h.y - 20); ctx.stroke();
        const bbGrad = ctx.createLinearGradient(h.x - 45, h.y - 40, h.x + 45, h.y - 20);
        bbGrad.addColorStop(0, "#f1f5f9");
        bbGrad.addColorStop(1, "#cbd5e1");
        ctx.fillStyle = bbGrad;
        ctx.fillRect(h.x - 45, h.y - 40, 90, 12);
        ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 1;
        ctx.strokeRect(h.x - 45, h.y - 40, 90, 12);
        ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(h.x - h.w / 2, h.y); ctx.lineTo(h.x + h.w / 2, h.y); ctx.stroke();
        ctx.strokeStyle = "rgba(248,250,252,0.85)"; ctx.lineWidth = 1;
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          const px = h.x - h.w / 2 + h.w * t;
          const nx = h.x - h.w / 4 + (h.w / 2) * t;
          ctx.beginPath(); ctx.moveTo(px, h.y); ctx.lineTo(nx, h.y + 28); ctx.stroke();
        }
      }

      // Predicted trajectory to the current aim point
      {
        const tx = s.aimX;
        const ty = s.aimY;
        const sx = s.playerX, sy = s.playerY - 30;
        const arc = solveArc(sx, sy, tx, ty, basketballThrowSpeed(matchPotionActive("strength")));
        ctx.fillStyle = "rgba(250,204,21,0.45)";
        for (let i = 4; i <= 40; i += 4) {
          const px = sx + arc.vx * i;
          const py = sy + arc.vy * i + 0.5 * GRAV * i * i;
          if (py > H) break;
          ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Player
      ctx.save();
      if (matchPotionActive("invisibility")) ctx.globalAlpha = 0.35;
      const skinColor = playerSkin || "#22c55e";
      ctx.shadowColor = skinColor; ctx.shadowBlur = 15;
      ctx.fillStyle = skinColor;
      ctx.beginPath(); ctx.arc(s.playerX, s.playerY, 20, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
      ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s.playerX, s.playerY, 20, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#f8fafc"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(username.slice(0, 10), s.playerX, s.playerY - 28);

      // Bot
      if (variantNow === "duel") {
        ctx.shadowColor = "#ef4444"; ctx.shadowBlur = 15;
        ctx.fillStyle = "#ef4444";
        ctx.beginPath(); ctx.arc(s.botX, s.botY, 20, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(s.botX, s.botY, 20, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#f8fafc"; ctx.fillText("Bot", s.botX, s.botY - 28);
      }

      // Balls
      for (const b of s.balls) {
        ctx.shadowColor = "#ea580c"; ctx.shadowBlur = 10;
        ctx.fillStyle = "#f97316";
        ctx.beginPath(); ctx.arc(b.x, b.y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#7c2d12"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(b.x, b.y, 11, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(b.x - 11, b.y); ctx.lineTo(b.x + 11, b.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(b.x, b.y - 11); ctx.lineTo(b.x, b.y + 11); ctx.stroke();
      }

      // Hint
      if (s.balls.length === 0) {
        ctx.fillStyle = "rgba(248,250,252,0.55)";
        ctx.font = "13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Tap or click the hoop to shoot  •  A / D or the arrows to move", W / 2, 30);
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mousedown", onMouseDown);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchmove", onTouchMove);
    };
  }, [username, playerSkin]);

  const variantBtn = (v: Variant, label: string, Icon: any) => (
    <Button
      key={v}
      size="sm"
      variant={variant === v ? "default" : "outline"}
      disabled={saving}
      onClick={async () => {
        if (v === variant) return;
        setSaving(true);
        if (await checkpointScore()) setVariant(v);
        setSaving(false);
      }}
      className="gap-1 text-xs"
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
    </Button>
  );

  const holdMove = (dir: number) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); stateRef.current.moveDir = dir; },
    onPointerUp: () => { stateRef.current.moveDir = 0; },
    onPointerLeave: () => { stateRef.current.moveDir = 0; },
    onPointerCancel: () => { stateRef.current.moveDir = 0; },
  });

  const showTouch = !!touchscreenMode || (typeof window !== "undefined" && "ontouchstart" in window);

  return (
    <div className="w-full max-w-4xl space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Button variant="outline" size="sm" disabled={saving} onClick={leaveGame} className="gap-1">
          <ArrowLeft className="w-4 h-4" /> Back
        </Button>
        <div className="flex items-center gap-1 flex-wrap">
          {variantBtn("solo", "Solo", Target)}
          {variantBtn("duel", "1v1 Bot", Bot)}
          {variantBtn("freethrow", "Free Throw", Timer)}
        </div>
      </div>

      {/* Scoreboard */}
      {variant !== "freethrow" && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Zap className="h-4 w-4"/><span>Sprint</span><Progress value={stamina} className="h-2 max-w-40" aria-label="Sprint stamina"/><span className="tabular-nums">{stamina}%</span></div>}
      <div className="flex items-stretch justify-center gap-3">
        <div
          className="flex-1 max-w-[220px] rounded-lg border-2 border-green-500/50 bg-gradient-to-b from-green-500/20 to-transparent px-4 py-2 text-center"
        >
          <div className="flex items-center justify-center gap-1 text-[11px] uppercase tracking-widest text-green-400">
            <User className="w-3 h-3" /> {username.slice(0, 12)}
          </div>
          <div className="text-4xl font-black tabular-nums text-green-400 leading-none">{playerScore}</div>
        </div>

        {variant === "duel" && (
          <div className="flex-1 max-w-[220px] rounded-lg border-2 border-red-500/50 bg-gradient-to-b from-red-500/20 to-transparent px-4 py-2 text-center">
            <div className="flex items-center justify-center gap-1 text-[11px] uppercase tracking-widest text-red-400">
              <Bot className="w-3 h-3" /> Bot
            </div>
            <div className="text-4xl font-black tabular-nums text-red-400 leading-none">{botScore}</div>
          </div>
        )}

        {variant === "freethrow" && (
          <div className="flex-1 max-w-[220px] rounded-lg border-2 border-yellow-500/50 bg-gradient-to-b from-yellow-500/20 to-transparent px-4 py-2 text-center">
            <div className="flex items-center justify-center gap-1 text-[11px] uppercase tracking-widest text-yellow-400">
              <Timer className="w-3 h-3" /> Time
            </div>
            <div className="text-4xl font-black tabular-nums text-yellow-400 leading-none">{timeLeft}</div>
          </div>
        )}
      </div>

      <div className="relative rounded-lg overflow-hidden border-2 border-orange-500/40 shadow-lg shadow-orange-500/20">
        {wall.layer}
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="w-full block cursor-crosshair touch-none select-none"
          style={{ background: "#1e293b" }}
        />
        {gameOver && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-sm">
            <Card className="p-6 text-center space-y-3 border-orange-500/50">
              <h2 className="text-2xl font-bold bg-gradient-to-r from-orange-400 to-amber-400 bg-clip-text text-transparent">
                {gameOver}
              </h2>
              <div className="flex gap-2 justify-center">
                <Button disabled={saving} onClick={async () => {
                  setSaving(true);
                  if (await checkpointScore()) resetRound(variant);
                  setSaving(false);
                }}>Play Again</Button>
                <Button variant="outline" disabled={saving} onClick={leaveGame}>Exit</Button>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Touch move controls */}
      {showTouch && variant !== "freethrow" && (
        <div className="flex justify-between gap-3 px-2">
          <Button size="lg" variant="secondary" className="flex-1 h-14 text-lg touch-none select-none" {...holdMove(-1)}>
            ◀
          </Button>
          <Button size="icon" variant="secondary" className="h-14 w-14 shrink-0 touch-none" aria-label="Sprint" title="Sprint" onPointerDown={e=>{e.preventDefault();stateRef.current.sprint=true;}} onPointerUp={()=>{stateRef.current.sprint=false;}} onPointerLeave={()=>{stateRef.current.sprint=false;}} onPointerCancel={()=>{stateRef.current.sprint=false;}}><Zap className="h-5 w-5"/></Button>
          <Button size="lg" variant="secondary" className="flex-1 h-14 text-lg touch-none select-none" {...holdMove(1)}>
            ▶
          </Button>
        </div>
      )}

      <p className="text-xs text-muted-foreground text-center">
        🏀 Tap / click where you want the ball to land. <b>A / D</b> or the on-screen arrows to move.
      </p>
    </div>
  );
};
