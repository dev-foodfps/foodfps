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

// Basketball mode: auto-starts in Solo so there's never a blank screen.
// Players can switch variants at any time from the top bar.
export const BasketballMode = ({ username, onBack, playerSkin }: BasketballModeProps) => {
  const [variant, setVariant] = useState<Variant>("solo");
  const [playerScore, setPlayerScore] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [gameOver, setGameOver] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({
    playerX: 400, playerY: 500, botX: 600, botY: 500,
    aimX: 400, aimY: 200, charging: false, charge: 0,
    balls: [] as Ball[],
    hoops: [] as Hoop[],
    keys: new Set<string>(),
  });

  // Reset scores/state when variant changes
  useEffect(() => {
    setPlayerScore(0); setBotScore(0); setGameOver(null);
    setTimeLeft(variant === "freethrow" ? 60 : 0);
    const W = 800;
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
    void W;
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
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width, H = canvas.height;
    const GRAV = 0.35;
    const s = stateRef.current;
    let raf = 0;
    let botCooldown = 0;
    let frame = 0;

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
    const onTouch = (e: TouchEvent) => {
      if (!e.touches[0]) return;
      const r = canvas.getBoundingClientRect();
      s.aimX = (e.touches[0].clientX - r.left) * (W / r.width);
      s.aimY = (e.touches[0].clientY - r.top) * (H / r.height);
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
    canvas.addEventListener("touchstart", (e) => { onTouch(e); onDown(); });
    canvas.addEventListener("touchmove", onTouch);
    canvas.addEventListener("touchend", onUp);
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
      frame++;
      const spd = 4;
      if (s.keys.has("a") || s.keys.has("arrowleft")) s.playerX -= spd;
      if (s.keys.has("d") || s.keys.has("arrowright")) s.playerX += spd;
      if (variant === "duel") s.playerX = Math.max(30, Math.min(W / 2 - 30, s.playerX));
      else if (variant === "freethrow") s.playerX = 400;
      else s.playerX = Math.max(30, Math.min(W - 30, s.playerX));
      if (s.charging) s.charge = Math.min(s.charge + 0.6, 30);

      if (variant === "duel" && !gameOver) {
        botCooldown--;
        if (botCooldown <= 0) {
          const hoop = s.hoops[0];
          shoot("bot", s.botX, s.botY - 30, hoop.x + (Math.random() - 0.5) * 20, hoop.y, 18 + Math.random() * 8);
          botCooldown = 90 + Math.floor(Math.random() * 60);
        }
        s.botX += Math.sin(Date.now() / 800) * 1.2;
        s.botX = Math.max(W / 2 + 30, Math.min(W - 30, s.botX));
      }

      for (const b of s.balls) {
        if (!b.active) continue;
        b.vy += GRAV;
        b.x += b.vx; b.y += b.vy;
        for (let i = 0; i < s.hoops.length; i++) {
          const h = s.hoops[i];
          if (!b.scored && b.vy > 0 && Math.abs(b.x - h.x) < h.w / 2 - 8 && Math.abs(b.y - h.y) < 6) {
            b.scored = true;
            if (variant === "duel") {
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

      // ---- Draw ----
      // Sky-to-court vertical gradient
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
      if (variant === "duel") {
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = "#fbbf24";
        ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H - 50); ctx.stroke();
        ctx.setLineDash([]);
      }

      // Hoops
      for (const h of s.hoops) {
        // Pole
        ctx.strokeStyle = "#64748b"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(h.x, 0); ctx.lineTo(h.x, h.y - 20); ctx.stroke();
        // Backboard
        const bbGrad = ctx.createLinearGradient(h.x - 45, h.y - 40, h.x + 45, h.y - 20);
        bbGrad.addColorStop(0, "#f1f5f9");
        bbGrad.addColorStop(1, "#cbd5e1");
        ctx.fillStyle = bbGrad;
        ctx.fillRect(h.x - 45, h.y - 40, 90, 12);
        ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 1;
        ctx.strokeRect(h.x - 45, h.y - 40, 90, 12);
        // Rim
        ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(h.x - h.w / 2, h.y); ctx.lineTo(h.x + h.w / 2, h.y); ctx.stroke();
        // Net
        ctx.strokeStyle = "rgba(248,250,252,0.85)"; ctx.lineWidth = 1;
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          const px = h.x - h.w / 2 + h.w * t;
          const nx = h.x - h.w / 4 + (h.w / 2) * t;
          ctx.beginPath(); ctx.moveTo(px, h.y); ctx.lineTo(nx, h.y + 28); ctx.stroke();
        }
      }

      // Player
      const skinColor = playerSkin || "#22c55e";
      ctx.shadowColor = skinColor; ctx.shadowBlur = 15;
      ctx.fillStyle = skinColor;
      ctx.beginPath(); ctx.arc(s.playerX, s.playerY, 20, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s.playerX, s.playerY, 20, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#f8fafc"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(username.slice(0, 10), s.playerX, s.playerY - 28);

      // Bot
      if (variant === "duel") {
        ctx.shadowColor = "#ef4444"; ctx.shadowBlur = 15;
        ctx.fillStyle = "#ef4444";
        ctx.beginPath(); ctx.arc(s.botX, s.botY, 20, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(s.botX, s.botY, 20, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#f8fafc"; ctx.fillText("Bot", s.botX, s.botY - 28);
      }

      // Aim + charge
      if (s.charging) {
        ctx.strokeStyle = "#facc15"; ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(s.playerX, s.playerY - 30); ctx.lineTo(s.aimX, s.aimY); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(15,23,42,0.85)"; ctx.fillRect(s.playerX - 32, s.playerY + 26, 64, 8);
        const p = s.charge / 30;
        const chargeGrad = ctx.createLinearGradient(s.playerX - 32, 0, s.playerX + 32, 0);
        chargeGrad.addColorStop(0, "#facc15");
        chargeGrad.addColorStop(1, "#ef4444");
        ctx.fillStyle = chargeGrad;
        ctx.fillRect(s.playerX - 32, s.playerY + 26, 64 * p, 8);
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

      // Empty-state hint
      if (s.balls.length === 0 && !s.charging) {
        ctx.fillStyle = "rgba(248,250,252,0.55)";
        ctx.font = "13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Move: A / D  •  Hold mouse to aim & charge, release to shoot", W / 2, 30);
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
  }, [variant, username, gameOver, playerSkin]);

  const variantBtn = (v: Variant, label: string, Icon: any) => (
    <Button
      key={v}
      size="sm"
      variant={variant === v ? "default" : "outline"}
      onClick={() => setVariant(v)}
      className="gap-1 text-xs"
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
    </Button>
  );

  return (
    <div className="w-full max-w-4xl space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Button variant="outline" size="sm" onClick={onBack} className="gap-1">
          <ArrowLeft className="w-4 h-4" /> Back
        </Button>
        <div className="flex items-center gap-1 flex-wrap">
          {variantBtn("solo", "Solo", Target)}
          {variantBtn("duel", "1v1 Bot", Bot)}
          {variantBtn("freethrow", "Free Throw", Timer)}
        </div>
        <div className="flex items-center gap-3 text-sm font-semibold px-3 py-1.5 rounded-md bg-gradient-to-r from-orange-500/20 to-amber-500/20 border border-orange-500/40">
          <span className="flex items-center gap-1 text-green-400"><User className="w-4 h-4" /> {playerScore}</span>
          {variant === "duel" && (
            <span className="flex items-center gap-1 text-red-400"><Bot className="w-4 h-4" /> {botScore}</span>
          )}
          {variant === "freethrow" && (
            <span className="flex items-center gap-1 text-yellow-400"><Timer className="w-4 h-4" /> {timeLeft}s</span>
          )}
        </div>
      </div>
      <div className="relative rounded-lg overflow-hidden border-2 border-orange-500/40 shadow-lg shadow-orange-500/20">
        <canvas
          ref={canvasRef}
          width={800}
          height={600}
          className="w-full block cursor-crosshair touch-none"
          style={{ background: "#1e293b" }}
        />
        {gameOver && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-sm">
            <Card className="p-6 text-center space-y-3 border-orange-500/50">
              <h2 className="text-2xl font-bold bg-gradient-to-r from-orange-400 to-amber-400 bg-clip-text text-transparent">
                {gameOver}
              </h2>
              <div className="flex gap-2 justify-center">
                <Button onClick={() => { setGameOver(null); setPlayerScore(0); setBotScore(0); setTimeLeft(variant === "freethrow" ? 60 : 0); }}>
                  Play Again
                </Button>
                <Button variant="outline" onClick={onBack}>Exit</Button>
              </div>
            </Card>
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground text-center">
        🏀 <b>A / D</b> to move · <b>hold mouse</b> to charge · <b>release</b> to shoot · tap variants to switch
      </p>
    </div>
  );
};
