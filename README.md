# foodfps

take this code "<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Food FPS (Top-down prototype)</title>
<style>
  :root{--bg:#111;--panel:#161616;--accent:#FFB84D;--danger:#FF6B6B;--muted:#9aa;}
  html,body{height:100%;margin:0;background:var(--bg);color:#eee;font-family:Inter,system-ui,Segoe UI,Roboto,Arial;}
  #ui{position:fixed;left:12px;top:12px;background:rgba(0,0,0,0.4);padding:8px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.04)}
  #canvas{display:block;margin:0 auto;background:linear-gradient(180deg,#0b1620,#071018);box-shadow:0 6px 30px rgba(0,0,0,0.6);border-radius:6px}
  button, .hint{background:transparent;border:1px solid rgba(255,255,255,0.06);color:var(--muted);padding:6px 8px;border-radius:6px}
  .bar{display:inline-block;margin-left:8px;color:var(--accent);font-weight:600}
  #hud{position:fixed;right:12px;top:12px;background:rgba(0,0,0,0.35);padding:8px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.04)}
  #centerMsg{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);color:#fff;pointer-events:none;font-size:20px}
  small{color:var(--muted)}
</style>
</head>
<body>
<div id="ui">
  <div><strong>Food FPS Prototype</strong> <small>top-down</small></div>
  <div style="margin-top:6px"><span class="hint">WASD</span> move · <span class="hint">Mouse</span> aim · <span class="hint">LMB</span> shoot · <span class="hint">R</span> reload</div>
</div>
<div id="hud">
  Ammo: <span id="ammo" class="bar">0</span> &nbsp;|&nbsp; Score: <span id="score" class="bar">0</span>
</div>
<canvas id="canvas" width="960" height="640"></canvas>
<div id="centerMsg"></div>

<script>
// ==== Original game code up here ====
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const uiAmmo = document.getElementById('ammo');
const uiScore = document.getElementById('score');
const centerMsg = document.getElementById('centerMsg');
let keys = {};
let mouse = {x: W/2, y: H/2, down:false};
const player = { x: W/2, y: H/2, r: 14, speed: 180, angle: 0, maxAmmo: 10, ammo: 10, fireRate: 0.18, lastShot: -1, score: 0 };
let bullets = [], enemies = [], pickups = [], particles = [];
let time = 0, lastSpawn = 0, enemySpawnInterval = 2.0, pickupSpawnInterval = 6.0;
function rand(min,max){ return Math.random()*(max-min)+min; }
function spawnEnemy(){ const side=Math.floor(rand(0,4));let x,y;if(side===0){x=rand(-40,W+40);y=-30;}else if(side===1){x=rand(-40,W+40);y=H+30;}else if(side===2){x=-30;y=rand(-40,H+40);}else{x=W+30;y=rand(-40,H+40);}enemies.push({x,y,r:16,speed:rand(40,80),hp:60,color:'#FF6B6B',stun:0,lastHit:0});}
function spawnPickup(){ pickups.push({x:rand(80,W-80),y:rand(80,H-80),r:10,amt:3,ttl:20}); }
function spawnParticles(x,y,color,count=10){ for(let i=0;i<count;i++){ particles.push({x,y,vx:rand(-120,120),vy:rand(-120,120),life:rand(0.3,0.9),color}); } }
function tryShoot(t){ if(mouse.down&&t-player.lastShot>=player.fireRate&&player.ammo>0){player.lastShot=t;player.ammo--;const ang=player.angle;const speed=420;bullets.push({x:player.x+Math.cos(ang)*player.r*1.6,y:player.y+Math.sin(ang)*player.r*1.6,vx:Math.cos(ang)*speed+rand(-10,10),vy:Math.sin(ang)*speed+rand(-10,10),r:8,life:2.5,dmg:40,color:'#FFB84D'});spawnParticles(player.x+Math.cos(ang)*player.r*1.6,player.y+Math.sin(ang)*player.r*1.6,'#FFB84D',6);} }

window.addEventListener('keydown', e=>{keys[e.key.toLowerCase()]=true;if(e.key.toLowerCase()==='r')player.ammo=player.maxAmmo;});
window.addEventListener('keyup', e=>{keys[e.key.toLowerCase()]=false;});
canvas.addEventListener('mousemove', e=>{const rect=canvas.getBoundingClientRect();mouse.x=(e.clientX-rect.left)*(canvas.width/rect.width);mouse.y=(e.clientY-rect.top)*(canvas.height/rect.height);});
canvas.addEventListener('mousedown', e=>{if(e.button===0)mouse.down=true;});
canvas.addEventListener('mouseup', e=>{if(e.button===0)mouse.down=false;});
canvas.addEventListener('contextmenu', e=>e.preventDefault());

let last=performance.now(),spawnedPickupTick=false;
function loop(now){const dt=Math.min(0.033,(now-last)/1000);last=now;time+=dt;update(dt,time);draw();requestAnimationFrame(loop);}requestAnimationFrame(loop);

function update(dt,t){
  player.angle=Math.atan2(mouse.y-player.y,mouse.x-player.x);
  let dx=0,dy=0;if(keys['w']||keys['arrowup'])dy-=1;if(keys['s']||keys['arrowdown'])dy+=1;if(keys['a']||keys['arrowleft'])dx-=1;if(keys['d']||keys['arrowright'])dx+=1;
  if(dx!==0||dy!==0){const len=Math.hypot(dx,dy);dx/=len;dy/=len;player.x+=dx*player.speed*dt;player.y+=dy*player.speed*dt;player.x=Math.max(20,Math.min(W-20,player.x));player.y=Math.max(20,Math.min(H-20,player.y));}
  tryShoot(t);
  for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.x+=b.vx*dt;b.y+=b.vy*dt;b.vx*=0.998;b.vy*=0.998;b.life-=dt;if(b.life<=0||b.x<-50||b.x>W+50||b.y<-50||b.y>H+50){bullets.splice(i,1);continue;}
    for(let j=enemies.length-1;j>=0;j--){const e=enemies[j];const dx=b.x-e.x,dy=b.y-e.y;if(dx*dx+dy*dy<=(b.r+e.r)*(b.r+e.r)){e.hp-=b.dmg;e.stun=0.6;e.lastHit=t;spawnParticles(b.x,b.y,'#FFF3D6',8);if(e.hp<=0){spawnParticles(e.x,e.y,'#FF6B6B',16);player.score+=10;if(Math.random()<0.35)pickups.push({x:e.x+rand(-10,10),y:e.y+rand(-10,10),r:10,amt:2,ttl:18});enemies.splice(j,1);}bullets.splice(i,1);break;}}}
  for(let i=enemies.length-1;i>=0;i--){const e=enemies[i];if(e.stun>0){e.stun=Math.max(0,e.stun-dt);continue;}const vx=player.x-e.x,vy=player.y-e.y,d=Math.hypot(vx,vy);if(d>0){e.x+=(vx/d)*e.speed*dt;e.y+=(vy/d)*e.speed*dt;}if(d<e.r+player.r+2&&t-e.lastHit>0.6){e.lastHit=t;player.score=Math.max(0,player.score-2);e.x-=(vx/d||0)*30;e.y-=(vy/d||0)*30;spawnParticles(player.x,player.y,'#FF6B6B',8);}}
  for(let i=pickups.length-1;i>=0;i--){const p=pickups[i];p.ttl-=dt;if(p.ttl<=0){pickups.splice(i,1);continue;}if((player.x-p.x)**2+(player.y-p.y)**2<=(player.r+p.r)**2){player.ammo=Math.min(player.maxAmmo,player.ammo+p.amt);spawnParticles(p.x,p.y,'#A6FFB3',10);pickups.splice(i,1);}}
  for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=0.98;p.vy*=0.98;p.life-=dt;if(p.life<=0)particles.splice(i,1);}
  if(t-lastSpawn>enemySpawnInterval){lastSpawn=t;spawnEnemy();if(enemySpawnInterval>0.6)enemySpawnInterval*=0.993;}
  if(Math.floor(t)%Math.floor(pickupSpawnInterval)===0&&!spawnedPickupTick){spawnPickup();spawnedPickupTick=true;}
  if(Math.floor(t)%Math.floor(pickupSpawnInterval)!==0)spawnedPickupTick=false;
  uiAmmo.textContent=player.ammo+'/'+player.maxAmmo;uiScore.textContent=player.score;
  if(player.ammo===0&&t%1<0.02)centerMsg.textContent='Out of ammo — find pickups or press R to reload'; else centerMsg.textContent='';
}

function draw(){
  ctx.clearRect(0,0,W,H);
  ctx.save();ctx.globalAlpha=0.06;ctx.strokeStyle='#1b3444';
  for(let x=0;x<W;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
  for(let y=0;y<H;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
  ctx.restore();
  for(const p of pickups){ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle='#A6FFB3';ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#073';ctx.font='10px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('+'+p.amt,0,0);ctx.restore();}
  for(const b of bullets){ctx.save();ctx.fillStyle=b.color;ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();ctx.restore();}
  for(const e of enemies){ctx.save();ctx.translate(e.x,e.y);ctx.fillStyle=e.color;ctx.beginPath();ctx.arc(0,0,e.r,0,Math.PI*2);ctx.fill();const hpW=28;ctx.fillStyle='#333';ctx.fillRect(-hpW/2,-e.r-12,hpW,6);ctx.fillStyle='#FF6B6B';ctx.fillRect(-hpW/2,-e.r-12,hpW*Math.max(0,e.hp/60),6);ctx.restore();}
  ctx.save();ctx.fillStyle='rgba(0,0,0,0.2)';ctx.beginPath();ctx.ellipse(player.x,player.y+player.r*0.8,player.r*1.1,player.r*0.6,0,0,Math.PI*2);ctx.fill();ctx.restore();
  ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.angle);ctx.fillStyle='#FFF3D6';ctx.beginPath();ctx.arc(0,0,player.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#2b2b2b';ctx.beginPath();ctx.arc(player.r*0.45,-4,3.5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#FFB84D';ctx.fillRect(player.r-2,-6,18,12);ctx.restore();
  for(const p of particles){ctx.save();ctx.globalAlpha=Math.max(0,p.life/0.9);ctx.fillStyle=p.color;ctx.fillRect(p.x-2,p.y-2,4,4);ctx.restore();}
  ctx.save();ctx.strokeStyle='#fff';ctx.globalAlpha=0.9;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(mouse.x-8,mouse.y);ctx.lineTo(mouse.x+8,mouse.y);ctx.moveTo(mouse.x,mouse.y-8);ctx.lineTo(mouse.x,mouse.y+8);ctx.stroke();ctx.restore();
}
function init(){player.x=W/2;player.y=H/2;player.ammo=player.maxAmmo;player.score=0;bullets=[];enemies=[];pickups=[];particles=[];for(let i=0;i<3;i++)spawnEnemy();for(let i=0;i<2;i++)spawnPickup();}
init();

// ==== Chat & Admin System ====
const chatBtn = document.createElement('button');
chatBtn.textContent = "Chat";
chatBtn.style.position = "fixed";
chatBtn.style.bottom = "12px";
chatBtn.style.left = "12px";
chatBtn.style.zIndex = "10";
document.body.appendChild(chatBtn);

const chatBox = document.createElement('div');
chatBox.style.position = "fixed";
chatBox.style.bottom = "50px";
chatBox.style.left = "12px";
chatBox.style.width = "260px";
chatBox.style.background = "rgba(0,0,0,0.6)";
chatBox.style.border = "1px solid rgba(255,255,255,0.1)";
chatBox.style.borderRadius = "8px";
chatBox.style.padding = "8px";
chatBox.style.display = "none";
chatBox.style.zIndex = "10";
chatBox.innerHTML = `
  <div id="chatLog" style="max-height:150px;overflow-y:auto;font-size:13px;color:#ddd;margin-bottom:6px;"></div>
  <input id="chatInput" type="text" placeholder="Type a message or command..." style="width:100%;border:none;border-radius:4px;padding:6px;outline:none;background:#222;color:#fff;">
`;
document.body.appendChild(chatBox);

let adminActive = false;
chatBtn.onclick = () => chatBox.style.display = chatBox.style.display === "none" ? "block" : "none";
const chatInput = document.getElementById('chatInput');
const chatLog = document.getElementById('chatLog');

function addChat(msg, color="#ccc"){
  const line = document.createElement('div');
  line.textContent = msg;
  line.style.color = color;
  chatLog.appendChild(line);
  chatLog.scrollTop = chatLog.scrollHeight;
}

chatInput.addEventListener('keydown', e => {
  if(e.key === 'Enter'){
    const text = chatInput.value.trim();
    if(!text) return;
    addChat("> " + text, "#aaa");
    handleCommand(text);
    chatInput.value = '';
  }
});

function handleCommand(cmd){
  if(cmd.startsWith("/activate auth 1082698")){
    adminActive = true;
    addChat("Admin mode activated!", "#4cff4c");
    return;
  }
  if(cmd.startsWith("/deactivate auth 1082698")){
    adminActive = false;
    addChat("Admin mode deactivated.", "#ff6b6b");
    return;
  }
  if(!adminActive){
    addChat("You: " + cmd, "#ccc");
    return;
  }

  if(cmd.startsWith("/give minigun auth 1082698")){
    player.fireRate = 0;
    player.maxAmmo = Infinity;
    player.ammo = Infinity;
    addChat("Given minigun: infinite ammo, instant fire.", "#ffb84d");
  }
  else if(cmd.startsWith("/score ")){
    const parts = cmd.split(" ");
    const value = parseInt(parts[1]);
    if(!isNaN(value) && cmd.includes("auth 1082698")){
      player.score = value;
      addChat("Score set to " + value, "#ffb84d");
    } else addChat("Invalid score command.", "#ff6b6b");
  }
  else if(cmd.startsWith("/spawn enemy")){
    const parts = cmd.split(" ");
    const count = parseInt(parts[2]);
    if(!isNaN(count) && cmd.includes("auth 1082698")){
      for(let i=0;i<count;i++) spawnEnemy();
      addChat("Spawned " + count + " enemies.", "#ffb84d");
    } else addChat("Invalid spawn command.", "#ff6b6b");
  } else {
    addChat("Unknown command.", "#ff6b6b");
  }
}
</script>
/*
  Food FPS — Top-down canvas prototype
  - Player moves with WASD, aims with mouse, shoots food projectiles with left click.
  - Ammo, reloading, simple enemies that chase the player, and ammo pickups.
  - Single-file, no external libs.
*/

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const W = canvas.width, H = canvas.height;
const uiAmmo = document.getElementById('ammo');
const uiScore = document.getElementById('score');
const centerMsg = document.getElementById('centerMsg');

let keys = {};
let mouse = {x: W/2, y: H/2, down:false};

// Player
const player = {
  x: W/2, y: H/2, r: 14,
  speed: 180, // px / sec
  angle: 0,
  maxAmmo: 10, ammo: 10,
  fireRate: 0.18, lastShot: -1,
  score: 0,
};

// Game objects
let bullets = [];
let enemies = [];
let pickups = [];
let particles = [];

let time = 0;
let lastSpawn = 0;
let enemySpawnInterval = 2.0;
let pickupSpawnInterval = 6.0;

// Controls
window.addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; if (e.key.toLowerCase() === 'r') player.ammo = player.maxAmmo; });
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('mousemove', e => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
  mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
});
canvas.addEventListener('mousedown', e => { if (e.button===0) mouse.down = true; });
canvas.addEventListener('mouseup', e => { if (e.button===0) mouse.down = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());

// Utilities
function rand(min,max){ return Math.random()*(max-min)+min; }
function dist(a,b){ const dx=a.x-b.x, dy=a.y-b.y; return Math.hypot(dx,dy); }
function spawnEnemy(){
  // spawn at edge
  const side = Math.floor(rand(0,4));
  let x,y;
  if(side===0){ x = rand(-40, W+40); y = -30; }
  else if(side===1){ x = rand(-40, W+40); y = H+30; }
  else if(side===2){ x = -30; y = rand(-40, H+40); }
  else { x = W+30; y = rand(-40, H+40); }
  enemies.push({
    x, y, r: 16, speed: rand(40,80), hp: 60, color: '#FF6B6B', stun:0, lastHit:0
  });
}
function spawnPickup(){
  pickups.push({ x: rand(80,W-80), y: rand(80,H-80), r:10, amt:3, ttl:20 });
}
function spawnParticles(x,y,color,count=10){
  for(let i=0;i<count;i++){
    particles.push({
      x,y, vx:rand(-120,120), vy:rand(-120,120), life: rand(0.3,0.9), color
    });
  }
}

// Shooting
function tryShoot(t){
  if(mouse.down && t - player.lastShot >= player.fireRate && player.ammo > 0){
    player.lastShot = t;
    player.ammo--;
    const ang = player.angle;
    const speed = 420;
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

// Main update
let last = performance.now();
function loop(now){
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  time += dt;
  update(dt, time);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Update logic
function update(dt, t){
  // Player angle
  player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

  // Movement
  let dx=0, dy=0;
  if(keys['w']||keys['arrowup']) dy -= 1;
  if(keys['s']||keys['arrowdown']) dy += 1;
  if(keys['a']||keys['arrowleft']) dx -= 1;
  if(keys['d']||keys['arrowright']) dx += 1;
  if(dx!==0||dy!==0){
    const len = Math.hypot(dx,dy);
    dx/=len; dy/=len;
    player.x += dx * player.speed * dt;
    player.y += dy * player.speed * dt;
    player.x = Math.max(20, Math.min(W-20, player.x));
    player.y = Math.max(20, Math.min(H-20, player.y));
  }

  // Shooting
  tryShoot(t);

  // Bullets update
  for(let i=bullets.length-1;i>=0;i--){
    const b = bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= 0.998; b.vy *= 0.998;
    b.life -= dt;
    if(b.life <= 0 || b.x < -50 || b.x > W+50 || b.y < -50 || b.y > H+50){
      bullets.splice(i,1);
      continue;
    }
    // Bullet collisions with enemies
    for(let j=enemies.length-1;j>=0;j--){
      const e = enemies[j];
      const dx = b.x - e.x, dy = b.y - e.y;
      if(dx*dx+dy*dy <= (b.r+e.r)*(b.r+e.r)){
        e.hp -= b.dmg;
        e.stun = 0.6;
        e.lastHit = t;
        spawnParticles(b.x,b.y,'#FFF3D6',8);
        // small chance to spawn pickup on kill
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

  // Enemies update
  for(let i=enemies.length-1;i>=0;i--){
    const e = enemies[i];
    if(e.stun > 0){
      e.stun = Math.max(0, e.stun - dt);
      continue;
    }
    // chase
    const vx = player.x - e.x, vy = player.y - e.y;
    const d = Math.hypot(vx,vy);
    if(d > 0){
      e.x += (vx/d) * e.speed * dt;
      e.y += (vy/d) * e.speed * dt;
    }
    // contact damage
    if(d < e.r + player.r + 2 && t - e.lastHit > 0.6){
      e.lastHit = t;
      // simulated "player damage": we penalize score and push enemy away
      player.score = Math.max(0, player.score - 2);
      e.x -= (vx/d||0) * 30;
      e.y -= (vy/d||0) * 30;
      spawnParticles(player.x, player.y, '#FF6B6B', 8);
    }
  }

  // Pickups update and collection
  for(let i=pickups.length-1;i>=0;i--){
    const p = pickups[i];
    p.ttl -= dt;
    if(p.ttl <= 0){ pickups.splice(i,1); continue; }
    if((player.x-p.x)*(player.x-p.x) + (player.y-p.y)*(player.y-p.y) <= (player.r+p.r)*(player.r+p.r)){
      player.ammo = Math.min(player.maxAmmo, player.ammo + p.amt);
      spawnParticles(p.x,p.y,'#A6FFB3',10);
      pickups.splice(i,1);
    }
  }

  // Particles
  for(let i=particles.length-1;i>=0;i--){
    const p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.98; p.vy *= 0.98;
    p.life -= dt;
    if(p.life <= 0) particles.splice(i,1);
  }

  // Spawning
  if(t - lastSpawn > enemySpawnInterval){
    lastSpawn = t;
    spawnEnemy();
    if(enemySpawnInterval > 0.6) enemySpawnInterval *= 0.993; // slowly ramp difficulty
  }
  if(Math.floor(t) % Math.floor(pickupSpawnInterval) === 0 && !spawnedPickupTick){
    spawnPickup();
    spawnedPickupTick = true;
  }
  if(Math.floor(t) % Math.floor(pickupSpawnInterval) !== 0) spawnedPickupTick = false;

  // UI
  uiAmmo.textContent = player.ammo + '/' + player.maxAmmo;
  uiScore.textContent = player.score;

  // center messages
  if(player.ammo === 0 && t%1 < 0.02) centerMsg.textContent = 'Out of ammo — find pickups or press R to reload';
  else centerMsg.textContent = '';
}

let spawnedPickupTick = false;

// Drawing
function draw(){
  ctx.clearRect(0,0,W,H);

  // background grid
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.strokeStyle = '#1b3444';
  for(let x=0;x<W;x+=40){
    ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke();
  }
  for(let y=0;y<H;y+=40){
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke();
  }
  ctx.restore();

  // pickups
  for(const p of pickups){
    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.fillStyle = '#A6FFB3';
    ctx.beginPath(); ctx.arc(0,0,p.r,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = '#073'; ctx.font = '10px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText('+'+p.amt,0,0);
    ctx.restore();
  }

  // bullets
  for(const b of bullets){
    ctx.save();
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.arc(b.x,b.y,b.r,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }

  // enemies
  for(const e of enemies){
    ctx.save();
    ctx.translate(e.x,e.y);
    ctx.fillStyle = e.color;
    ctx.beginPath(); ctx.arc(0,0,e.r,0,Math.PI*2); ctx.fill();
    // HP bar
    const hpW = 28;
    ctx.fillStyle = '#333'; ctx.fillRect(-hpW/2, -e.r-12, hpW, 6);
    ctx.fillStyle = '#FF6B6B'; ctx.fillRect(-hpW/2, -e.r-12, hpW * Math.max(0, e.hp/60), 6);
    ctx.restore();
  }

  // player shadow
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(player.x, player.y+player.r*0.8, player.r*1.1, player.r*0.6, 0,0,Math.PI*2); ctx.fill();
  ctx.restore();

  // player body and facing
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);
  // body
  ctx.fillStyle = '#FFF3D6';
  ctx.beginPath(); ctx.arc(0,0,player.r,0,Math.PI*2); ctx.fill();
  // eye / face marker
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath(); ctx.arc(player.r*0.45, -4, 3.5,0,Math.PI*2); ctx.fill();
  // weapon (spatula / food nozzle)
  ctx.fillStyle = '#FFB84D';
  ctx.fillRect(player.r-2, -6, 18, 12);
  ctx.restore();

  // particles
  for(const p of particles){
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life/0.9);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x-2, p.y-2, 4,4);
    ctx.restore();
  }

  // crosshair
  ctx.save();
  ctx.strokeStyle = '#fff'; ctx.globalAlpha = 0.9; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(mouse.x-8, mouse.y); ctx.lineTo(mouse.x+8, mouse.y); ctx.moveTo(mouse.x, mouse.y-8); ctx.lineTo(mouse.x, mouse.y+8);
  ctx.stroke();
  ctx.restore();
}

// init
function init(){
  player.x = W/2; player.y = H/2; player.ammo = player.maxAmmo; player.score = 0;
  bullets = []; enemies = []; pickups = []; particles = [];
  // spawn a few enemies / pickups
  for(let i=0;i<3;i++) spawnEnemy();
  for(let i=0;i<2;i++) spawnPickup();
}
init();
</script>
</body>
</html>
```   " and add more guns and make a multiplayer system so you can choose to play solo or host a game when you host a game a random 5 digit number appears and people can press a button to join a game and write the code when someone writes a code the host gets a join request that says the username they chose (they choose a username each time they open the website.) also the spot where they choose the multiplayer or solo it says choose a username (also the join game button).  and can you make the website openable without internet so using Bluetooth to play togther and make a button that says play offline version (uses Bluetooth) and the website version uses internet. a new command is /? which shows every command and what it does. and add like unfair commands and stuff don't forget to not let people write commands without writing /activate auth 1082698.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://foodfps.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/8c865acc-3eef-4efd-acd0-51d1ca807984).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
