import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { TouchControls } from "./TouchControls";

interface OGModeProps {
  username: string;
  onBack: () => void;
  touchscreenMode?: boolean;
  playerSkin?: string;
}

export const OGMode = ({ username, onBack, touchscreenMode, playerSkin = "#FFF3D6" }: OGModeProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);
  const gameStateRef = useRef<any>(null);
  const [score, setScore] = useState(0);
  const [ammo, setAmmo] = useState(10);
  const [maxAmmo] = useState(10);

  // Touch control refs
  const touchMoveRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const touchShootRef = useRef(false);
  const touchAimRef = useRef<{ x: number; y: number } | null>(null);

  const handleTouchMove = useCallback((dx: number, dy: number) => {
    touchMoveRef.current = { dx, dy };
  }, []);

  const handleTouchShoot = useCallback((shooting: boolean) => {
    touchShootRef.current = shooting;
  }, []);

  const handleTouchAim = useCallback((x: number, y: number) => {
    touchAimRef.current = { x, y };
  }, []);

  const handleReload = useCallback(() => {
    if (gameStateRef.current) {
      gameStateRef.current.player.ammo = gameStateRef.current.player.maxAmmo;
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Resize canvas to fill viewport
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const W = () => canvas.width;
    const H = () => canvas.height;

    const keys: Record<string, boolean> = {};
    const mouse = { x: W() / 2, y: H() / 2, down: false };

    const player = {
      x: W() / 2, y: H() / 2, r: 14,
      speed: 180,
      angle: 0,
      maxAmmo: 10, ammo: 10,
      fireRate: 0.18, lastShot: -1,
      score: 0,
    };

    let bullets: any[] = [];
    let enemies: any[] = [];
    let pickups: any[] = [];
    let particles: any[] = [];
    let time = 0;
    let lastSpawn = 0;
    let enemySpawnInterval = 2.0;
    const pickupSpawnInterval = 6.0;
    let spawnedPickupTick = false;

    gameStateRef.current = { player, bullets, enemies, pickups, particles };

    // Controls
    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = true;
      if (e.key.toLowerCase() === "r") player.ammo = player.maxAmmo;
    };
    const onKeyUp = (e: KeyboardEvent) => { keys[e.key.toLowerCase()] = false; };
    const onMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
      mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
    };
    const onMouseDown = (e: MouseEvent) => { if (e.button === 0) mouse.down = true; };
    const onMouseUp = (e: MouseEvent) => { if (e.button === 0) mouse.down = false; };
    const onCtxMenu = (e: Event) => e.preventDefault();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("mousedown", onMouseDown);
    canvas.addEventListener("mouseup", onMouseUp);
    canvas.addEventListener("contextmenu", onCtxMenu);

    // Utilities
    const rand = (min: number, max: number) => Math.random() * (max - min) + min;

    function spawnEnemy() {
      const side = Math.floor(rand(0, 4));
      let x: number, y: number;
      if (side === 0) { x = rand(-40, W() + 40); y = -30; }
      else if (side === 1) { x = rand(-40, W() + 40); y = H() + 30; }
      else if (side === 2) { x = -30; y = rand(-40, H() + 40); }
      else { x = W() + 30; y = rand(-40, H() + 40); }
      enemies.push({ x, y, r: 16, speed: rand(40, 80), hp: 60, color: "#FF6B6B", stun: 0, lastHit: 0 });
    }

    function spawnPickup() {
      pickups.push({ x: rand(80, W() - 80), y: rand(80, H() - 80), r: 10, amt: 3, ttl: 20 });
    }

    function spawnParticles(x: number, y: number, color: string, count = 10) {
      for (let i = 0; i < count; i++) {
        particles.push({ x, y, vx: rand(-120, 120), vy: rand(-120, 120), life: rand(0.3, 0.9), color });
      }
    }

    function tryShoot(t: number) {
      const isShooting = mouse.down || touchShootRef.current;
      if (isShooting && t - player.lastShot >= player.fireRate && player.ammo > 0) {
        player.lastShot = t;
        player.ammo--;
        const ang = player.angle;
        const speed = 420;
        bullets.push({
          x: player.x + Math.cos(ang) * player.r * 1.6,
          y: player.y + Math.sin(ang) * player.r * 1.6,
          vx: Math.cos(ang) * speed + rand(-10, 10),
          vy: Math.sin(ang) * speed + rand(-10, 10),
          r: 8, life: 2.5, dmg: 40, color: "#FFB84D"
        });
        spawnParticles(player.x + Math.cos(ang) * player.r * 1.6, player.y + Math.sin(ang) * player.r * 1.6, "#FFB84D", 6);
      }
    }

    // Init
    for (let i = 0; i < 3; i++) spawnEnemy();
    for (let i = 0; i < 2; i++) spawnPickup();

    let last = performance.now();
    function loop(now: number) {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      time += dt;

      // Touch controls integration
      if (touchscreenMode) {
        const tm = touchMoveRef.current;
        if (tm.dx !== 0 || tm.dy !== 0) {
          keys["w"] = tm.dy < -0.3;
          keys["s"] = tm.dy > 0.3;
          keys["a"] = tm.dx < -0.3;
          keys["d"] = tm.dx > 0.3;
        } else {
          keys["w"] = false; keys["s"] = false; keys["a"] = false; keys["d"] = false;
        }
        const ta = touchAimRef.current;
        if (ta) {
          mouse.x = ta.x;
          mouse.y = ta.y;
        }
      }

      // Player angle
      player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

      // Movement
      let dx = 0, dy = 0;
      if (keys["w"] || keys["arrowup"]) dy -= 1;
      if (keys["s"] || keys["arrowdown"]) dy += 1;
      if (keys["a"] || keys["arrowleft"]) dx -= 1;
      if (keys["d"] || keys["arrowright"]) dx += 1;
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        dx /= len; dy /= len;
        player.x += dx * player.speed * dt;
        player.y += dy * player.speed * dt;
        player.x = Math.max(20, Math.min(W() - 20, player.x));
        player.y = Math.max(20, Math.min(H() - 20, player.y));
      }

      tryShoot(time);

      // Bullets update
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.vx *= 0.998; b.vy *= 0.998;
        b.life -= dt;
        if (b.life <= 0 || b.x < -50 || b.x > W() + 50 || b.y < -50 || b.y > H() + 50) {
          bullets.splice(i, 1); continue;
        }
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          const edx = b.x - e.x, edy = b.y - e.y;
          if (edx * edx + edy * edy <= (b.r + e.r) * (b.r + e.r)) {
            e.hp -= b.dmg; e.stun = 0.6; e.lastHit = time;
            spawnParticles(b.x, b.y, "#FFF3D6", 8);
            if (e.hp <= 0) {
              spawnParticles(e.x, e.y, "#FF6B6B", 16);
              player.score += 10;
              if (Math.random() < 0.35) pickups.push({ x: e.x + rand(-10, 10), y: e.y + rand(-10, 10), r: 10, amt: 2, ttl: 18 });
              enemies.splice(j, 1);
            }
            bullets.splice(i, 1); break;
          }
        }
      }

      // Enemies update
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.stun > 0) { e.stun = Math.max(0, e.stun - dt); continue; }
        const vx = player.x - e.x, vy = player.y - e.y;
        const d = Math.hypot(vx, vy);
        if (d > 0) { e.x += (vx / d) * e.speed * dt; e.y += (vy / d) * e.speed * dt; }
        if (d < e.r + player.r + 2 && time - e.lastHit > 0.6) {
          e.lastHit = time;
          player.score = Math.max(0, player.score - 2);
          e.x -= (vx / d || 0) * 30; e.y -= (vy / d || 0) * 30;
          spawnParticles(player.x, player.y, "#FF6B6B", 8);
        }
      }

      // Pickups
      for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        p.ttl -= dt;
        if (p.ttl <= 0) { pickups.splice(i, 1); continue; }
        if ((player.x - p.x) ** 2 + (player.y - p.y) ** 2 <= (player.r + p.r) ** 2) {
          player.ammo = Math.min(player.maxAmmo, player.ammo + p.amt);
          spawnParticles(p.x, p.y, "#A6FFB3", 10);
          pickups.splice(i, 1);
        }
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.98; p.vy *= 0.98;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      // Spawning
      if (time - lastSpawn > enemySpawnInterval) {
        lastSpawn = time; spawnEnemy();
        if (enemySpawnInterval > 0.6) enemySpawnInterval *= 0.993;
      }
      if (Math.floor(time) % Math.floor(pickupSpawnInterval) === 0 && !spawnedPickupTick) {
        spawnPickup(); spawnedPickupTick = true;
      }
      if (Math.floor(time) % Math.floor(pickupSpawnInterval) !== 0) spawnedPickupTick = false;

      // React state updates (throttled)
      setScore(player.score);
      setAmmo(player.ammo);

      // Draw
      ctx.clearRect(0, 0, W(), H());

      // Background
      const grad = ctx.createLinearGradient(0, 0, 0, H());
      grad.addColorStop(0, "#0b1620");
      grad.addColorStop(1, "#071018");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W(), H());

      // Grid
      ctx.save();
      ctx.globalAlpha = 0.06;
      ctx.strokeStyle = "#1b3444";
      for (let x = 0; x < W(); x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H()); ctx.stroke();
      }
      for (let y = 0; y < H(); y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W(), y); ctx.stroke();
      }
      ctx.restore();

      // Pickups
      for (const p of pickups) {
        ctx.save(); ctx.translate(p.x, p.y);
        ctx.fillStyle = "#A6FFB3";
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#073"; ctx.font = "10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("+" + p.amt, 0, 0);
        ctx.restore();
      }

      // Bullets
      for (const b of bullets) {
        ctx.save(); ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Enemies
      for (const e of enemies) {
        ctx.save(); ctx.translate(e.x, e.y);
        ctx.fillStyle = e.color;
        ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill();
        const hpW = 28;
        ctx.fillStyle = "#333"; ctx.fillRect(-hpW / 2, -e.r - 12, hpW, 6);
        ctx.fillStyle = "#FF6B6B"; ctx.fillRect(-hpW / 2, -e.r - 12, hpW * Math.max(0, e.hp / 60), 6);
        ctx.restore();
      }

      // Player shadow
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      ctx.beginPath(); ctx.ellipse(player.x, player.y + player.r * 0.8, player.r * 1.1, player.r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Player
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);
      ctx.fillStyle = playerSkin;
      ctx.beginPath(); ctx.arc(0, 0, player.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2b2b2b";
      ctx.beginPath(); ctx.arc(player.r * 0.45, -4, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#FFB84D";
      ctx.fillRect(player.r - 2, -6, 18, 12);
      ctx.restore();

      // Particles
      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / 0.9);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        ctx.restore();
      }

      // Crosshair (only on desktop)
      if (!touchscreenMode) {
        ctx.save();
        ctx.strokeStyle = "#fff"; ctx.globalAlpha = 0.9; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(mouse.x - 8, mouse.y); ctx.lineTo(mouse.x + 8, mouse.y);
        ctx.moveTo(mouse.x, mouse.y - 8); ctx.lineTo(mouse.x, mouse.y + 8);
        ctx.stroke();
        ctx.restore();
      }

      // HUD
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(W() - 220, 10, 210, 40);
      ctx.fillStyle = "#eee"; ctx.font = "bold 14px sans-serif"; ctx.textAlign = "left";
      ctx.fillText(`Ammo: ${player.ammo}/${player.maxAmmo}  |  Score: ${player.score}`, W() - 210, 35);
      ctx.restore();

      // OG badge
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.fillRect(10, 10, 180, 35);
      ctx.fillStyle = "#FFB84D"; ctx.font = "bold 16px sans-serif"; ctx.textAlign = "left";
      ctx.fillText("🍕 OG Mode", 20, 33);
      ctx.restore();

      // Out of ammo message
      if (player.ammo === 0) {
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        const msgW = 360, msgH = 40;
        ctx.fillRect(W() / 2 - msgW / 2, H() / 2 - msgH / 2, msgW, msgH);
        ctx.fillStyle = "#fff"; ctx.font = "14px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("Out of ammo — find pickups or press R to reload", W() / 2, H() / 2);
        ctx.restore();
      }

      animFrameRef.current = requestAnimationFrame(loop);
    }

    animFrameRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mousedown", onMouseDown);
      canvas.removeEventListener("mouseup", onMouseUp);
      canvas.removeEventListener("contextmenu", onCtxMenu);
      window.removeEventListener("resize", resize);
    };
  }, [touchscreenMode, playerSkin]);

  return (
    <div className="fixed inset-0 z-30 bg-black">
      <canvas ref={canvasRef} className="w-full h-full block" style={{ cursor: touchscreenMode ? "default" : "none" }} />

      <Button
        variant="ghost"
        size="sm"
        onClick={onBack}
        className="fixed top-4 left-4 z-50 bg-black/50 hover:bg-black/70 text-white gap-2"
      >
        <ArrowLeft className="w-4 h-4" /> Back
      </Button>

      {touchscreenMode && (
        <TouchControls
          onMove={handleTouchMove}
          onShoot={handleTouchShoot}
          onAim={handleTouchAim}
          onReload={handleReload}
          canvasWidth={window.innerWidth}
          canvasHeight={window.innerHeight}
        />
      )}
    </div>
  );
};
