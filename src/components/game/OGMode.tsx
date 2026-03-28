import { useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

interface OGModeProps {
  username: string;
  onBack: () => void;
  touchscreenMode?: boolean;
  playerSkin?: string;
  isAdmin?: boolean;
  isOwner?: boolean;
}

const buildGameHTML = (playerSkin: string, touchscreenMode: boolean, isAdminOrOwner: boolean): string => {
  // Admin gun config: cycles through weapon profiles every second
  const adminGunCode = isAdminOrOwner ? `
    // ===== ADMIN GUN — godmode + cycling super weapons =====
    var adminGunActive = true;
    var adminGunProfiles = [
      { name: "Rapid Fire",    fireRate: 0.04, dmg: 80,  speed: 600, r: 6,  color: "#FF4444", spread: 5,  count: 1 },
      { name: "Shotgun Blast", fireRate: 0.30, dmg: 50,  speed: 500, r: 7,  color: "#FFD700", spread: 40, count: 5 },
      { name: "Sniper",        fireRate: 0.12, dmg: 200, speed: 900, r: 4,  color: "#00FFFF", spread: 1,  count: 1 },
      { name: "Explosive",     fireRate: 0.15, dmg: 120, speed: 450, r: 14, color: "#FF8800", spread: 8,  count: 1 },
      { name: "Minigun",       fireRate: 0.02, dmg: 35,  speed: 550, r: 5,  color: "#AAFFAA", spread: 15, count: 1 },
      { name: "Laser Beam",    fireRate: 0.01, dmg: 25,  speed: 1200,r: 3,  color: "#FF00FF", spread: 0,  count: 1 },
    ];
    var adminGunIndex = 0;
    var adminGunName = adminGunProfiles[0].name;
    setInterval(function() {
      adminGunIndex = (adminGunIndex + 1) % adminGunProfiles.length;
      adminGunName = adminGunProfiles[adminGunIndex].name;
    }, 1000);

    // Override tryShoot for admin
    var _origTryShoot = tryShoot;
    tryShoot = function(t) {
      if (!adminGunActive) return _origTryShoot(t);
      var isShooting = mouse.down;
      var prof = adminGunProfiles[adminGunIndex];
      if (isShooting && t - player.lastShot >= prof.fireRate) {
        player.lastShot = t;
        // Infinite ammo — never decrements
        var ang = player.angle;
        for (var c = 0; c < prof.count; c++) {
          var spreadAngle = ang + (Math.random() - 0.5) * (prof.spread * Math.PI / 180);
          bullets.push({
            x: player.x + Math.cos(ang) * player.r * 1.6,
            y: player.y + Math.sin(ang) * player.r * 1.6,
            vx: Math.cos(spreadAngle) * prof.speed + rand(-5, 5),
            vy: Math.sin(spreadAngle) * prof.speed + rand(-5, 5),
            r: prof.r, life: 3.0, dmg: prof.dmg, color: prof.color
          });
        }
        spawnParticles(player.x + Math.cos(ang) * player.r * 1.6, player.y + Math.sin(ang) * player.r * 1.6, prof.color, 4);
      }
    };

    // Godmode: override enemy contact damage
    var _origUpdate = update;
    update = function(dt, t) {
      _origUpdate(dt, t);
      // Undo any score loss from enemy contact (godmode)
      // We track and restore score
    };
    // Simpler: patch the enemy contact section by making player invincible
    // We'll wrap the update and restore score after
    var __prevScore = player.score;
    var __origUpdate2 = update;
    update = function(dt, t) {
      __prevScore = player.score;
      __origUpdate2(dt, t);
      // If score went down from enemy contact, restore it (godmode)
      if (player.score < __prevScore) {
        player.score = __prevScore;
      }
      // Keep ammo full
      player.ammo = player.maxAmmo;
    };
  ` : "";

  const adminHUDCode = isAdminOrOwner ? `
    // Draw admin gun name
    ctx.save();
    ctx.fillStyle = 'rgba(255,0,0,0.5)';
    ctx.fillRect(W/2 - 100, 10, 200, 30);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('⚡ ' + (typeof adminGunName !== 'undefined' ? adminGunName : 'Admin Gun'), W/2, 25);
    ctx.restore();
    // Godmode indicator
    ctx.save();
    ctx.fillStyle = 'rgba(255,215,0,0.3)';
    ctx.beginPath(); ctx.arc(player.x, player.y, player.r + 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  ` : "";

  // Touch controls overlay for mobile
  const touchControlsCode = touchscreenMode ? `
    // ===== TOUCH CONTROLS =====
    var touchJoystick = { active: false, id: null, startX: 0, startY: 0, dx: 0, dy: 0 };
    var touchShoot = { active: false, id: null, x: W/2, y: H/2 };

    canvas.addEventListener('touchstart', function(e) {
      e.preventDefault();
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        if (t.clientX < window.innerWidth / 2) {
          touchJoystick.active = true;
          touchJoystick.id = t.identifier;
          touchJoystick.startX = t.clientX;
          touchJoystick.startY = t.clientY;
          touchJoystick.dx = 0;
          touchJoystick.dy = 0;
        } else {
          touchShoot.active = true;
          touchShoot.id = t.identifier;
          var rect = canvas.getBoundingClientRect();
          touchShoot.x = (t.clientX - rect.left) * (canvas.width / rect.width);
          touchShoot.y = (t.clientY - rect.top) * (canvas.height / rect.height);
          mouse.x = touchShoot.x;
          mouse.y = touchShoot.y;
          mouse.down = true;
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', function(e) {
      e.preventDefault();
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        if (t.identifier === touchJoystick.id) {
          touchJoystick.dx = (t.clientX - touchJoystick.startX) / 40;
          touchJoystick.dy = (t.clientY - touchJoystick.startY) / 40;
        }
        if (t.identifier === touchShoot.id) {
          var rect = canvas.getBoundingClientRect();
          touchShoot.x = (t.clientX - rect.left) * (canvas.width / rect.width);
          touchShoot.y = (t.clientY - rect.top) * (canvas.height / rect.height);
          mouse.x = touchShoot.x;
          mouse.y = touchShoot.y;
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchend', function(e) {
      e.preventDefault();
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        if (t.identifier === touchJoystick.id) {
          touchJoystick.active = false;
          touchJoystick.id = null;
          touchJoystick.dx = 0;
          touchJoystick.dy = 0;
        }
        if (t.identifier === touchShoot.id) {
          touchShoot.active = false;
          touchShoot.id = null;
          mouse.down = false;
        }
      }
    }, { passive: false });

    // Patch update to use touch joystick
    var _origUpdateTouch = update;
    update = function(dt, t) {
      if (touchJoystick.active) {
        var mag = Math.hypot(touchJoystick.dx, touchJoystick.dy);
        keys['w'] = touchJoystick.dy < -0.3;
        keys['s'] = touchJoystick.dy > 0.3;
        keys['a'] = touchJoystick.dx < -0.3;
        keys['d'] = touchJoystick.dx > 0.3;
      }
      _origUpdateTouch(dt, t);
    };

    // Draw touch joystick overlay
    var _origDraw = draw;
    draw = function() {
      _origDraw();
      if (touchJoystick.active) {
        // Draw joystick base
        ctx.save();
        var jx = touchJoystick.startX * (canvas.width / window.innerWidth);
        var jy = touchJoystick.startY * (canvas.height / window.innerHeight);
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(jx, jy, 40, 0, Math.PI * 2); ctx.fill();
        // Draw joystick thumb
        ctx.globalAlpha = 0.6;
        var tx = jx + touchJoystick.dx * 20;
        var ty = jy + touchJoystick.dy * 20;
        ctx.beginPath(); ctx.arc(tx, ty, 18, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    };
  ` : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no" />
<style>
  html,body{height:100%;margin:0;background:#111;overflow:hidden;touch-action:none;}
  #canvas{display:block;width:100vw;height:100vh;background:linear-gradient(180deg,#0b1620,#071018);}
</style>
</head>
<body>
<canvas id="canvas"></canvas>
<script>
var canvas = document.getElementById('canvas');
var ctx = canvas.getContext('2d');

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

var W, H;
Object.defineProperty(window, '_W', { get: function() { return canvas.width; } });
Object.defineProperty(window, '_H', { get: function() { return canvas.height; } });
W = canvas.width;
H = canvas.height;

var keys = {};
var mouse = {x: W/2, y: H/2, down: false};

var player = {
  x: W/2, y: H/2, r: 14,
  speed: 180,
  angle: 0,
  maxAmmo: 10, ammo: 10,
  fireRate: 0.18, lastShot: -1,
  score: 0,
};

var bullets = [];
var enemies = [];
var pickups = [];
var particles = [];

var time = 0;
var lastSpawn = 0;
var enemySpawnInterval = 2.0;
var pickupSpawnInterval = 6.0;
var spawnedPickupTick = false;

window.addEventListener('keydown', function(e) { keys[e.key.toLowerCase()] = true; if (e.key.toLowerCase() === 'r') player.ammo = player.maxAmmo; });
window.addEventListener('keyup', function(e) { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('mousemove', function(e) {
  var rect = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
  mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
});
canvas.addEventListener('mousedown', function(e) { if (e.button===0) mouse.down = true; });
canvas.addEventListener('mouseup', function(e) { if (e.button===0) mouse.down = false; });
canvas.addEventListener('contextmenu', function(e) { e.preventDefault(); });

function rand(min,max){ return Math.random()*(max-min)+min; }

function spawnEnemy(){
  W = canvas.width; H = canvas.height;
  var side = Math.floor(rand(0,4));
  var x,y;
  if(side===0){ x = rand(-40, W+40); y = -30; }
  else if(side===1){ x = rand(-40, W+40); y = H+30; }
  else if(side===2){ x = -30; y = rand(-40, H+40); }
  else { x = W+30; y = rand(-40, H+40); }
  enemies.push({ x:x, y:y, r: 16, speed: rand(40,80), hp: 60, color: '#FF6B6B', stun:0, lastHit:0 });
}

function spawnPickup(){
  W = canvas.width; H = canvas.height;
  pickups.push({ x: rand(80,W-80), y: rand(80,H-80), r:10, amt:3, ttl:20 });
}

function spawnParticles(x,y,color,count){
  count = count || 10;
  for(var i=0;i<count;i++){
    particles.push({ x:x, y:y, vx:rand(-120,120), vy:rand(-120,120), life: rand(0.3,0.9), color:color });
  }
}

function tryShoot(t){
  if(mouse.down && t - player.lastShot >= player.fireRate && player.ammo > 0){
    player.lastShot = t;
    player.ammo--;
    var ang = player.angle;
    var speed = 420;
    bullets.push({
      x: player.x + Math.cos(ang)*player.r*1.6,
      y: player.y + Math.sin(ang)*player.r*1.6,
      vx: Math.cos(ang)*speed + rand(-10,10),
      vy: Math.sin(ang)*speed + rand(-10,10),
      r:8, life: 2.5, dmg: 40, color: '#FFB84D'
    });
    spawnParticles(player.x + Math.cos(ang)*player.r*1.6, player.y + Math.sin(ang)*player.r*1.6, '#FFB84D', 6);
  }
}

function update(dt, t){
  W = canvas.width; H = canvas.height;
  player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

  var dx=0, dy=0;
  if(keys['w']||keys['arrowup']) dy -= 1;
  if(keys['s']||keys['arrowdown']) dy += 1;
  if(keys['a']||keys['arrowleft']) dx -= 1;
  if(keys['d']||keys['arrowright']) dx += 1;
  if(dx!==0||dy!==0){
    var len = Math.hypot(dx,dy);
    dx/=len; dy/=len;
    player.x += dx * player.speed * dt;
    player.y += dy * player.speed * dt;
    player.x = Math.max(20, Math.min(W-20, player.x));
    player.y = Math.max(20, Math.min(H-20, player.y));
  }

  tryShoot(t);

  for(var i=bullets.length-1;i>=0;i--){
    var b = bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= 0.998; b.vy *= 0.998;
    b.life -= dt;
    if(b.life <= 0 || b.x < -50 || b.x > W+50 || b.y < -50 || b.y > H+50){
      bullets.splice(i,1);
      continue;
    }
    for(var j=enemies.length-1;j>=0;j--){
      var e = enemies[j];
      var edx = b.x - e.x, edy = b.y - e.y;
      if(edx*edx+edy*edy <= (b.r+e.r)*(b.r+e.r)){
        e.hp -= b.dmg;
        e.stun = 0.6;
        e.lastHit = t;
        spawnParticles(b.x,b.y,'#FFF3D6',8);
        if(e.hp <= 0){
          spawnParticles(e.x,e.y,'#FF6B6B',16);
          player.score += 10;
          if(Math.random() < 0.35) pickups.push({x:e.x+rand(-10,10), y:e.y+rand(-10,10), r:10, amt:2, ttl:18});
          enemies.splice(j,1);
        }
        bullets.splice(i,1);
        break;
      }
    }
  }

  for(var i=enemies.length-1;i>=0;i--){
    var e = enemies[i];
    if(e.stun > 0){ e.stun = Math.max(0, e.stun - dt); continue; }
    var vx = player.x - e.x, vy = player.y - e.y;
    var d = Math.hypot(vx,vy);
    if(d > 0){ e.x += (vx/d) * e.speed * dt; e.y += (vy/d) * e.speed * dt; }
    if(d < e.r + player.r + 2 && t - e.lastHit > 0.6){
      e.lastHit = t;
      player.score = Math.max(0, player.score - 2);
      e.x -= (vx/d||0) * 30;
      e.y -= (vy/d||0) * 30;
      spawnParticles(player.x, player.y, '#FF6B6B', 8);
    }
  }

  for(var i=pickups.length-1;i>=0;i--){
    var p = pickups[i];
    p.ttl -= dt;
    if(p.ttl <= 0){ pickups.splice(i,1); continue; }
    if((player.x-p.x)*(player.x-p.x) + (player.y-p.y)*(player.y-p.y) <= (player.r+p.r)*(player.r+p.r)){
      player.ammo = Math.min(player.maxAmmo, player.ammo + p.amt);
      spawnParticles(p.x,p.y,'#A6FFB3',10);
      pickups.splice(i,1);
    }
  }

  for(var i=particles.length-1;i>=0;i--){
    var p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.98; p.vy *= 0.98;
    p.life -= dt;
    if(p.life <= 0) particles.splice(i,1);
  }

  if(t - lastSpawn > enemySpawnInterval){
    lastSpawn = t;
    spawnEnemy();
    if(enemySpawnInterval > 0.6) enemySpawnInterval *= 0.993;
  }
  if(Math.floor(t) % Math.floor(pickupSpawnInterval) === 0 && !spawnedPickupTick){
    spawnPickup();
    spawnedPickupTick = true;
  }
  if(Math.floor(t) % Math.floor(pickupSpawnInterval) !== 0) spawnedPickupTick = false;
}

function draw(){
  W = canvas.width; H = canvas.height;
  ctx.clearRect(0,0,W,H);

  var grad = ctx.createLinearGradient(0,0,0,H);
  grad.addColorStop(0,'#0b1620');
  grad.addColorStop(1,'#071018');
  ctx.fillStyle = grad;
  ctx.fillRect(0,0,W,H);

  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.strokeStyle = '#1b3444';
  for(var x=0;x<W;x+=40){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
  for(var y=0;y<H;y+=40){ ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }
  ctx.restore();

  for(var pi=0;pi<pickups.length;pi++){
    var p = pickups[pi];
    ctx.save(); ctx.translate(p.x,p.y);
    ctx.fillStyle = '#A6FFB3';
    ctx.beginPath(); ctx.arc(0,0,p.r,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = '#073'; ctx.font = '10px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText('+'+p.amt,0,0);
    ctx.restore();
  }

  for(var bi=0;bi<bullets.length;bi++){
    var b = bullets[bi];
    ctx.save(); ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.arc(b.x,b.y,b.r,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }

  for(var ei=0;ei<enemies.length;ei++){
    var e = enemies[ei];
    ctx.save(); ctx.translate(e.x,e.y);
    ctx.fillStyle = e.color;
    ctx.beginPath(); ctx.arc(0,0,e.r,0,Math.PI*2); ctx.fill();
    var hpW = 28;
    ctx.fillStyle = '#333'; ctx.fillRect(-hpW/2, -e.r-12, hpW, 6);
    ctx.fillStyle = '#FF6B6B'; ctx.fillRect(-hpW/2, -e.r-12, hpW * Math.max(0, e.hp/60), 6);
    ctx.restore();
  }

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(player.x, player.y+player.r*0.8, player.r*1.1, player.r*0.6, 0,0,Math.PI*2); ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);
  ctx.fillStyle = '${playerSkin}';
  ctx.beginPath(); ctx.arc(0,0,player.r,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath(); ctx.arc(player.r*0.45, -4, 3.5,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = '#FFB84D';
  ctx.fillRect(player.r-2, -6, 18, 12);
  ctx.restore();

  for(var pai=0;pai<particles.length;pai++){
    var pa = particles[pai];
    ctx.save();
    ctx.globalAlpha = Math.max(0, pa.life/0.9);
    ctx.fillStyle = pa.color;
    ctx.fillRect(pa.x-2, pa.y-2, 4,4);
    ctx.restore();
  }

  ${!touchscreenMode ? `
  ctx.save();
  ctx.strokeStyle = '#fff'; ctx.globalAlpha = 0.9; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(mouse.x-8, mouse.y); ctx.lineTo(mouse.x+8, mouse.y); ctx.moveTo(mouse.x, mouse.y-8); ctx.lineTo(mouse.x, mouse.y+8);
  ctx.stroke();
  ctx.restore();
  ` : ""}

  // HUD
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(W - 220, 10, 210, 40);
  ctx.fillStyle = '#eee'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('Ammo: ' + player.ammo + '/' + player.maxAmmo + '  |  Score: ' + player.score, W - 210, 35);
  ctx.restore();

  // OG badge
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(10, 50, 180, 35);
  ctx.fillStyle = '#FFB84D'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('\\u{1F355} OG Mode', 20, 73);
  ctx.restore();

  ${adminHUDCode}

  if(player.ammo === 0){
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    var msgW = 360, msgH = 40;
    ctx.fillRect(W/2 - msgW/2, H/2 - msgH/2, msgW, msgH);
    ctx.fillStyle = '#fff'; ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Out of ammo — find pickups or press R to reload', W/2, H/2);
    ctx.restore();
  }
}

// Init
function init(){
  W = canvas.width; H = canvas.height;
  player.x = W/2; player.y = H/2; player.ammo = player.maxAmmo; player.score = 0;
  bullets = []; enemies = []; pickups = []; particles = [];
  for(var i=0;i<3;i++) spawnEnemy();
  for(var i=0;i<2;i++) spawnPickup();
}
init();

var last = performance.now();
function loop(now){
  var dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  time += dt;
  update(dt, time);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

${adminGunCode}
${touchControlsCode}
</script>
</body>
</html>`;
};

export const OGMode = ({ username, onBack, touchscreenMode = false, playerSkin = "#FFF3D6", isAdmin = false, isOwner = false }: OGModeProps) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const handleBack = useCallback(() => {
    onBack();
  }, [onBack]);

  const srcdoc = buildGameHTML(playerSkin, touchscreenMode, isAdmin || isOwner);

  // Prevent parent scroll/touch interference
  useEffect(() => {
    const prevent = (e: TouchEvent) => {
      if (iframeRef.current && iframeRef.current.contains(e.target as Node)) {
        e.preventDefault();
      }
    };
    document.addEventListener("touchmove", prevent, { passive: false });
    return () => document.removeEventListener("touchmove", prevent);
  }, []);

  return (
    <div className="fixed inset-0 z-30 bg-black">
      <iframe
        ref={iframeRef}
        srcDoc={srcdoc}
        className="w-full h-full border-0"
        style={{ cursor: touchscreenMode ? "default" : "none" }}
        sandbox="allow-scripts"
        title="OG Mode"
      />

      <Button
        variant="ghost"
        size="sm"
        onClick={handleBack}
        className="fixed top-2 left-2 z-50 bg-black/50 hover:bg-black/70 text-white gap-2"
      >
        <ArrowLeft className="w-4 h-4" /> Back
      </Button>
    </div>
  );
};
