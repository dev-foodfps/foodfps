import { useEffect, useRef, useState, useCallback } from "react";
import { tickMatchPotions, matchPotionActive, matchPotionDamage, wanderEnemy } from "@/lib/matchPotions";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Compass, Backpack } from "lucide-react";
import { supabase } from "@/features/temporary/localClient";
import { toast } from "sonner";
import rockTextureUrl from "@/assets/openworld_rock.png";
import grassTextureUrl from "@/assets/openworld_grass.png";
import dirtTextureUrl from "@/assets/openworld_dirt.png";
import barkTextureUrl from "@/assets/openworld_bark.png";
import foliageTextureUrl from "@/assets/openworld_foliage.png";
import skyTextureUrl from "@/assets/openworld_sky.png";
import waterTextureUrl from "@/assets/openworld_water.png";
import poiTextureUrl from "@/assets/openworld_poi.png";
import coinTextureUrl from "@/assets/openworld_coin.png";
import { useWallLayer } from "@/features/temporary/useTemporaryWallLayer";
import { Walls3D } from "@/components/game/Walls3D";

function loadTiledTexture(url: string, repeat: number): THREE.Texture {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(url);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 8;
  return tex;
}

function loadFlatTexture(url: string): THREE.Texture {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(url);
  tex.anisotropy = 8;
  return tex;
}

// ─────────────────────────────────────────────────────────────────────────────
// Open World Mode — Phase 1 MVP
// 1 forest biome, 5 hand-placed POIs, AABB collisions on trees & rocks,
// procedurally textured ground/skybox, minimap with fog-of-war reveal,
// Supabase persistence (open_world_progress).
//
// Self-contained: does NOT touch existing solo / 3D mode logic.
// ─────────────────────────────────────────────────────────────────────────────

interface OpenWorldModeProps {
  onTemporaryCheckpoint?: (score: number, kills: number, deaths: number) => void;
  username: string;
  onBack: () => void;
  playerSkin?: string;
}

interface POI {
  id: string;
  name: string;
  x: number;
  z: number;
  color: string;
  description: string;
}

interface Obstacle {
  x: number;
  z: number;
  radius: number;
  type: "tree" | "rock";
  height: number;
  hp?: number;        // trees only: 3 hits to break
  alive?: boolean;    // trees only
  respawnAt?: number | undefined; // performance.now() ms when tree respawns
}

const WORLD_SIZE = 200; // half-extent — total 400×400 units
const PLAYER_RADIUS = 0.5;
const EYE_HEIGHT = 1.7;
const WALK_SPEED = 6;
const SPRINT_MULT = 1.8;
const JUMP_VELOCITY = 5.0;   // m/s upward impulse
const GRAVITY = 14.0;        // m/s² downward acceleration
const POI_DISCOVER_RADIUS = 6;

// ─── New systems constants ────────────────────────────────────────────────
const TREE_MAX_HP = 3;
const TREE_RESPAWN_MS = 60_000;
const LAKE_CENTER = { x: -20, z: 90 }; // matches "south_pond" POI
const LAKE_RADIUS = 18;
const TRADER_POS = { x: 6, z: 0 };
const INTERACT_RADIUS = 3.5;
const ROD_PRICE = 50;
const WOOD_SELL_PRICE = 2;
const FISH_SELL_PRICE = 8;
const GUN_DAMAGE = 50;
const GUN_RANGE = 60;
const GUN_COOLDOWN = 0.35;

// Enemy AI / shooting
const ENEMY_SIGHT_RANGE = 35;
const ENEMY_SHOOT_RANGE = 28;
const ENEMY_SHOOT_COOLDOWN = 1.6; // seconds between enemy shots
const ENEMY_BULLET_DAMAGE = 8;
const ENEMY_BULLET_SPEED = 28; // m/s
const PLAYER_MAX_HP = 100;
const PLAYER_HIT_RADIUS = 0.55;

const FISH_KEYS = ["arrowup", "arrowdown", "arrowleft", "arrowright"] as const;
type FishKey = typeof FISH_KEYS[number];
const FISH_WINDOW_MS = 2000;
const FISH_STEPS = 4;

const POIS: POI[] = [
  { id: "spawn_clearing", name: "Spawn Clearing", x: 0, z: 0, color: "#FFD27A", description: "Where your journey begins." },
  { id: "north_obelisk", name: "North Obelisk", x: 0, z: -90, color: "#9FB7FF", description: "An ancient stone marker." },
  { id: "east_grove", name: "East Grove", x: 90, z: 10, color: "#7CD992", description: "A dense ring of old oaks." },
  { id: "south_pond", name: "South Pond", x: -20, z: 90, color: "#7AD7FF", description: "A still pool reflecting the sky." },
  { id: "west_ruins", name: "West Ruins", x: -90, z: -30, color: "#E0A8FF", description: "Crumbling walls of a forgotten outpost." },
];

// Deterministic obstacle placement so collisions are stable across reloads.
function generateObstacles(): Obstacle[] {
  const obstacles: Obstacle[] = [];
  // Simple seeded PRNG (mulberry32)
  let s = 0xC0FFEE;
  const rand = () => {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // 220 trees scattered across the world, avoiding POIs
  for (let i = 0; i < 220; i++) {
    const x = (rand() * 2 - 1) * (WORLD_SIZE - 10);
    const z = (rand() * 2 - 1) * (WORLD_SIZE - 10);
    if (POIS.some(p => Math.hypot(p.x - x, p.z - z) < 12)) continue;
  // Skip trees that would land in the lake
  if (Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z) < LAKE_RADIUS + 2) continue;
  obstacles.push({ x, z, radius: 0.7, type: "tree", height: 4 + rand() * 3, hp: TREE_MAX_HP, alive: true });
  }
  // 60 rocks
  for (let i = 0; i < 60; i++) {
    const x = (rand() * 2 - 1) * (WORLD_SIZE - 10);
    const z = (rand() * 2 - 1) * (WORLD_SIZE - 10);
    if (POIS.some(p => Math.hypot(p.x - x, p.z - z) < 8)) continue;
  if (Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z) < LAKE_RADIUS + 2) continue;
    obstacles.push({ x, z, radius: 1.0 + rand() * 0.6, type: "rock", height: 1.2 + rand() * 0.8 });
  }
  return obstacles;
}

interface Coin { id: string; x: number; z: number; collected: boolean; }

function generateCoins(): Coin[] {
  const coins: Coin[] = [];
  let s = 0xBADF00D;
  const rand = () => {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 30; i++) {
    const x = (rand() * 2 - 1) * (WORLD_SIZE - 15);
    const z = (rand() * 2 - 1) * (WORLD_SIZE - 15);
    coins.push({ id: `coin_${i}`, x, z, collected: false });
  }
  return coins;
}

// ─── Enemies ───────────────────────────────────────────────────────────────
interface Enemy {
  id: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  knockbackT: number; // seconds remaining of knockback impulse
  hitFlash: number;   // seconds of red flash remaining
  alive: boolean;
  shootCooldown: number; // seconds until next shot
}

interface EnemyBullet {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  life: number; // seconds remaining
}

function generateEnemies(): Enemy[] {
  const enemies: Enemy[] = [];
  let s = 0xE17E0001;
  const rand = () => {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 24; i++) {
    const x = (rand() * 2 - 1) * (WORLD_SIZE - 20);
    const z = (rand() * 2 - 1) * (WORLD_SIZE - 20);
    // Avoid spawning on top of spawn point
    if (Math.hypot(x, z) < 15) { i--; continue; }
    // Avoid lake
    if (Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z) < LAKE_RADIUS + 2) { i--; continue; }
    enemies.push({
      id: `e_${i}`,
      x, z,
      vx: 0, vz: 0,
      hp: 60, maxHp: 60,
      knockbackT: 0, hitFlash: 0, alive: true,
      shootCooldown: 1 + Math.random() * ENEMY_SHOOT_COOLDOWN,
    });
  }
  return enemies;
}

const MELEE_RANGE = 3.2;
const MELEE_ARC = Math.PI / 2.2; // ~82° cone
const MELEE_DAMAGE = 35;
const MELEE_KNOCKBACK = 12; // m/s impulse
const MELEE_COOLDOWN = 0.45; // seconds between swings
const MELEE_DURATION = 0.28; // seconds the swing animates


// ─── Procedural textures ────────────────────────────────────────────────────
function makeGroundTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d")!;
  // base mossy green
  ctx.fillStyle = "#3d6b3a";
  ctx.fillRect(0, 0, 512, 512);
  // noise
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 30 + Math.random() * 60;
    ctx.fillStyle = `rgba(${30 + v * 0.4},${60 + v},${30 + v * 0.3},0.5)`;
    ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  // grass blades
  for (let i = 0; i < 1500; i++) {
    ctx.strokeStyle = `rgba(${60 + Math.random() * 80},${110 + Math.random() * 80},${40},${0.4 + Math.random() * 0.4})`;
    ctx.beginPath();
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 3, y - 2 - Math.random() * 3);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(80, 80);
  tex.anisotropy = 8;
  return tex;
}

function makeBarkTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#5a3a22";
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = `rgba(${30 + Math.random() * 40},${20 + Math.random() * 20},10,${0.4 + Math.random() * 0.4})`;
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    const x = Math.random() * 128;
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (Math.random() - 0.5) * 10, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function makeRockTexture(): THREE.Texture {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(rockTextureUrl);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeGroundRockTexture(): THREE.Texture {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(rockTextureUrl);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(60, 60);
  tex.anisotropy = 8;
  return tex;
}

// ─── Scene components ──────────────────────────────────────────────────────
const Ground = ({ texture }: { texture: THREE.Texture }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
    <planeGeometry args={[WORLD_SIZE * 2, WORLD_SIZE * 2]} />
    <meshStandardMaterial map={texture} roughness={1} />
  </mesh>
);

const SkyDome = ({ texture }: { texture: THREE.Texture }) => (
  <mesh>
    <sphereGeometry args={[WORLD_SIZE * 1.8, 32, 16]} />
    <meshBasicMaterial map={texture} side={THREE.BackSide} fog={false} />
  </mesh>
);

const WorldBoundary = ({ rockTex }: { rockTex: THREE.Texture }) => {
  const wallMat = (
    <meshStandardMaterial map={rockTex} roughness={1} />
  );
  return (
    <group>
      <mesh position={[0, 3, -WORLD_SIZE]}>
        <boxGeometry args={[WORLD_SIZE * 2, 6, 1]} />
        {wallMat}
      </mesh>
      <mesh position={[0, 3, WORLD_SIZE]}>
        <boxGeometry args={[WORLD_SIZE * 2, 6, 1]} />
        {wallMat}
      </mesh>
      <mesh position={[-WORLD_SIZE, 3, 0]}>
        <boxGeometry args={[1, 6, WORLD_SIZE * 2]} />
        {wallMat}
      </mesh>
      <mesh position={[WORLD_SIZE, 3, 0]}>
        <boxGeometry args={[1, 6, WORLD_SIZE * 2]} />
        {wallMat}
      </mesh>
    </group>
  );
};

const Trees = ({ obstacles, barkTex, foliageTex, version }: { obstacles: Obstacle[]; barkTex: THREE.Texture; foliageTex: THREE.Texture; version: number }) => {
  void version;
  const trees = obstacles.filter(o => o.type === "tree" && o.alive !== false);
  return (
    <group>
      {trees.map((t, i) => (
        <group key={`t_${t.x.toFixed(2)}_${t.z.toFixed(2)}`} position={[t.x, 0, t.z]}>
          <mesh position={[0, t.height / 2, 0]} castShadow>
            <cylinderGeometry args={[t.radius * 0.6, t.radius * 0.8, t.height, 8]} />
            <meshStandardMaterial map={barkTex} roughness={1} color={(t.hp ?? TREE_MAX_HP) < TREE_MAX_HP ? "#c98a5a" : "#ffffff"} />
          </mesh>
          <mesh position={[0, t.height + 1.2, 0]} castShadow>
            <coneGeometry args={[t.radius * 3, 4, 8]} />
            <meshStandardMaterial map={foliageTex} roughness={0.9} />
          </mesh>
          <mesh position={[0, t.height + 2.6, 0]} castShadow>
            <coneGeometry args={[t.radius * 2.2, 3, 8]} />
            <meshStandardMaterial map={foliageTex} roughness={0.9} />
          </mesh>
          {(t.hp ?? TREE_MAX_HP) < TREE_MAX_HP && (
            <>
              <mesh position={[0, t.height + 4.4, 0]}>
                <planeGeometry args={[1.2, 0.14]} />
                <meshBasicMaterial color="#330000" />
              </mesh>
              <mesh
                position={[
                  -0.6 + ((t.hp ?? TREE_MAX_HP) / TREE_MAX_HP) * 0.6,
                  t.height + 4.4,
                  0.001,
                ]}
              >
                <planeGeometry args={[Math.max(0.01, ((t.hp ?? TREE_MAX_HP) / TREE_MAX_HP) * 1.2), 0.1]} />
                <meshBasicMaterial color="#22dd44" />
              </mesh>
            </>
          )}
        </group>
      ))}
    </group>
  );
};

// ─── Lake (water surface) ──────────────────────────────────────────────────
const Lake = ({ texture }: { texture: THREE.Texture }) => {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((_, dt) => {
    if (!matRef.current) return;
    const tex = matRef.current.map;
    if (tex) {
      tex.offset.x += dt * 0.02;
      tex.offset.y += dt * 0.015;
    }
  });
  // Make a tiled, scrolling water plane
  const tex = texture.clone();
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[LAKE_CENTER.x, 0.05, LAKE_CENTER.z]}
      receiveShadow
    >
      <circleGeometry args={[LAKE_RADIUS, 48]} />
      <meshStandardMaterial
        ref={matRef}
        map={tex}
        transparent
        opacity={0.85}
        color="#6fb6d8"
        roughness={0.4}
        metalness={0.2}
      />
    </mesh>
  );
};

// ─── Trader NPC ───────────────────────────────────────────────────────────
const TraderNPC = () => {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!ref.current) return;
    ref.current.position.y = 0.0 + Math.sin(performance.now() * 0.002) * 0.05;
  });
  return (
    <group ref={ref} position={[TRADER_POS.x, 0, TRADER_POS.z]}>
      {/* Body */}
      <mesh position={[0, 1.0, 0]} castShadow>
        <capsuleGeometry args={[0.4, 1.1, 6, 12]} />
        <meshStandardMaterial color="#5b3b87" roughness={0.7} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.95, 0]} castShadow>
        <sphereGeometry args={[0.32, 14, 12]} />
        <meshStandardMaterial color="#e0bfa0" roughness={0.7} />
      </mesh>
      {/* Hat */}
      <mesh position={[0, 2.28, 0]} castShadow>
        <coneGeometry args={[0.42, 0.55, 16]} />
        <meshStandardMaterial color="#3a7a3a" roughness={0.7} />
      </mesh>
      {/* Floating "!" beacon */}
      <mesh position={[0, 2.95, 0]}>
        <sphereGeometry args={[0.16, 12, 10]} />
        <meshStandardMaterial color="#ffd84d" emissive="#ffd84d" emissiveIntensity={1.2} />
      </mesh>
      <pointLight color="#ffd84d" intensity={0.7} distance={6} position={[0, 2.5, 0]} />
    </group>
  );
};

// ─── Bullet tracer (visual only — hit resolved instantly in controller) ───
interface Tracer { id: number; ax: number; az: number; bx: number; bz: number; t: number; }
const Tracers = ({ tracers, version }: { tracers: React.MutableRefObject<Tracer[]>; version: number }) => {
  void version;
  return (
    <group>
      {tracers.current.map(tr => {
        const dx = tr.bx - tr.ax;
        const dz = tr.bz - tr.az;
        const len = Math.hypot(dx, dz);
        const yaw = Math.atan2(dx, dz);
        return (
          <group key={tr.id} position={[(tr.ax + tr.bx) / 2, 1.4, (tr.az + tr.bz) / 2]} rotation={[0, yaw, 0]}>
            <mesh>
              <boxGeometry args={[0.05, 0.05, len]} />
              <meshBasicMaterial color="#fff8a6" transparent opacity={Math.max(0, tr.t)} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

// ─── Enemy bullets (visible projectiles) ──────────────────────────────────
const EnemyBullets = ({ bullets, version }: { bullets: React.MutableRefObject<EnemyBullet[]>; version: number }) => {
  void version;
  const [, setTick] = useState(0);
  useFrame(() => {
    if (bullets.current.length > 0) setTick(t => (t + 1) % 1_000_000);
  });
  return (
    <group>
      {bullets.current.map(b => (
        <mesh key={b.id} position={[b.x, 1.4, b.z]}>
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshStandardMaterial color="#ff5a2a" emissive="#ff3300" emissiveIntensity={1.5} />
        </mesh>
      ))}
    </group>
  );
};

const Rocks = ({ obstacles, rockTex }: { obstacles: Obstacle[]; rockTex: THREE.Texture }) => {
  const rocks = obstacles.filter(o => o.type === "rock");
  return (
    <group>
      {rocks.map((r, i) => (
        <mesh key={`r${i}`} position={[r.x, r.height / 2, r.z]} castShadow receiveShadow>
          <dodecahedronGeometry args={[r.radius]} />
          <meshStandardMaterial map={rockTex} roughness={1} />
        </mesh>
      ))}
    </group>
  );
};

const POIMarkers = ({ pois, discovered, poiTex }: { pois: POI[]; discovered: Set<string>; poiTex: THREE.Texture }) => (
  <group>
    {pois.map(p => (
      <group key={p.id} position={[p.x, 0, p.z]}>
        {/* Tall light beam landmark */}
        <mesh position={[0, 6, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 12, 12]} />
          <meshStandardMaterial
            color={p.color}
            emissive={p.color}
            emissiveIntensity={discovered.has(p.id) ? 0.4 : 1.2}
            transparent
            opacity={discovered.has(p.id) ? 0.5 : 0.9}
          />
        </mesh>
        {/* Stone shrine pedestal */}
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <boxGeometry args={[3.6, 0.1, 3.6]} />
          <meshStandardMaterial map={poiTex} roughness={1} />
        </mesh>
        <mesh position={[0, 0.5, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[1.2, 1.5, 0.9, 16]} />
          <meshStandardMaterial map={poiTex} roughness={1} />
        </mesh>
        {!discovered.has(p.id) && (
          <pointLight position={[0, 4, 0]} color={p.color} intensity={0.8} distance={20} />
        )}
      </group>
    ))}
  </group>
);

const Coins = ({ coins, version, coinTex }: { coins: React.MutableRefObject<Coin[]>; version: number; coinTex: THREE.Texture }) => {
  const groupRef = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    // Spin each coin around its own vertical axis (not the world origin)
    if (!groupRef.current) return;
    groupRef.current.children.forEach(child => {
      // Coins are oriented with rotation.x = PI/2, so spinning .z rotates around world Y
      child.rotation.z += dt * 1.6;
    });
  });
  void version;
  return (
    <group ref={groupRef}>
      {coins.current.filter(c => !c.collected).map(c => (
        <group key={c.id} position={[c.x, 1.1, c.z]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.4, 0.4, 0.08, 24]} />
            <meshStandardMaterial color="#d4a84a" metalness={0.6} roughness={0.45} />
          </mesh>
          {/* Face with coin art */}
          <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.4, 24]} />
            <meshStandardMaterial map={coinTex} metalness={0.4} roughness={0.5} emissive="#ffaa00" emissiveIntensity={0.15} />
          </mesh>
          <mesh position={[0, -0.045, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.4, 24]} />
            <meshStandardMaterial map={coinTex} metalness={0.4} roughness={0.5} emissive="#ffaa00" emissiveIntensity={0.15} />
          </mesh>
          <pointLight color="#ffd84d" intensity={0.4} distance={3} />
        </group>
      ))}
    </group>
  );
};



// ─── Game state ref shape ──────────────────────────────────────────────────
interface OpenWorldState {
  px: number;
  pz: number;
  yaw: number;   // radians, 0 = facing -Z
  pitch: number;
  bobPhase: number;
  keys: Record<string, boolean>;
  pointerLocked: boolean;
  meleeCooldown: number; // seconds until next swing allowed
  meleeT: number;        // remaining seconds of current swing animation
  swingStartedAt: number; // performance.now of latest swing start
  gunCooldown: number;
  prevMouseDown: boolean;
  prevE: boolean;
  prevF: boolean;
  prevT: boolean;
  prevCtrl: boolean;
  prevI: boolean;
  jumpY: number;       // current vertical offset above ground (>=0)
  jumpVy: number;      // current vertical velocity (m/s)
  prevSpace: boolean;  // edge-trigger for jump
}

// ─── Enemies renderer ─────────────────────────────────────────────────────
const Enemies = ({ enemies, version }: { enemies: React.MutableRefObject<Enemy[]>; version: number }) => {
  const groupRef = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!groupRef.current) return;
    // Subtle bob
    groupRef.current.children.forEach((child, i) => {
      const e = enemies.current[i];
      if (!e || !e.alive) return;
      child.position.y = 1 + Math.sin(performance.now() * 0.004 + i) * 0.08;
    });
  });
  void version;
  return (
    <group ref={groupRef}>
      {enemies.current.map((e) => {
        if (!e.alive) return <group key={e.id} visible={false} />;
        const flash = e.hitFlash > 0;
        return (
          <group key={e.id} position={[e.x, 1, e.z]}>
            {/* Body */}
            <mesh castShadow>
              <capsuleGeometry args={[0.45, 1.0, 6, 12]} />
              <meshStandardMaterial color={flash ? "#ff5252" : "#5a7a3a"} roughness={0.85} emissive={flash ? "#ff0000" : "#000000"} emissiveIntensity={flash ? 0.6 : 0} />
            </mesh>
            {/* Head */}
            <mesh position={[0, 0.95, 0]} castShadow>
              <sphereGeometry args={[0.32, 12, 10]} />
              <meshStandardMaterial color={flash ? "#ff7070" : "#6e8a48"} roughness={0.8} />
            </mesh>
            {/* Eyes */}
            <mesh position={[-0.12, 1.0, 0.28]}>
              <sphereGeometry args={[0.05, 6, 6]} />
              <meshStandardMaterial color="#ff0" emissive="#ff0" emissiveIntensity={1} />
            </mesh>
            <mesh position={[0.12, 1.0, 0.28]}>
              <sphereGeometry args={[0.05, 6, 6]} />
              <meshStandardMaterial color="#ff0" emissive="#ff0" emissiveIntensity={1} />
            </mesh>
            {/* HP bar */}
            <mesh position={[0, 1.6, 0]}>
              <planeGeometry args={[1, 0.1]} />
              <meshBasicMaterial color="#330000" />
            </mesh>
            <mesh position={[-0.5 + (e.hp / e.maxHp) * 0.5, 1.6, 0.001]}>
              <planeGeometry args={[Math.max(0.01, e.hp / e.maxHp), 0.08]} />
              <meshBasicMaterial color="#22dd44" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

// ─── Camera & input controller ─────────────────────────────────────────────
const PlayerController = ({
  state,
  obstacles,
  coins,
  enemies,
  bullets,
  onPositionUpdate,
  onPOIDiscover,
  onCoinPickup,
  onEnemyHit,
  onEnemyKilled,
  onSwing,
  onTreeHit,
  onShoot,
  onInteract,
  onFishStart,
  onPlayerHit,
  onTeleport,
  onReleasePointer,
  onToggleInventory,
  fishingActive,
  hasRod,
  inWater,
  paused,
}: {
  state: React.MutableRefObject<OpenWorldState>;
  obstacles: Obstacle[];
  coins: React.MutableRefObject<Coin[]>;
  enemies: React.MutableRefObject<Enemy[]>;
  bullets: React.MutableRefObject<EnemyBullet[]>;
  onPositionUpdate: (x: number, z: number) => void;
  onPOIDiscover: (poi: POI) => void;
  onCoinPickup: (coin: Coin) => void;
  onEnemyHit: () => void;
  onEnemyKilled: (e: Enemy) => void;
  onSwing: () => void;
  onTreeHit: (treeIndex: number, broken: boolean) => void;
  onShoot: (ax: number, az: number, bx: number, bz: number) => void;
  onInteract: () => void;
  onFishStart: () => void;
  onPlayerHit: (dmg: number) => void;
  onTeleport: () => void;
  onReleasePointer: () => void;
  onToggleInventory: () => void;
  fishingActive: boolean;
  hasRod: boolean;
  inWater: React.MutableRefObject<boolean>;
  paused: boolean;
}) => {
  const { camera, gl } = useThree();

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!state.current.pointerLocked) return;
      const sens: number = 0.0022;
      state.current.yaw -= e.movementX * sens;
      state.current.pitch -= e.movementY * sens;
      state.current.pitch = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, state.current.pitch));
    };
    const onLockChange = () => {
      state.current.pointerLocked = document.pointerLockElement === gl.domElement;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      state.current.keys[e.key.toLowerCase()] = true;
      // Ctrl releases pointer lock so the cursor is freed.
      if ((e.key === "Control" || e.key === "Ctrl") && document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => { state.current.keys[e.key.toLowerCase()] = false; };
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0) state.current.keys["mouse0"] = true;
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) state.current.keys["mouse0"] = false;
    };

    document.addEventListener("mousemove", onMove);
    document.addEventListener("pointerlockchange", onLockChange);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("pointerlockchange", onLockChange);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [gl, state]);

  // Resolves circle-vs-circle collision against obstacles by axis sliding.
  const resolveCollision = (newX: number, newZ: number, oldX: number, oldZ: number) => {
    let x = newX, z = newZ;
    // Try X first
    for (const o of obstacles) {
      if (o.type === "tree" && o.alive === false) continue;
      const dx = x - o.x, dz = oldZ - o.z;
      if (dx * dx + dz * dz < (o.radius + PLAYER_RADIUS) ** 2) { x = oldX; break; }
    }
    for (const o of obstacles) {
      if (o.type === "tree" && o.alive === false) continue;
      const dx = x - o.x, dz = z - o.z;
      if (dx * dx + dz * dz < (o.radius + PLAYER_RADIUS) ** 2) { z = oldZ; break; }
    }
    // Block player from walking into the lake
    {
      const dlx = x - LAKE_CENTER.x;
      const dlz = z - LAKE_CENTER.z;
      if (dlx * dlx + dlz * dlz < (LAKE_RADIUS + PLAYER_RADIUS - 0.2) ** 2) {
        // Reject this step entirely — keep old position.
        x = oldX;
        z = oldZ;
      }
    }
    // World boundary
    const lim = WORLD_SIZE - 1;
    x = Math.max(-lim, Math.min(lim, x));
    z = Math.max(-lim, Math.min(lim, z));
    return { x, z };
  };

  useFrame((_, dt) => {
    if (paused || fishingActive) return;
    const s = state.current;
    const k = s.keys;

    // Tree respawn pass (cheap; only re-enables after timer)
    {
      const now = performance.now();
      for (const o of obstacles) {
        if (o.type !== "tree") continue;
        if (o.alive === false && o.respawnAt !== undefined && now >= o.respawnAt) {
          o.alive = true;
          o.hp = TREE_MAX_HP;
          o.respawnAt = undefined;
        }
      }
    }

    const sprint = k["shift"] ? SPRINT_MULT : 1;
    const speed = WALK_SPEED * sprint * dt;

    // Forward = -Z when yaw=0
    const fwdX = -Math.sin(s.yaw);
    const fwdZ = -Math.cos(s.yaw);
    const rightX = -fwdZ;
    const rightZ = fwdX;

    let mx = 0, mz = 0;
    if (k["w"] || k["arrowup"]) { mx += fwdX; mz += fwdZ; }
    if (k["s"] || k["arrowdown"]) { mx -= fwdX; mz -= fwdZ; }
    if (k["d"] || k["arrowright"]) { mx += rightX; mz += rightZ; }
    if (k["a"] || k["arrowleft"]) { mx -= rightX; mz -= rightZ; }

    if (mx !== 0 || mz !== 0) {
      const len = Math.hypot(mx, mz);
      mx /= len; mz /= len;
      const oldX = s.px, oldZ = s.pz;
      const next = resolveCollision(s.px + mx * speed, s.pz + mz * speed, oldX, oldZ);
      s.px = next.x; s.pz = next.z;
      s.bobPhase += dt * 8 * sprint;
      onPositionUpdate(s.px, s.pz);
    }

    // ─ Jump (Space) edge-triggered; only when grounded ─
    {
      const spaceDown = !!k[" "] || !!k["space"] || !!k["spacebar"];
      if (spaceDown && !s.prevSpace && s.jumpY <= 0.0001 && s.jumpVy <= 0) {
        s.jumpVy = JUMP_VELOCITY;
      }
      s.prevSpace = spaceDown;
    }

    // Integrate vertical motion
    if (s.jumpY > 0 || s.jumpVy !== 0) {
      s.jumpVy -= GRAVITY * dt;
      s.jumpY += s.jumpVy * dt;
      if (s.jumpY <= 0) {
        s.jumpY = 0;
        s.jumpVy = 0;
      }
    }

    // Camera
    const moving = mx !== 0 || mz !== 0;
    const grounded = s.jumpY <= 0.0001;
    const bobY = (moving && grounded) ? Math.sin(s.bobPhase * 2) * 0.06 : 0;
    const bobX = (moving && grounded) ? Math.cos(s.bobPhase) * 0.04 : 0;
    camera.position.set(s.px + rightX * bobX, EYE_HEIGHT + bobY + s.jumpY, s.pz + rightZ * bobX);
    camera.rotation.order = "YXZ";
    camera.rotation.y = s.yaw;
    camera.rotation.x = s.pitch;

    // POI discovery
    for (const p of POIS) {
      if (Math.hypot(p.x - s.px, p.z - s.pz) < POI_DISCOVER_RADIUS) {
        onPOIDiscover(p);
      }
    }

    // Lake-edge detection (set ref so React UI can read it without re-rendering each frame)
    {
      const dlx = s.px - LAKE_CENTER.x;
      const dlz = s.pz - LAKE_CENTER.z;
      const distLake = Math.hypot(dlx, dlz);
      inWater.current = distLake < LAKE_RADIUS + 3 && distLake > LAKE_RADIUS - 0.5;
    }

    // Coin pickup
    for (const c of coins.current) {
      if (c.collected) continue;
      if (Math.hypot(c.x - s.px, c.z - s.pz) < 1.2) {
        c.collected = true;
        onCoinPickup(c);
      }
    }

    // Melee timers
    if (s.meleeCooldown > 0) s.meleeCooldown -= dt;
    if (s.meleeT > 0) s.meleeT -= dt;
    if (s.gunCooldown > 0) s.gunCooldown -= dt;

    // ─ Interact (E) edge-triggered ─
    {
      const eDown = !!k["e"];
      if (eDown && !s.prevE) {
        // Trader range?
        if (Math.hypot(s.px - TRADER_POS.x, s.pz - TRADER_POS.z) < INTERACT_RADIUS) {
          onInteract();
        }
      }
      s.prevE = eDown;
    }

    // ─ Fishing trigger (F) edge-triggered ─
    {
      const fDown = !!k["f"];
      if (fDown && !s.prevF) {
        if (hasRod && inWater.current) onFishStart();
      }
      s.prevF = fDown;
    }

    // ─ Teleport to nearest helpful NPC (T) edge-triggered ─
    {
      const tDown = !!k["t"];
      if (tDown && !s.prevT) {
        onTeleport();
      }
      s.prevT = tDown;
    }

    // ─ Release pointer lock (Control) edge-triggered ─
    {
      const ctrlDown = !!k["control"];
      if (ctrlDown && !s.prevCtrl) {
        onReleasePointer();
      }
      s.prevCtrl = ctrlDown;
    }

    // ─ Toggle inventory (I) edge-triggered ─
    {
      const iDown = !!k["i"];
      if (iDown && !s.prevI) {
        onToggleInventory();
      }
      s.prevI = iDown;
    }

    // Trigger melee swing on Space (debounced via cooldown)
    if (k[" "] && s.meleeCooldown <= 0) {
      s.meleeCooldown = MELEE_COOLDOWN;
      s.meleeT = MELEE_DURATION;
      s.swingStartedAt = performance.now();
      onSwing();

      // Resolve hits: enemies in front cone & within range
      const fX = -Math.sin(s.yaw);
      const fZ = -Math.cos(s.yaw);
      let didHit = false;
      for (const e of enemies.current) {
        if (!e.alive) continue;
        const dx = e.x - s.px;
        const dz = e.z - s.pz;
        const dist = Math.hypot(dx, dz);
        if (dist > MELEE_RANGE) continue;
        const dot = (dx / dist) * fX + (dz / dist) * fZ;
        const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
        if (angle > MELEE_ARC) continue;
        // Hit!
        e.hp -= matchPotionDamage(MELEE_DAMAGE);
        e.hitFlash = 0.18;
        // Knockback away from player along (dx, dz)
        const nx = dx / (dist || 1);
        const nz = dz / (dist || 1);
        e.vx = nx * MELEE_KNOCKBACK;
        e.vz = nz * MELEE_KNOCKBACK;
        e.knockbackT = 0.25;
        didHit = true;
        if (e.hp <= 0) {
          e.alive = false;
          onEnemyKilled(e);
        }
      }
      if (didHit) onEnemyHit();

      // Also check for trees in melee cone
      for (let ti = 0; ti < obstacles.length; ti++) {
        const o = obstacles[ti]!;
        if (o.type !== "tree" || o.alive === false) continue;
        const dx = o.x - s.px;
        const dz = o.z - s.pz;
        const dist = Math.hypot(dx, dz);
        if (dist > MELEE_RANGE) continue;
        const dot = (dx / dist) * fX + (dz / dist) * fZ;
        const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
        if (angle > MELEE_ARC) continue;
        // Damage tree
        o.hp = (o.hp ?? TREE_MAX_HP) - 1;
        if (o.hp <= 0) {
          o.alive = false;
          o.respawnAt = performance.now() + TREE_RESPAWN_MS;
          onTreeHit(ti, true);
        } else {
          onTreeHit(ti, false);
        }
      }
    }

    // ─ Gun fire (left mouse, edge-triggered through cooldown) ─
    if (k["mouse0"] && s.gunCooldown <= 0 && s.pointerLocked) {
      s.gunCooldown = GUN_COOLDOWN;
      const fX = -Math.sin(s.yaw);
      const fZ = -Math.cos(s.yaw);
      // Hitscan: find nearest enemy along ray within GUN_RANGE
      let bestT = GUN_RANGE;
      let bestEnemy: Enemy | null = null;
      for (const e of enemies.current) {
        if (!e.alive) continue;
        const dx = e.x - s.px;
        const dz = e.z - s.pz;
        // project onto ray direction
        const t = dx * fX + dz * fZ;
        if (t <= 0 || t > bestT) continue;
        // perpendicular distance
        const px = s.px + fX * t;
        const pz = s.pz + fZ * t;
        const perp = Math.hypot(e.x - px, e.z - pz);
        if (perp > 0.6) continue;
        bestT = t;
        bestEnemy = e;
      }
      const endX = s.px + fX * bestT;
      const endZ = s.pz + fZ * bestT;
      onShoot(s.px, s.pz, endX, endZ);
      if (bestEnemy) {
        bestEnemy.hp -= matchPotionDamage(GUN_DAMAGE);
        bestEnemy.hitFlash = 0.18;
        const dx = bestEnemy.x - s.px;
        const dz = bestEnemy.z - s.pz;
        const dlen = Math.hypot(dx, dz) || 1;
        bestEnemy.vx = (dx / dlen) * (MELEE_KNOCKBACK * 0.6);
        bestEnemy.vz = (dz / dlen) * (MELEE_KNOCKBACK * 0.6);
        bestEnemy.knockbackT = 0.2;
        if (bestEnemy.hp <= 0) {
          bestEnemy.alive = false;
          onEnemyKilled(bestEnemy);
        }
        onEnemyHit();
      }
    }

    // Update enemy physics (knockback decay + collision against obstacles & boundary)
    for (const e of enemies.current) {
      if (!e.alive) continue;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.knockbackT > 0) {
        e.knockbackT -= dt;
        const stepX = e.vx * dt;
        const stepZ = e.vz * dt;
        const tryX = e.x + stepX;
        const tryZ = e.z + stepZ;
        // Obstacle collision (axis slide)
        let nx = tryX, nz = tryZ;
        for (const o of obstacles) {
          const ddx = nx - o.x, ddz = e.z - o.z;
          if (ddx * ddx + ddz * ddz < (o.radius + 0.5) ** 2) { nx = e.x; e.vx = 0; break; }
        }
        for (const o of obstacles) {
          const ddx = nx - o.x, ddz = nz - o.z;
          if (ddx * ddx + ddz * ddz < (o.radius + 0.5) ** 2) { nz = e.z; e.vz = 0; break; }
        }
        const lim = WORLD_SIZE - 1;
        e.x = Math.max(-lim, Math.min(lim, nx));
        e.z = Math.max(-lim, Math.min(lim, nz));
        // Friction
        e.vx *= 0.85;
        e.vz *= 0.85;
      }

      // Enemy shoot AI: when player is in line of sight & range
      if (matchPotionActive("invisibility")) {
        const oldX = e.x, oldZ = e.z;
        wanderEnemy(e, dt / 20);
        if (obstacles.some(o => o.alive !== false && Math.hypot(e.x - o.x, e.z - o.z) < o.radius + 0.5)) { e.x = oldX; e.z = oldZ; }
        const lim = WORLD_SIZE - 1;
        e.x = Math.max(-lim, Math.min(lim, e.x)); e.z = Math.max(-lim, Math.min(lim, e.z));
        continue;
      }
      e.shootCooldown -= dt;
      const dxp = s.px - e.x;
      const dzp = s.pz - e.z;
      const distP = Math.hypot(dxp, dzp);
      if (e.shootCooldown <= 0 && distP < ENEMY_SHOOT_RANGE && distP > 0.5) {
        // Simple LOS check: no obstacle blocking the shot midpoint area
        const midX = (e.x + s.px) / 2;
        const midZ = (e.z + s.pz) / 2;
        let blocked = false;
        for (const o of obstacles) {
          if (o.type === "tree" && o.alive === false) continue;
          const ddx = midX - o.x, ddz = midZ - o.z;
          if (ddx * ddx + ddz * ddz < (o.radius + 0.4) ** 2) { blocked = true; break; }
        }
        if (!blocked) {
          const nx = dxp / distP, nz = dzp / distP;
          const ctr = (bullets.current as any);
          ctr._idCounter = (ctr._idCounter ?? 0) + 1;
          bullets.current.push({
            id: ctr._idCounter,
            x: e.x + nx * 0.6,
            z: e.z + nz * 0.6,
            vx: nx * ENEMY_BULLET_SPEED,
            vz: nz * ENEMY_BULLET_SPEED,
            life: 2.2,
          });
          e.shootCooldown = ENEMY_SHOOT_COOLDOWN * (0.85 + Math.random() * 0.4);
        } else if (distP < ENEMY_SIGHT_RANGE) {
          // try again sooner if blocked
          e.shootCooldown = 0.4;
        }
      }
    }

    // Update enemy bullets: move, collide with obstacles, hit player
    {
      const remaining: EnemyBullet[] = [];
      for (const b of bullets.current) {
        b.life -= dt;
        if (b.life <= 0) continue;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        // World bounds
        const lim = WORLD_SIZE - 1;
        if (b.x < -lim || b.x > lim || b.z < -lim || b.z > lim) continue;
        // Obstacle collision
        let hitObs = false;
        for (const o of obstacles) {
          if (o.type === "tree" && o.alive === false) continue;
          const dxo = b.x - o.x, dzo = b.z - o.z;
          if (dxo * dxo + dzo * dzo < (o.radius + 0.1) ** 2) { hitObs = true; break; }
        }
        if (hitObs) continue;
        // Player hit
        const dxp = b.x - s.px;
        const dzp = b.z - s.pz;
        if (dxp * dxp + dzp * dzp < PLAYER_HIT_RADIUS * PLAYER_HIT_RADIUS) {
          onPlayerHit(ENEMY_BULLET_DAMAGE);
          continue;
        }
        remaining.push(b);
      }
      bullets.current = remaining;
    }
  });

  return null;
};

// ─── Minimap (HTML overlay) ────────────────────────────────────────────────
const Minimap = ({
  state,
  obstacles,
  discovered,
  revealed,
}: {
  state: React.MutableRefObject<OpenWorldState>;
  obstacles: Obstacle[];
  discovered: Set<string>;
  revealed: React.MutableRefObject<Uint8Array>;
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const SIZE = 180;
  const GRID = 60; // 60×60 fog cells
  const cellSize = SIZE / GRID;
  const worldToGrid = (v: number) => Math.floor(((v + WORLD_SIZE) / (WORLD_SIZE * 2)) * GRID);

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const c = canvasRef.current;
      if (!c) { raf = requestAnimationFrame(draw); return; }
      const ctx = c.getContext("2d")!;
      // Reveal cells around player
      const gx = worldToGrid(state.current.px);
      const gz = worldToGrid(state.current.pz);
      const r = 5;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dz * dz > r * r) continue;
          const cx = gx + dx, cz = gz + dz;
          if (cx < 0 || cx >= GRID || cz < 0 || cz >= GRID) continue;
          revealed.current[cz * GRID + cx] = 1;
        }
      }
      // Background
      ctx.fillStyle = "#1a1a1a";
      ctx.fillRect(0, 0, SIZE, SIZE);
      // Revealed terrain
      for (let z = 0; z < GRID; z++) {
        for (let x = 0; x < GRID; x++) {
          if (revealed.current[z * GRID + x]) {
            ctx.fillStyle = "#3d6b3a";
            ctx.fillRect(x * cellSize, z * cellSize, cellSize + 1, cellSize + 1);
          }
        }
      }
      // Trees on revealed cells
      ctx.fillStyle = "#1f4d20";
      for (const o of obstacles) {
        if (o.type !== "tree") continue;
        const tx = worldToGrid(o.x), tz = worldToGrid(o.z);
        if (tx < 0 || tx >= GRID || tz < 0 || tz >= GRID) continue;
        if (!revealed.current[tz * GRID + tx]) continue;
        ctx.fillRect(tx * cellSize, tz * cellSize, cellSize, cellSize);
      }
      // POIs
      for (const p of POIS) {
        const px = ((p.x + WORLD_SIZE) / (WORLD_SIZE * 2)) * SIZE;
        const pz = ((p.z + WORLD_SIZE) / (WORLD_SIZE * 2)) * SIZE;
        ctx.beginPath();
        ctx.arc(px, pz, 5, 0, Math.PI * 2);
        ctx.fillStyle = discovered.has(p.id) ? p.color : "rgba(255,255,255,0.4)";
        ctx.fill();
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      // Player arrow
      const ppx = ((state.current.px + WORLD_SIZE) / (WORLD_SIZE * 2)) * SIZE;
      const ppz = ((state.current.pz + WORLD_SIZE) / (WORLD_SIZE * 2)) * SIZE;
      ctx.save();
      ctx.translate(ppx, ppz);
      ctx.rotate(state.current.yaw);
      ctx.fillStyle = "#ffeb3b";
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 5);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [obstacles, discovered, revealed, state]);

  return (
    <canvas
      ref={canvasRef}
      width={SIZE}
      height={SIZE}
      className="rounded-lg border-2 border-white/30 shadow-xl"
      style={{ imageRendering: "pixelated" }}
    />
  );
};

// ─── Compass strip (HTML overlay) ──────────────────────────────────────────
const CompassStrip = ({
  state,
  discovered,
}: {
  state: React.MutableRefObject<OpenWorldState>;
  discovered: Set<string>;
}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const W = 360, H = 36;

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const c = ref.current;
      if (!c) { raf = requestAnimationFrame(draw); return; }
      const ctx = c.getContext("2d")!;
      ctx.clearRect(0, 0, W, H);
      // background
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(255,255,255,0.25)";
      ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

      // Player yaw — 0 means facing -Z (north). Map yaw to bearing degrees.
      // Compass shows 90° field of view across the strip.
      const yaw = state.current.yaw;
      const fov = Math.PI / 2; // 90°
      const headingFromYaw = (y: number) => {
        // Convert yaw (rad, 0=N, increases CCW) to bearing degrees (0=N, CW)
        let deg = -y * (180 / Math.PI);
        deg = ((deg % 360) + 360) % 360;
        return deg;
      };
      const heading = headingFromYaw(yaw);

      // Cardinal markers
      const cardinals = [
        { deg: 0, label: "N" },
        { deg: 45, label: "NE" },
        { deg: 90, label: "E" },
        { deg: 135, label: "SE" },
        { deg: 180, label: "S" },
        { deg: 225, label: "SW" },
        { deg: 270, label: "W" },
        { deg: 315, label: "NW" },
      ];
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const c1 of cardinals) {
        let delta = ((c1.deg - heading + 540) % 360) - 180;
        if (Math.abs(delta) > (fov * 180 / Math.PI) / 2 + 5) continue;
        const x = W / 2 + (delta / (fov * 180 / Math.PI)) * W;
        ctx.fillStyle = c1.label === "N" ? "#ff7a7a" : "#fff";
        ctx.fillText(c1.label, x, H / 2 + 2);
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        ctx.fillRect(x - 0.5, 0, 1, 6);
      }

      // POI markers (only discovered ones, to avoid spoiling)
      for (const p of POIS) {
        if (!discovered.has(p.id)) continue;
        const dx = p.x - state.current.px;
        const dz = p.z - state.current.pz;
        // bearing 0=N (toward -Z), increases CW
        let bearing = Math.atan2(dx, -dz) * (180 / Math.PI);
        bearing = ((bearing % 360) + 360) % 360;
        let delta = ((bearing - heading + 540) % 360) - 180;
        if (Math.abs(delta) > (fov * 180 / Math.PI) / 2) continue;
        const x = W / 2 + (delta / (fov * 180 / Math.PI)) * W;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(x, H - 4);
        ctx.lineTo(x - 4, H - 12);
        ctx.lineTo(x + 4, H - 12);
        ctx.closePath();
        ctx.fill();
      }

      // Center notch
      ctx.fillStyle = "#ffeb3b";
      ctx.fillRect(W / 2 - 1, 0, 2, 8);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [state, discovered]);

  return (
    <div className="absolute top-20 left-1/2 -translate-x-1/2 pointer-events-none">
      <canvas ref={ref} width={W} height={H} className="rounded shadow-lg" />
    </div>
  );
};


// ─── Main component ────────────────────────────────────────────────────────
// Wall building in Open World: forward is (-sin yaw, -cos yaw), so the shared 3D angle is yaw + PI.
const OW_WALL_SCALE = 20;
const OpenWorldWalls = ({ wall, state, enemies, bullets, onBulletsChanged, hpRef, onHealth }: {
  wall: ReturnType<typeof useWallLayer>;
  state: React.MutableRefObject<OpenWorldState>;
  enemies: React.MutableRefObject<Enemy[]>;
  bullets: React.MutableRefObject<EnemyBullet[]>;
  onBulletsChanged: () => void;
  hpRef: React.MutableRefObject<number>;
  onHealth: (hp: number) => void;
}) => {
  const potionPlayer = useRef({ x: 0, z: 0, hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP });
  useFrame(() => {
    const s = state.current;
    Object.assign(potionPlayer.current, { x: s.px, z: s.pz, hp: hpRef.current });
    tickMatchPotions(potionPlayer.current, onHealth);
    hpRef.current = potionPlayer.current.hp;
    const p = { x: s.px, z: s.pz, r: PLAYER_RADIUS, angle: s.yaw + Math.PI, hp: 1 };
    const E = enemies.current.filter((e) => e.alive).map((e) => ({ x: e.x, z: e.z, r: 0.8, src: e }));
    const B = bullets.current.map((b) => ({ x: b.x, z: b.z, r: 0.25, src: b }));
    const before = B.length;
    wall.tick3D(OW_WALL_SCALE, p, E, B);
    s.px = p.x; s.pz = p.z;
    for (const e of E) { e.src.x = e.x; e.src.z = e.z; }
    if (B.length !== before) {
      const keep = new Set(B.map((b) => b.src));
      bullets.current = bullets.current.filter((b) => keep.has(b));
      onBulletsChanged();
    }
  });
  return <Walls3D wallsRef={wall.wallsRef} scale={OW_WALL_SCALE} />;
};

export const OpenWorldMode = ({ username, onBack, playerSkin , onTemporaryCheckpoint } : OpenWorldModeProps) => {
  const temporaryCheckpointRef = useRef(onTemporaryCheckpoint);
  temporaryCheckpointRef.current = onTemporaryCheckpoint;

  const [owKills, setOwKills] = useState(0);
  useEffect(() => {
    temporaryCheckpointRef.current?.(0, owKills, 0);
  }, [owKills]);
  const wallPlayerRef = useRef<any>({ x: 0, y: 0, r: 10, angle: 0, hp: 1 });
  const wall = useWallLayer(wallPlayerRef, null, owKills, false);
  const obstaclesRef = useRef<Obstacle[]>(generateObstacles());
  const stateRef = useRef<OpenWorldState>({
    px: 0, pz: 6, yaw: 0, pitch: 0, bobPhase: 0, keys: {}, pointerLocked: false,
    meleeCooldown: 0, meleeT: 0, swingStartedAt: 0,
    gunCooldown: 0, prevMouseDown: false, prevE: false, prevF: false,
    prevT: false, prevCtrl: false, prevI: false,
    jumpY: 0, jumpVy: 0, prevSpace: false,
  });
  const enemiesRef = useRef<Enemy[]>(generateEnemies());
  const [enemiesVersion, setEnemiesVersion] = useState(0);
  const revealedRef = useRef<Uint8Array>(new Uint8Array(60 * 60));
  const coinsRef = useRef<Coin[]>(generateCoins());
  const [coinsCollected, setCoinsCollected] = useState(0);
  const [coinsVersion, setCoinsVersion] = useState(0);
  const [discovered, setDiscovered] = useState<Set<string>>(new Set());

  // ─ New game-state: trees, inventory, trader, fishing, tracers ─
  const [treesVersion, setTreesVersion] = useState(0);
  const [wood, setWood] = useState(0);
  const [fish, setFish] = useState(0);
  const [hasRod, setHasRod] = useState(false);
  const [walletCoins, setWalletCoins] = useState(0);
  const inWaterRef = useRef(false);
  const [traderOpen, setTraderOpen] = useState(false);
  const [fishingState, setFishingState] = useState<{
    active: boolean;
    step: number;          // 0..FISH_STEPS
    successes: number;
    currentKey: FishKey;
    deadlineAt: number;    // performance.now ms
  } | null>(null);
  const tracersRef = useRef<Tracer[]>([]);
  const tracerIdRef = useRef(0);
  const [tracersVersion, setTracersVersion] = useState(0);
  const enemyBulletsRef = useRef<EnemyBullet[]>([]);
  const [enemyBulletsVersion, setEnemyBulletsVersion] = useState(0);
  const [playerHp, setPlayerHp] = useState(PLAYER_MAX_HP);
  const playerHpRef = useRef(PLAYER_MAX_HP);
  const [inventoryOpen, setInventoryOpen] = useState(false);

  const [textures] = useState(() => ({
    ground: loadTiledTexture(grassTextureUrl, 80),
    bark: loadTiledTexture(barkTextureUrl, 1),
    rock: loadTiledTexture(rockTextureUrl, 1),
    foliage: loadTiledTexture(foliageTextureUrl, 2),
    sky: loadFlatTexture(skyTextureUrl),
    poi: loadTiledTexture(poiTextureUrl, 1),
    coin: loadFlatTexture(coinTextureUrl),
    water: loadFlatTexture(waterTextureUrl),
  }));
  const [activePOI, setActivePOI] = useState<POI | null>(null);
  const [paused, setPaused] = useState(false);
  const lastSaveRef = useRef(0);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  // Cache the auth user once — avoids hundreds of supabase.auth.getUser() round-trips
  const userIdRef = useRef<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    supabase.auth.getUser().then(({ data }) => {
      if (!cancelled) userIdRef.current = data.user?.id ?? null;
    });
    return () => { cancelled = true; };
  }, []);

  // Touch device detection (matches the convention used by other modes).
  const [isTouchDevice] = useState(() => {
    if (typeof window === "undefined") return false;
    if (localStorage.getItem("foodfps_touchscreen") === "true") return true;
    const ua = navigator.userAgent || "";
    const isMob = /(iphone|ipod|android.*mobile|ipad|tablet)/i.test(ua);
    const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    return isMob || (isTouch && Math.max(window.innerWidth, window.innerHeight) < 1100);
  });

  // Load saved progress
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      userIdRef.current = auth.user.id;
      const { data } = await (supabase.from("open_world_progress" as any) as any)
        .select("discovered_pois, last_x, last_z")
        .eq("user_id", auth.user.id)
        .maybeSingle();
      if (cancelled || !data) return;
      const set = new Set<string>(data.discovered_pois || []);
      setDiscovered(set);
      stateRef.current.px = data.last_x || 0;
      stateRef.current.pz = data.last_z || 6;
    })();
    return () => { cancelled = true; };
  }, []);

  const saveProgress = useCallback(async (discoveredSet: Set<string>) => {
    const uid = userIdRef.current;
    if (!uid) return;
    const payload = {
      user_id: uid,
      discovered_pois: Array.from(discoveredSet),
      last_x: stateRef.current.px,
      last_z: stateRef.current.pz,
    };
    await (supabase.from("open_world_progress" as any) as any).upsert(payload, { onConflict: "user_id" });
  }, []);

  const handlePOIDiscover = useCallback((poi: POI) => {
    setDiscovered(prev => {
      if (prev.has(poi.id)) return prev;
      const next = new Set(prev);
      next.add(poi.id);
      toast.success(`Discovered: ${poi.name}`, { description: poi.description });
      void saveProgress(next);
      return next;
    });
    setActivePOI(poi);
  }, [saveProgress]);

  const handlePositionUpdate = useCallback((_x: number, _z: number) => {
    const now = performance.now();
    if (now - lastSaveRef.current > 8000) {
      lastSaveRef.current = now;
      void saveProgress(discovered);
    }
  }, [discovered, saveProgress]);

  // Coin pickup: accumulate locally, flush to DB in batches every 1.5s.
  const pendingCoinsRef = useRef(0);
  const coinFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushPendingCoins = useCallback(async () => {
    coinFlushTimerRef.current = null;
    const amount = pendingCoinsRef.current;
    if (amount <= 0) return;
    pendingCoinsRef.current = 0;
    const uid = userIdRef.current;
    if (!uid) return;
    await (supabase.rpc as any)("add_player_currency", { _user_id: uid, _coins: amount, _gems: 0, _gold: 0 });
    setWalletCoins(c => c + amount);
  }, []);
  const handleCoinPickup = useCallback((_coin: Coin) => {
    setCoinsCollected(c => c + 1);
    setCoinsVersion(v => v + 1);
    pendingCoinsRef.current += 5;
    toast.success("+5 Coins", { duration: 1500 });
    if (!coinFlushTimerRef.current) {
      coinFlushTimerRef.current = setTimeout(() => { void flushPendingCoins(); }, 1500);
    }
  }, [flushPendingCoins]);
  // Flush any pending coins on unmount so the player doesn't lose them.
  useEffect(() => {
    return () => { void flushPendingCoins(); };
  }, [flushPendingCoins]);

  const handleEnemyHit = useCallback(() => {
    setEnemiesVersion(v => v + 1);
  }, []);
  const handleEnemyKilled = useCallback((_e: Enemy) => {
    setOwKills(k => k + 1);
    setEnemiesVersion(v => v + 1);
    toast.success("Enemy defeated!", { duration: 1200 });
  }, []);
  const [swingTick, setSwingTick] = useState(0);
  const handleSwing = useCallback(() => {
    setSwingTick(t => t + 1);
  }, []);

  // ─ Trees: hit / break ─
  const handleTreeHit = useCallback((_treeIndex: number, broken: boolean) => {
    setTreesVersion(v => v + 1);
    if (broken) {
      setWood(w => w + 1);
      toast.success("+1 Wood", { duration: 1200 });
    }
  }, []);

  // ─ Gun: fire tracer ─
  const handleShoot = useCallback((ax: number, az: number, bx: number, bz: number) => {
    const id = ++tracerIdRef.current;
    tracersRef.current.push({ id, ax, az, bx, bz, t: 1 });
    setTracersVersion(v => v + 1);
    // Decay tracer over 0.18s and remove
    const start = performance.now();
    const tick = () => {
      const elapsed = (performance.now() - start) / 180;
      const tr = tracersRef.current.find(x => x.id === id);
      if (!tr) return;
      tr.t = Math.max(0, 1 - elapsed);
      setTracersVersion(v => v + 1);
      if (tr.t > 0) requestAnimationFrame(tick);
      else {
        tracersRef.current = tracersRef.current.filter(x => x.id !== id);
        setTracersVersion(v => v + 1);
      }
    };
    requestAnimationFrame(tick);
  }, []);

  // ─ Trader interact ─
  const handleInteract = useCallback(() => {
    setTraderOpen(true);
    document.exitPointerLock?.();
  }, []);

  // ─ Player hit by enemy bullet ─
  const handlePlayerHit = useCallback((dmg: number) => {
    if (matchPotionActive("invisibility")) return;
    playerHpRef.current = Math.max(0, playerHpRef.current - dmg);
    setPlayerHp(playerHpRef.current);
    setEnemyBulletsVersion(v => v + 1);
    if (playerHpRef.current <= 0) {
      const p = { hp: 0 };
      tickMatchPotions(p);
      toast.error("You died! Respawning…");
      // Respawn at spawn clearing with full HP
      stateRef.current.px = 0;
      stateRef.current.pz = 6;
      playerHpRef.current = PLAYER_MAX_HP;
      setPlayerHp(PLAYER_MAX_HP);
    }
  }, []);

  // ─ Teleport to nearest helpful NPC (currently the Trader) ─
  const handleTeleport = useCallback(() => {
    // Place player a few units in front of the trader, facing them
    const offsetDist = 2.0;
    const sx = stateRef.current.px;
    const sz = stateRef.current.pz;
    const dx = sx - TRADER_POS.x;
    const dz = sz - TRADER_POS.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dx / len, nz = dz / len;
    stateRef.current.px = TRADER_POS.x + nx * offsetDist;
    stateRef.current.pz = TRADER_POS.z + nz * offsetDist;
    // Face the trader
    const fwdX = TRADER_POS.x - stateRef.current.px;
    const fwdZ = TRADER_POS.z - stateRef.current.pz;
    stateRef.current.yaw = Math.atan2(-fwdX, -fwdZ);
    toast.success("Teleported to Trader");
  }, []);

  // ─ Release pointer lock (Ctrl) ─
  const handleReleasePointer = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock?.();
  }, []);

  // ─ Toggle inventory panel ─
  const handleToggleInventory = useCallback(() => {
    setInventoryOpen(o => {
      const next = !o;
      if (next && document.pointerLockElement) document.exitPointerLock?.();
      return next;
    });
  }, []);

  // ─ Fishing start ─
  const pickFishKey = (): FishKey => FISH_KEYS[Math.floor(Math.random() * FISH_KEYS.length)]!;
  const handleFishStart = useCallback(() => {
    if (fishingState?.active) return;
    setFishingState({
      active: true,
      step: 0,
      successes: 0,
      currentKey: pickFishKey(),
      deadlineAt: performance.now() + FISH_WINDOW_MS,
    });
    document.exitPointerLock?.();
  }, [fishingState]);

  // Fishing tick: if no input by deadline -> miss; advance step; finish at FISH_STEPS.
  useEffect(() => {
    if (!fishingState?.active) return;
    let raf = 0;
    const tick = () => {
      const fs = fishingState;
      if (!fs?.active) return;
      const now = performance.now();
      if (now >= fs.deadlineAt) {
        // Miss
        finishFishingStep(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fishingState?.deadlineAt, fishingState?.active]);

  const finishFishingStep = useCallback((success: boolean) => {
    setFishingState(prev => {
      if (!prev?.active) return prev;
      const nextStep = prev.step + 1;
      const nextSuccesses = prev.successes + (success ? 1 : 0);
      if (nextStep >= FISH_STEPS) {
        // Resolve outcome
        if (nextSuccesses === FISH_STEPS) {
          setFish(f => f + 1);
          toast.success("🎣 Caught a fish!", { duration: 1800 });
        } else {
          toast.error(`Fish escaped (${nextSuccesses}/${FISH_STEPS})`, { duration: 1800 });
        }
        return null;
      }
      return {
        active: true,
        step: nextStep,
        successes: nextSuccesses,
        currentKey: pickFishKey(),
        deadlineAt: performance.now() + FISH_WINDOW_MS,
      };
    });
  }, []);

  // Capture key presses for fishing
  useEffect(() => {
    if (!fishingState?.active) return;
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (!FISH_KEYS.includes(key as FishKey)) return;
      e.preventDefault();
      finishFishingStep(key === fishingState.currentKey);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fishingState, finishFishingStep]);

  // ─ Trader actions ─ (all use the cached userIdRef to avoid auth round-trips)
  const refreshWallet = useCallback(async () => {
    const uid = userIdRef.current;
    if (!uid) return;
    const { data } = await supabase.from("player_currencies").select("coins").eq("user_id", uid).maybeSingle();
    if (data) setWalletCoins(data.coins ?? 0);
  }, []);
  useEffect(() => { void refreshWallet(); }, [refreshWallet]);

  const buyRod = useCallback(async () => {
    if (hasRod) { toast.info("You already own a fishing rod"); return; }
    if (walletCoins < ROD_PRICE) { toast.error(`Need ${ROD_PRICE} coins`); return; }
    const uid = userIdRef.current;
    if (!uid) return;
    const newCoins = walletCoins - ROD_PRICE;
    const { error } = await supabase.from("player_currencies").update({ coins: newCoins }).eq("user_id", uid);
    if (error) { toast.error("Purchase failed"); return; }
    setWalletCoins(newCoins);
    setHasRod(true);
    toast.success("Bought a fishing rod!");
  }, [hasRod, walletCoins]);

  const sellWood = useCallback(async () => {
    if (wood <= 0) { toast.info("No wood to sell"); return; }
    const uid = userIdRef.current;
    if (!uid) return;
    const earned = wood * WOOD_SELL_PRICE;
    const ok = await (supabase.rpc as any)("add_player_currency", { _user_id: uid, _coins: earned, _gems: 0, _gold: 0 });
    if (ok.error) { toast.error("Sale failed"); return; }
    setWood(0);
    setWalletCoins(c => c + earned);
    toast.success(`Sold wood for ${earned} coins`);
  }, [wood]);

  const sellFish = useCallback(async () => {
    if (fish <= 0) { toast.info("No fish to sell"); return; }
    const uid = userIdRef.current;
    if (!uid) return;
    const earned = fish * FISH_SELL_PRICE;
    const ok = await (supabase.rpc as any)("add_player_currency", { _user_id: uid, _coins: earned, _gems: 0, _gold: 0 });
    if (ok.error) { toast.error("Sale failed"); return; }
    setFish(0);
    setWalletCoins(c => c + earned);
    toast.success(`Sold fish for ${earned} coins`);
  }, [fish]);

  // Pointer-lock toggle + Esc handling
  useEffect(() => {
    const onClick = () => {
      if (paused) return;
      const el = canvasContainerRef.current?.querySelector("canvas") as HTMLCanvasElement | null;
      if (el && document.pointerLockElement !== el) el.requestPointerLock?.();
    };
    const onLockChange = () => {
      const el = canvasContainerRef.current?.querySelector("canvas");
      setPaused(document.pointerLockElement !== el);
    };
    const container = canvasContainerRef.current;
    container?.addEventListener("click", onClick);
    document.addEventListener("pointerlockchange", onLockChange);
    return () => {
      container?.removeEventListener("click", onClick);
      document.removeEventListener("pointerlockchange", onLockChange);
    };
  }, [paused]);

  const totalPOIs = POIS.length;
  const discoveredCount = discovered.size;

  return (
    <div className="fixed inset-0 bg-background">
      {wall.layer}
      <div ref={canvasContainerRef} className="absolute inset-0 cursor-crosshair">
        <Canvas
          camera={{ fov: 75, near: 0.1, far: WORLD_SIZE * 4, position: [0, EYE_HEIGHT, 6] }}
          shadows
          gl={{ antialias: true }}
        >
          <fog attach="fog" args={["#dfe9c9", 60, WORLD_SIZE * 1.4]} />
          <ambientLight intensity={0.55} />
          <directionalLight
            position={[60, 100, 30]}
            intensity={1.1}
            castShadow
            shadow-mapSize={[1024, 1024]}
          />
          <hemisphereLight args={["#bfe1ff", "#3a4a25", 0.4]} />
          <SkyDome texture={textures.sky} />
          <Ground texture={textures.ground} />
          <WorldBoundary rockTex={textures.rock} />
          <Trees obstacles={obstaclesRef.current} barkTex={textures.bark} foliageTex={textures.foliage} version={treesVersion} />
          <Rocks obstacles={obstaclesRef.current} rockTex={textures.rock} />
          <POIMarkers pois={POIS} discovered={discovered} poiTex={textures.poi} />
          <Coins coins={coinsRef} version={coinsVersion} coinTex={textures.coin} />
          <Enemies enemies={enemiesRef} version={enemiesVersion} />
          <Lake texture={textures.water} />
          <TraderNPC />
          <Tracers tracers={tracersRef} version={tracersVersion} />
          <EnemyBullets bullets={enemyBulletsRef} version={enemyBulletsVersion} />
          <OpenWorldWalls wall={wall} state={stateRef} enemies={enemiesRef} bullets={enemyBulletsRef} onBulletsChanged={() => setEnemyBulletsVersion(v => v + 1)} hpRef={playerHpRef} onHealth={setPlayerHp} />
          <PlayerController
            state={stateRef}
            obstacles={obstaclesRef.current}
            coins={coinsRef}
            enemies={enemiesRef}
            bullets={enemyBulletsRef}
            onPositionUpdate={handlePositionUpdate}
            onPOIDiscover={handlePOIDiscover}
            onCoinPickup={handleCoinPickup}
            onEnemyHit={handleEnemyHit}
            onEnemyKilled={handleEnemyKilled}
            onSwing={handleSwing}
            onTreeHit={handleTreeHit}
            onShoot={handleShoot}
            onInteract={handleInteract}
            onFishStart={handleFishStart}
            onPlayerHit={handlePlayerHit}
            onTeleport={handleTeleport}
            onReleasePointer={handleReleasePointer}
            onToggleInventory={handleToggleInventory}
            fishingActive={!!fishingState?.active || traderOpen || inventoryOpen}
            hasRod={hasRod}
            inWater={inWaterRef}
            paused={paused}
          />
        </Canvas>
        {/* Centered crosshair overlay (always visible during play) */}
        {!paused && !traderOpen && !fishingState?.active && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <svg width="28" height="28" viewBox="0 0 28 28" className="drop-shadow-[0_0_2px_rgba(0,0,0,0.9)]">
              <line x1="14" y1="2" x2="14" y2="10" stroke="white" strokeWidth="2" />
              <line x1="14" y1="18" x2="14" y2="26" stroke="white" strokeWidth="2" />
              <line x1="2" y1="14" x2="10" y2="14" stroke="white" strokeWidth="2" />
              <line x1="18" y1="14" x2="26" y2="14" stroke="white" strokeWidth="2" />
              <circle cx="14" cy="14" r="1.5" fill="white" />
            </svg>
          </div>
        )}
      </div>

      {/* Touch controls overlay (mobile only) */}
      {isTouchDevice && !paused && !traderOpen && !inventoryOpen && !fishingState?.active && (
        <OpenWorldTouchOverlay
          state={stateRef}
          onShootTap={() => {
            stateRef.current.pointerLocked = true;
            stateRef.current.keys["mouse0"] = true;
            setTimeout(() => { stateRef.current.keys["mouse0"] = false; }, 80);
          }}
          onMeleeTap={() => {
            stateRef.current.keys[" "] = true;
            setTimeout(() => { stateRef.current.keys[" "] = false; }, 80);
          }}
          onInteractTap={() => {
            stateRef.current.keys["e"] = true;
            setTimeout(() => { stateRef.current.keys["e"] = false; }, 80);
          }}
          onFishTap={() => {
            stateRef.current.keys["f"] = true;
            setTimeout(() => { stateRef.current.keys["f"] = false; }, 80);
          }}
          onSprintHold={(on) => { stateRef.current.keys["shift"] = on; }}
        />
      )}

      {/* Top bar */}
      <div className="absolute top-4 left-4 right-4 z-40 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => { if (document.pointerLockElement) document.exitPointerLock(); onBack(); }}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setInventoryOpen(o => !o)}
            className="gap-2"
            title="Inventory (I)"
          >
            <Backpack className="w-4 h-4" /> Inventory
          </Button>
        </div>
        <div className="bg-background/85 backdrop-blur px-4 py-2 rounded-lg border border-border pointer-events-auto">
          <div className="flex items-center gap-3 text-sm font-medium">
            <span className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-primary" />
              {discoveredCount}/{totalPOIs} POIs
            </span>
            <span className="text-muted-foreground">·</span>
            <span className="text-yellow-500">🪙 {coinsCollected}</span>
            <span className="text-muted-foreground">·</span>
            <span title="Wood">🪵 {wood}</span>
            <span className="text-muted-foreground">·</span>
            <span title="Fish">🐟 {fish}</span>
            {hasRod && <><span className="text-muted-foreground">·</span><span title="Fishing Rod">🎣</span></>}
          </div>
        </div>
      </div>

      {/* Player HP bar (bottom-left) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-none">
        <div className="bg-background/85 backdrop-blur px-3 py-2 rounded-lg border border-border w-64">
          <div className="flex items-center justify-between text-xs font-medium mb-1">
            <span>❤️ HP</span>
            <span>{playerHp} / {PLAYER_MAX_HP}</span>
          </div>
          <div className="h-2 w-full rounded bg-muted overflow-hidden">
            <div
              className="h-full bg-red-500 transition-all"
              style={{ width: `${(playerHp / PLAYER_MAX_HP) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Compass strip */}
      <CompassStrip state={stateRef} discovered={discovered} />

      {/* Crosshair */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-1.5 h-1.5 rounded-full bg-white/80 shadow" />
      </div>

      {/* Melee swing arm overlay (CSS animated, keyed by swing tick) */}
      <div key={swingTick} className="absolute bottom-0 right-8 pointer-events-none origin-bottom-right melee-swing">
        <div className="w-24 h-48 bg-gradient-to-b from-amber-700 to-amber-900 rounded-t-md border-2 border-amber-950 shadow-2xl" />
        <div className="w-32 h-3 bg-gray-300 -mt-1 -ml-4 rounded shadow-lg border border-gray-500" />
      </div>
      <style>{`
        @keyframes meleeSwing {
          0%   { transform: rotate(20deg) translateY(40px); }
          40%  { transform: rotate(-55deg) translateY(-10px); }
          100% { transform: rotate(20deg) translateY(40px); }
        }
        .melee-swing { animation: meleeSwing 0.28s ease-out; transform: rotate(20deg) translateY(40px); }
      `}</style>

      {/* Minimap */}
      <div className="absolute bottom-4 right-4 pointer-events-none">
        <Minimap
          state={stateRef}
          obstacles={obstaclesRef.current}
          discovered={discovered}
          revealed={revealedRef}
        />
      </div>

      {/* Active POI plate (auto-fades after 4s when player leaves) */}
      {activePOI && (
        <div className="absolute bottom-4 left-4 max-w-xs bg-background/90 backdrop-blur p-3 rounded-lg border border-border pointer-events-none">
          <div className="text-sm font-bold" style={{ color: activePOI.color }}>{activePOI.name}</div>
          <div className="text-xs text-muted-foreground">{activePOI.description}</div>
        </div>
      )}

      {/* Pause overlay */}
      {paused && (
        <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
          <div className="bg-card border border-border rounded-xl p-6 max-w-sm text-center space-y-3">
            <div className="text-xl font-bold">Open World</div>
            <div className="text-sm text-muted-foreground">
              <div className="mb-1"><kbd className="px-1.5 py-0.5 bg-muted rounded">WASD</kbd> Move</div>
              <div className="mb-1"><kbd className="px-1.5 py-0.5 bg-muted rounded">Shift</kbd> Sprint</div>
              <div className="mb-1"><kbd className="px-1.5 py-0.5 bg-muted rounded">Space</kbd> Melee swing</div>
              <div className="mb-1"><kbd className="px-1.5 py-0.5 bg-muted rounded">Left Click</kbd> Shoot gun</div>
              <div className="mb-1"><kbd className="px-1.5 py-0.5 bg-muted rounded">E</kbd> Interact (Trader)</div>
              <div className="mb-1"><kbd className="px-1.5 py-0.5 bg-muted rounded">F</kbd> Fish (rod required)</div>
              <div className="mb-1"><kbd className="px-1.5 py-0.5 bg-muted rounded">Mouse</kbd> Look</div>
              <div><kbd className="px-1.5 py-0.5 bg-muted rounded">Esc</kbd> Pause</div>
            </div>
            <Button
              onClick={() => {
                const el = canvasContainerRef.current?.querySelector("canvas") as HTMLCanvasElement | null;
                el?.requestPointerLock?.();
              }}
            >
              Click to Play
            </Button>
          </div>
        </div>
      )}

      {/* Trader Dialog */}
      {traderOpen && (
        <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-card border border-border rounded-xl p-6 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xl font-bold">🧙 Trader</div>
              <Button size="sm" variant="ghost" onClick={() => setTraderOpen(false)}>Close</Button>
            </div>
            <div className="text-xs text-muted-foreground">Wallet: 🪙 {walletCoins}</div>
            <div className="space-y-2">
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40">
                <div>
                  <div className="font-medium">Fishing Rod</div>
                  <div className="text-xs text-muted-foreground">Required to fish at the lake.</div>
                </div>
                <Button size="sm" disabled={hasRod || walletCoins < ROD_PRICE} onClick={buyRod}>
                  {hasRod ? "Owned" : `Buy · 🪙 ${ROD_PRICE}`}
                </Button>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40">
                <div>
                  <div className="font-medium">Sell Wood</div>
                  <div className="text-xs text-muted-foreground">{wood} × 🪵 = 🪙 {wood * WOOD_SELL_PRICE}</div>
                </div>
                <Button size="sm" disabled={wood <= 0} onClick={sellWood}>Sell all</Button>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40">
                <div>
                  <div className="font-medium">Sell Fish</div>
                  <div className="text-xs text-muted-foreground">{fish} × 🐟 = 🪙 {fish * FISH_SELL_PRICE}</div>
                </div>
                <Button size="sm" disabled={fish <= 0} onClick={sellFish}>Sell all</Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Inventory Dialog */}
      {inventoryOpen && (
        <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-card border border-border rounded-xl p-6 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xl font-bold flex items-center gap-2">
                <Backpack className="w-5 h-5" /> Inventory
              </div>
              <Button size="sm" variant="ghost" onClick={() => setInventoryOpen(false)}>Close</Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-muted/40 flex items-center justify-between">
                <span className="text-sm">🪙 Coins</span>
                <span className="font-bold">{coinsCollected}</span>
              </div>
              <div className="p-3 rounded-lg bg-muted/40 flex items-center justify-between">
                <span className="text-sm">🪵 Wood</span>
                <span className="font-bold">{wood}</span>
              </div>
              <div className="p-3 rounded-lg bg-muted/40 flex items-center justify-between">
                <span className="text-sm">🐟 Fish</span>
                <span className="font-bold">{fish}</span>
              </div>
              <div className="p-3 rounded-lg bg-muted/40 flex items-center justify-between">
                <span className="text-sm">🎣 Fishing Rod</span>
                <span className="font-bold">{hasRod ? "Yes" : "No"}</span>
              </div>
              <div className="p-3 rounded-lg bg-muted/40 flex items-center justify-between">
                <span className="text-sm">❤️ Health</span>
                <span className="font-bold">{playerHp}/{PLAYER_MAX_HP}</span>
              </div>
              <div className="p-3 rounded-lg bg-muted/40 flex items-center justify-between">
                <span className="text-sm">💼 Wallet</span>
                <span className="font-bold">🪙 {walletCoins}</span>
              </div>
            </div>
            <div className="text-xs text-muted-foreground border-t border-border pt-3 space-y-1">
              <div><kbd className="px-1.5 py-0.5 bg-muted rounded">I</kbd> Toggle inventory</div>
              <div><kbd className="px-1.5 py-0.5 bg-muted rounded">T</kbd> Teleport to Trader</div>
              <div><kbd className="px-1.5 py-0.5 bg-muted rounded">Ctrl</kbd> Release mouse</div>
            </div>
          </div>
        </div>
      )}

      {/* Fishing Minigame Overlay */}
      {fishingState?.active && (
        <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-card border border-border rounded-xl p-6 w-full max-w-sm space-y-4 text-center">
            <div className="text-xl font-bold">🎣 Reel It In</div>
            <div className="text-sm text-muted-foreground">
              Press the matching arrow key in time! ({fishingState.successes}/{FISH_STEPS})
            </div>
            <div className="text-7xl select-none">
              {fishingState.currentKey === "arrowup" && "↑"}
              {fishingState.currentKey === "arrowdown" && "↓"}
              {fishingState.currentKey === "arrowleft" && "←"}
              {fishingState.currentKey === "arrowright" && "→"}
            </div>
            <FishingTimerBar deadlineAt={fishingState.deadlineAt} windowMs={FISH_WINDOW_MS} />
            <div className="flex justify-center gap-1">
              {Array.from({ length: FISH_STEPS }).map((_, i) => (
                <div
                  key={i}
                  className={`w-3 h-3 rounded-full ${
                    i < fishingState.successes
                      ? "bg-green-500"
                      : i < fishingState.step
                        ? "bg-red-500"
                        : "bg-muted"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Contextual prompts */}
      <ContextPrompts state={stateRef} hasRod={hasRod} inWater={inWaterRef} />
    </div>
  );
};

// Small UI helpers (kept inline to avoid new files)
const FishingTimerBar = ({ deadlineAt, windowMs }: { deadlineAt: number; windowMs: number }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const remaining = Math.max(0, deadlineAt - performance.now());
      const pct = (remaining / windowMs) * 100;
      if (ref.current) ref.current.style.width = `${pct}%`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [deadlineAt, windowMs]);
  return (
    <div className="w-full h-2 bg-muted rounded overflow-hidden">
      <div ref={ref} className="h-full bg-primary transition-none" style={{ width: "100%" }} />
    </div>
  );
};

const ContextPrompts = ({
  state,
  hasRod,
  inWater,
}: {
  state: React.MutableRefObject<OpenWorldState>;
  hasRod: boolean;
  inWater: React.MutableRefObject<boolean>;
}) => {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force(n => n + 1), 200);
    return () => clearInterval(id);
  }, []);
  const s = state.current;
  const nearTrader = Math.hypot(s.px - TRADER_POS.x, s.pz - TRADER_POS.z) < INTERACT_RADIUS;
  const nearWater = inWater.current;
  if (!nearTrader && !nearWater) return null;
  return (
    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-12 pointer-events-none">
      <div className="bg-background/85 backdrop-blur px-3 py-1.5 rounded border border-border text-sm">
        {nearTrader && <span>Press <kbd className="px-1 bg-muted rounded">E</kbd> to talk to Trader</span>}
        {!nearTrader && nearWater && hasRod && <span>Press <kbd className="px-1 bg-muted rounded">F</kbd> to fish</span>}
        {!nearTrader && nearWater && !hasRod && <span className="text-muted-foreground">Buy a fishing rod from the Trader to fish here</span>}
      </div>
    </div>
  );
};

// ─── Touch overlay for Open World (mobile only) ────────────────────────────
const OpenWorldTouchOverlay = ({
  state,
  onShootTap,
  onMeleeTap,
  onInteractTap,
  onFishTap,
  onSprintHold,
}: {
  state: React.MutableRefObject<OpenWorldState>;
  onShootTap: () => void;
  onMeleeTap: () => void;
  onInteractTap: () => void;
  onFishTap: () => void;
  onSprintHold: (on: boolean) => void;
}) => {
  const moveTouchId = useRef<number | null>(null);
  const moveStart = useRef({ x: 0, y: 0 });
  const knobRef = useRef<HTMLDivElement>(null);
  const lookTouchId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  const setMoveKeys = (dx: number, dy: number) => {
    const k = state.current.keys;
    k["w"] = dy < -0.25;
    k["s"] = dy > 0.25;
    k["a"] = dx < -0.25;
    k["d"] = dx > 0.25;
  };
  const clearMoveKeys = () => {
    const k = state.current.keys;
    k["w"] = k["s"] = k["a"] = k["d"] = false;
  };

  // Movement joystick handlers
  const onMoveStart = (e: React.TouchEvent) => {
    e.preventDefault();
    if (moveTouchId.current !== null) return;
    const t = e.changedTouches[0]!;
    moveTouchId.current = t.identifier;
    moveStart.current = { x: t.clientX, y: t.clientY };
  };
  const onMoveMove = (e: React.TouchEvent) => {
    e.preventDefault();
    if (moveTouchId.current === null) return;
    let t: React.Touch | null = null;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i]!.identifier === moveTouchId.current) { t = e.touches[i]!; break; }
    }
    if (!t) return;
    const dx = t.clientX - moveStart.current.x;
    const dy = t.clientY - moveStart.current.y;
    const max = 50;
    const dist = Math.min(max, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    const cx = Math.cos(ang) * dist;
    const cy = Math.sin(ang) * dist;
    if (knobRef.current) knobRef.current.style.transform = `translate(${cx}px, ${cy}px)`;
    setMoveKeys(cx / max, cy / max);
  };
  const onMoveEnd = (e: React.TouchEvent) => {
    e.preventDefault();
    if (moveTouchId.current === null) return;
    let ended = false;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i]!.identifier === moveTouchId.current) { ended = true; break; }
    }
    if (!ended) return;
    moveTouchId.current = null;
    if (knobRef.current) knobRef.current.style.transform = "translate(0px, 0px)";
    clearMoveKeys();
  };

  // Look (camera) drag — anywhere on the right half not covered by buttons
  const onLookStart = (e: React.TouchEvent) => {
    if (lookTouchId.current !== null) return;
    const t = e.changedTouches[0]!;
    lookTouchId.current = t.identifier;
    lookLast.current = { x: t.clientX, y: t.clientY };
    state.current.pointerLocked = true;
  };
  const onLookMove = (e: React.TouchEvent) => {
    if (lookTouchId.current === null) return;
    let t: React.Touch | null = null;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i]!.identifier === lookTouchId.current) { t = e.touches[i]!; break; }
    }
    if (!t) return;
    const dx = t.clientX - lookLast.current.x;
    const dy = t.clientY - lookLast.current.y;
    lookLast.current = { x: t.clientX, y: t.clientY };
    const sens = 0.005;
    state.current.yaw -= dx * sens;
    state.current.pitch -= dy * sens;
    state.current.pitch = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, state.current.pitch));
  };
  const onLookEnd = (e: React.TouchEvent) => {
    if (lookTouchId.current === null) return;
    let ended = false;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i]!.identifier === lookTouchId.current) { ended = true; break; }
    }
    if (ended) lookTouchId.current = null;
  };

  return (
    <>
      {/* Right-half look pad (transparent, behind buttons) */}
      <div
        className="absolute top-0 right-0 bottom-0 w-1/2 touch-none"
        style={{ zIndex: 5 }}
        onTouchStart={onLookStart}
        onTouchMove={onLookMove}
        onTouchEnd={onLookEnd}
        onTouchCancel={onLookEnd}
      />

      {/* Left joystick */}
      <div
        className="absolute left-4 bottom-24 w-40 h-40 touch-none rounded-full bg-secondary/40 border-2 border-border"
        style={{ zIndex: 10 }}
        onTouchStart={onMoveStart}
        onTouchMove={onMoveMove}
        onTouchEnd={onMoveEnd}
        onTouchCancel={onMoveEnd}
      >
        <div
          ref={knobRef}
          className="absolute w-16 h-16 rounded-full bg-primary/80 border-2 border-primary shadow-lg"
          style={{ left: "calc(50% - 32px)", top: "calc(50% - 32px)" }}
        />
      </div>

      {/* Action buttons (right side) */}
      <div className="absolute right-4 bottom-24 flex flex-col gap-3" style={{ zIndex: 20 }}>
        <button
          className="w-20 h-20 rounded-full bg-red-500/70 border-4 border-red-500 text-white font-bold text-sm touch-none active:bg-red-600"
          onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); onShootTap(); }}
        >
          FIRE
        </button>
        <div className="flex gap-2">
          <button
            className="w-14 h-14 rounded-full bg-amber-500/70 border-2 border-amber-600 text-white font-bold text-xs touch-none active:bg-amber-600"
            onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); onMeleeTap(); }}
          >
            SWING
          </button>
          <button
            className="w-14 h-14 rounded-full bg-blue-500/70 border-2 border-blue-600 text-white font-bold text-xs touch-none active:bg-blue-600"
            onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); onInteractTap(); }}
          >
            TALK
          </button>
        </div>
        <div className="flex gap-2">
          <button
            className="w-14 h-14 rounded-full bg-cyan-500/70 border-2 border-cyan-600 text-white font-bold text-xs touch-none active:bg-cyan-600"
            onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); onFishTap(); }}
          >
            FISH
          </button>
          <button
            className="w-14 h-14 rounded-full bg-purple-500/70 border-2 border-purple-600 text-white font-bold text-xs touch-none active:bg-purple-600"
            onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); onSprintHold(true); }}
            onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); onSprintHold(false); }}
            onTouchCancel={(e) => { e.preventDefault(); e.stopPropagation(); onSprintHold(false); }}
          >
            RUN
          </button>
        </div>
      </div>
    </>
  );
};

export default OpenWorldMode;
