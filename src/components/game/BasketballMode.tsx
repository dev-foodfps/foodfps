import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Bot, Target, Timer, User } from "lucide-react";

interface BasketballModeProps {
  username: string;
  onBack: () => void;
  adminAbuseEvents?: any[];
  touchscreenMode?: boolean;
  playerSkin?: string;
  partyCode?: string | null;
}

type Variant = "solo" | "duel" | "freethrow";

interface Ball {
  x: number; y: number; vx: number; vy: number;
  active: boolean; scored: boolean; owner: "player" | "bot";
}
interface Hoop { x: number; y: number; w: number; }

// Self-contained basketball mode. Three variants share the same physics:
// arc the ball into a hoop. Variants only change layout and win condition.
export const BasketballMode = ({ username, onBack }: BasketballModeProps) => {
  const [variant, setVariant] = useState<Variant | null>(null);
  const [playerScore, setPlayerScore] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [gameOver, setGameOver] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({
    playerX: 200, playerY: 500, botX: 600, botY: 500,
    aimX: 400, aimY: 200, charging: false, charge: 0,
    balls: [] as Ball[],
    hoops: [] as Hoop[],
    keys: new Set<string>(),
  });

  // Reset scores when variant changes
  useEffect(() => {
    if (!variant) return;
    setPlayerScore(0); setBotScore(0); setGameOver(null);
    setTimeLeft(variant === "freethrow" ? 60 : 0);
    const W = 800, H = 600;
    const s = stateRef.current;
    s.balls = []; s.charge = 0; s.charging = false;
    if (variant === "solo") {
      s.playerX = 400; s.playerY = 500;
      s.hoops = [{ x: 400, y: 120, w: 70 }];
    } else if (variant === "duel") {
      s.playerX = 150; s.playerY = 500;
      s.botX = 650; s.botY = 500;
      s.hoops = [{ x: 100, y: 150, w: 70 }, { x: 700, y: 150, w: 70 }];
    } else {
      s.playerX = 400; s.playerY = 520;
      s.hoops = [{ x: 400, y: 140, w: 70 }];
    }
  }, [variant]);

  // Countdown for freethrow
  useEffect(() => {
    if (variant !== "freethrow" || gameOver) return;
    const t = setInterval(() => {
      setTimeLeft((v) => {
        if (v <= 1) { setGameOver(`Time! Final score: ${playerScore}`); return 0; }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [variant, gameOver, playerScore]);

  // Duel win condition
  useEffect(() => {
    if (variant !== "duel" || gameOver) return;
    if (playerScore >= 11) setGameOver(`${username} wins ${playerScore}-${botScore}!`);
    else if (botScore >= 11) setGameOver(`Bot wins ${botScore}-${playerScore}.`);
  }, [variant, playerScore, botScore, gameOver, username]);

  // Main game loop
  useEffect(() => {
    if (!variant) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width, H = canvas.height;
    const GRAV = 0.35;
    const s = stateRef.current;
    let raf = 0;
    let botCooldown = 0;

    const onKey = (e: KeyboardEvent, down: boolean) => {
      if (down) s.keys.add(e.key.toLowerCase());
      else s.keys.delete(e.key.toLowerCase());
    };
    const kd = (e: KeyboardEvent) => onKey(e, true);
    const ku = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);

    const onMove = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      s.aimX = (e.clientX - r.left) * (W / r.width);
      s.aimY = (e.clientY - r.top) * (H / r.height);
    };
    const onDown = () => { s.charging = true; s.charge = 0; };
    const onUp = () => {
      if (!s.charging) return;
      s.charging = false;
      shoot("player", s.playerX, s.playerY - 30, s.aimX, s.aimY, Math.min(s.charge, 30));
      s.charge = 0;
    };
    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);

    const shoot = (owner: "player" | "bot", x: number, y: number, tx: number, ty: number, power: number) => {
      const dx = tx - x, dy = ty - y;
      const dist = Math.max(50, Math.hypot(dx, dy));
      const speed = 8 + power * 0.4;
      s.balls.push({
        x, y,
        vx: (dx / dist) * speed,
        vy: (dy / dist) * speed - 4,
        active: true, scored: false, owner,
      });
    };

    const tick = () => {
      // Player movement
      const spd = 4;
      if (s.keys.has("a") || s.keys.has("arrowleft")) s.playerX -= spd;
      if (s.keys.has("d") || s.keys.has("arrowright")) s.playerX += spd;
      // Constrain player to their side in duel
      if (variant === "duel") {
        s.playerX = Math.max(30, Math.min(W / 2 - 30, s.playerX));
      } else if (variant === "freethrow") {
        s.playerX = 400; // locked
      } else {
        s.playerX = Math.max(30, Math.min(W - 30, s.playerX));
      }
      if (s.charging) s.charge = Math.min(s.charge + 0.6, 30);

      // Bot AI (duel only)
      if (variant === "duel" && !gameOver) {
        botCooldown--;
        if (botCooldown <= 0) {
          const hoop = s.hoops[0]; // player's hoop is left (index 0)
          shoot("bot", s.botX, s.botY - 30, hoop.x + (Math.random() - 0.5) * 20, hoop.y, 18 + Math.random() * 8);
          botCooldown = 90 + Math.floor(Math.random() * 60);
        }
        // Bot drifts
        s.botX += Math.sin(Date.now() / 800) * 1.2;
        s.botX = Math.max(W / 2 + 30, Math.min(W - 30, s.botX));
      }

      // Physics
      for (const b of s.balls) {
        if (!b.active) continue;
        b.vy += GRAV;
        b.x += b.vx; b.y += b.vy;
        // Hoop scoring: ball passes through small rim area moving downward
        for (let i = 0; i < s.hoops.length; i++) {
          const h = s.hoops[i];
          if (!b.scored && b.vy > 0 && Math.abs(b.x - h.x) < h.w / 2 - 8 && Math.abs(b.y - h.y) < 6) {
            b.scored = true;
            // Score assignment depends on variant + owner
            if (variant === "duel") {
              // Player scores by sinking the right hoop (i===1), bot scores in left hoop (i===0)
              if (b.owner === "player" && i === 1) setPlayerScore((v) => v + 1);
              else if (b.owner === "bot" && i === 0) setBotScore((v) => v + 1);
            } else {
              if (b.owner === "player") setPlayerScore((v) => v + 1);
            }
          }
        }
        if (b.y > H + 40 || b.x < -40 || b.x > W + 40) b.active = false;
      }
      s.balls = s.balls.filter((b) => b.active);

      // Draw
      ctx.fillStyle = "#1a1a2e";
      ctx.fillRect(0, 0, W, H);
      // Court floor
      ctx.fillStyle = "#7a4a1a";
      ctx.fillRect(0, H - 40, W, 40);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, H - 40); ctx.lineTo(W, H - 40); ctx.stroke();
      if (variant === "duel") {
        ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H - 40); ctx.stroke();
        ctx.setLineDash([]);
      }

      // Hoops
      for (const h of s.hoops) {
        ctx.strokeStyle = "#888"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(h.x, 0); ctx.lineTo(h.x, h.y - 20); ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.fillRect(h.x - 40, h.y - 30, 80, 8);
        ctx.strokeStyle = "#ff6b35"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(h.x - h.w / 2, h.y); ctx.lineTo(h.x + h.w / 2, h.y); ctx.stroke();
        // Net
        ctx.strokeStyle = "#ddd"; ctx.lineWidth = 1;
        for (let i = 0; i <= 6; i++) {
          const px = h.x - h.w / 2 + (h.w / 6) * i;
          ctx.beginPath(); ctx.moveTo(px, h.y); ctx.lineTo(h.x + (px - h.x) * 0.5, h.y + 25); ctx.stroke();
        }
      }

      // Player
      ctx.fillStyle = "#4ade80";
      ctx.beginPath(); ctx.arc(s.playerX, s.playerY, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "11px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(username.slice(0, 10), s.playerX, s.playerY - 25);

      // Bot
      if (variant === "duel") {
        ctx.fillStyle = "#f87171";
        ctx.beginPath(); ctx.arc(s.botX, s.botY, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.fillText("Bot", s.botX, s.botY - 25);
      }

      // Aim line + charge bar
      if (s.charging) {
        ctx.strokeStyle = "#ffeb3b"; ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(s.playerX, s.playerY - 30); ctx.lineTo(s.aimX, s.aimY); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#222"; ctx.fillRect(s.playerX - 30, s.playerY + 25, 60, 6);
        ctx.fillStyle = "#ff6b35"; ctx.fillRect(s.playerX - 30, s.playerY + 25, (s.charge / 30) * 60, 6);
      }

      // Balls
      for (const b of s.balls) {
        ctx.fillStyle = "#ff6b35";
        ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#000"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI * 2); ctx.stroke();
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
    };
  }, [variant, username, gameOver]);

  if (!variant) {
    return (
      <div className="w-full max-w-3xl space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">🏀 Basketball</h1>
          <Button variant="outline" size="sm" onClick={onBack}><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button>
        </div>
        <p className="text-sm text-muted-foreground">Pick a variant. Move with A/D, hold mouse to charge, release to shoot.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Card className="p-4 cursor-pointer hover:border-primary" onClick={() => setVariant("solo")}>
            <Target className="w-8 h-8 mb-2 text-primary" />
            <h3 className="font-bold">Solo Hoop</h3>
            <p className="text-xs text-muted-foreground">Endless, score as many as you can.</p>
          </Card>
          <Card className="p-4 cursor-pointer hover:border-primary" onClick={() => setVariant("duel")}>
            <Bot className="w-8 h-8 mb-2 text-destructive" />
            <h3 className="font-bold">1v1 vs Bot</h3>
            <p className="text-xs text-muted-foreground">First to 11 in opposing hoops.</p>
          </Card>
          <Card className="p-4 cursor-pointer hover:border-primary" onClick={() => setVariant("freethrow")}>
            <Timer className="w-8 h-8 mb-2 text-yellow-500" />
            <h3 className="font-bold">Free Throw</h3>
            <p className="text-xs text-muted-foreground">60s, max score wins.</p>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Button variant="outline" size="sm" onClick={() => setVariant(null)}><ArrowLeft className="w-4 h-4 mr-1" /> Variants</Button>
        <div className="flex items-center gap-3 text-sm font-semibold">
          <span className="flex items-center gap-1"><User className="w-4 h-4" /> {playerScore}</span>
          {variant === "duel" && <span className="flex items-center gap-1"><Bot className="w-4 h-4" /> {botScore}</span>}
          {variant === "freethrow" && <span className="flex items-center gap-1"><Timer className="w-4 h-4" /> {timeLeft}s</span>}
        </div>
        <Button variant="ghost" size="sm" onClick={onBack}>Exit</Button>
      </div>
      <div className="relative">
        <canvas ref={canvasRef} width={800} height={600} className="w-full border border-border rounded bg-black cursor-crosshair" />
        {gameOver && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70 rounded">
            <Card className="p-6 text-center space-y-3">
              <h2 className="text-2xl font-bold">{gameOver}</h2>
              <div className="flex gap-2 justify-center">
                <Button onClick={() => setVariant(variant)}>Play Again</Button>
                <Button variant="outline" onClick={() => setVariant(null)}>Variants</Button>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};
