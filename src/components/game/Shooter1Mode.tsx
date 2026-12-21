/**
 * Shooter1Mode.tsx — Standalone solo wave shooter (in-development gamemode "shooter1") (no admin, no backend)
 *
 * Drop this into any React 18 + @react-three/fiber + three project.
 * Dependencies: react, three, @react-three/fiber
 *
 * Usage:
 *   import { SoloMode } from "./SoloMode";
 *   <SoloMode onExit={() => setScreen("menu")} />
 *
 * Controls:
 *   WASD move · Space jump · Click = 1 shot (click canvas to lock mouse)
 *   R = manual reload · E = activate Pierce · 1/2/3 = switch weapon · Esc = release mouse
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/* ============================================================
 * WEAPONS — adjust fireRateSeconds to taste (higher = slower)
 * ============================================================ */
export type WeaponKey = "rifle" | "pistol" | "ak47";

interface WeaponDef {
  name: string;
  damage: number;
  fireRateSeconds: number; // minimum time between shots
  magazineSize: number;
  reloadSeconds: number;
  bulletSpeed: number;
  color: string;
}

export const WEAPONS: Record<WeaponKey, WeaponDef> = {
  rifle: { name: "Rifle", damage: 10, fireRateSeconds: 0.25, magazineSize: 30, reloadSeconds: 2.0, bulletSpeed: 30, color: "#ffd54a" },
  pistol: { name: "Pistol", damage: 15, fireRateSeconds: 0.4, magazineSize: 12, reloadSeconds: 1.2, bulletSpeed: 26, color: "#9be7ff" },
  ak47: { name: "AK-47", damage: 20, fireRateSeconds: 0.18, magazineSize: 40, reloadSeconds: 2.5, bulletSpeed: 34, color: "#ff8a5c" },
};

/* ============================================================
 * WORLD CONSTANTS
 * ============================================================ */
const ARENA_SIZE = 60;          // square arena, walls at +/- ARENA_SIZE/2
const PLAYER_EYE_HEIGHT = 1.7;
const PLAYER_SPEED = 6;
const JUMP_VELOCITY = 5.5;
const GRAVITY = -14;
const ENEMY_BASE_HP = 100;
const ENEMY_HP_PER_WAVE = 25;   // +hp per wave cleared
const ENEMIES_PER_WAVE = 4;
const ENEMY_SPEED = 2.2;
const ENEMY_DAMAGE = 10;
const ENEMY_ATTACK_RANGE = 2.0;
const ENEMY_ATTACK_COOLDOWN = 1.0;
const PIERCE_DURATION = 4;
const PIERCE_COOLDOWN = 12;
const PIERCE_DAMAGE_MULTIPLIER = 2.5;
const PIERCE_MAX_ENEMIES = 10;
const PIERCE_PUSH_DISTANCE = 5;

/* ============================================================
 * SHARED MUTABLE GAME STATE (refs — avoids re-render spam)
 * ============================================================ */
interface Enemy {
  id: number;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  strafeDir: number; // -1 | 1
  lastAttack: number;
}

interface Bullet {
  id: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  piercesRemaining: number;
  hitEnemyIds: Set<number>;
}

interface GameState {
  keys: Record<string, boolean>;
  playerPos: THREE.Vector3;
  playerVelY: number;
  grounded: boolean;
  yaw: number;
  pitch: number;
  enemies: Enemy[];
  bullets: Bullet[];
  nextId: number;
  lastShotTime: number;   // fire-rate enforcement (timestamp based)
  reloadingUntil: number; // hard block on firing while reloading
  pierceActiveUntil: number;
  pierceCooldownUntil: number;
  wave: number;
  kills: number;
  playerHp: number;
  gameOver: boolean;
}

function createInitialState(): GameState {
  return {
    keys: {},
    playerPos: new THREE.Vector3(0, PLAYER_EYE_HEIGHT, 8),
    playerVelY: 0,
    grounded: true,
    yaw: Math.PI,
    pitch: 0,
    enemies: [],
    bullets: [],
    nextId: 1,
    lastShotTime: -Infinity,
    reloadingUntil: 0,
    pierceActiveUntil: 0,
    pierceCooldownUntil: 0,
    wave: 0,
    kills: 0,
    playerHp: 100,
    gameOver: false,
  };
}

function spawnWave(state: GameState) {
  state.wave += 1;
  const hp = ENEMY_BASE_HP + (state.wave - 1) * ENEMY_HP_PER_WAVE;
  for (let i = 0; i < ENEMIES_PER_WAVE; i++) {
    const angle = (i / ENEMIES_PER_WAVE) * Math.PI * 2 + Math.random();
    const radius = ARENA_SIZE / 2 - 6;
    state.enemies.push({
      id: state.nextId++,
      pos: new THREE.Vector3(Math.cos(angle) * radius, 0.9, Math.sin(angle) * radius),
      hp,
      maxHp: hp,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      lastAttack: 0,
    });
  }
}

/* ============================================================
 * PLAYER CONTROLLER (movement + mouse look, runs inside Canvas)
 * ============================================================ */
function PlayerController({ state }: { state: GameState }) {
  const { camera, gl } = useThree();

  // Mouse look via Pointer Lock — look only, never fires.
  useEffect(() => {
    const canvas = gl.domElement;
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      state.yaw -= e.movementX * 0.0022;
      state.pitch = THREE.MathUtils.clamp(state.pitch - e.movementY * 0.0022, -1.4, 1.4);
    };
    document.addEventListener("mousemove", onMouseMove);
    return () => document.removeEventListener("mousemove", onMouseMove);
  }, [gl, state]);

  useFrame((_, delta) => {
    const d = Math.min(delta, 0.05);
    const k = state.keys;

    // Movement relative to yaw
    const forward = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    const move = new THREE.Vector3();
    if (k["KeyW"]) move.add(forward);
    if (k["KeyS"]) move.sub(forward);
    if (k["KeyD"]) move.add(right);
    if (k["KeyA"]) move.sub(right);
    if (move.lengthSq() > 0) move.normalize().multiplyScalar(PLAYER_SPEED * d);
    state.playerPos.add(move);

    // Jump + gravity
    if (k["Space"] && state.grounded) {
      state.playerVelY = JUMP_VELOCITY;
      state.grounded = false;
    }
    state.playerVelY += GRAVITY * d;
    state.playerPos.y += state.playerVelY * d;
    if (state.playerPos.y <= PLAYER_EYE_HEIGHT) {
      state.playerPos.y = PLAYER_EYE_HEIGHT;
      state.playerVelY = 0;
      state.grounded = true;
    }

    // Arena walls — solid, no clipping
    const half = ARENA_SIZE / 2 - 1;
    state.playerPos.x = THREE.MathUtils.clamp(state.playerPos.x, -half, half);
    state.playerPos.z = THREE.MathUtils.clamp(state.playerPos.z, -half, half);

    // Apply to camera
    camera.position.copy(state.playerPos);
    camera.rotation.set(0, 0, 0);
    camera.rotateY(state.yaw);
    camera.rotateX(state.pitch);
  });

  return null;
}

/* ============================================================
 * ENEMIES — strafe around player, melee attack in range
 * ============================================================ */
function Enemies({
  state,
  onPlayerDamage,
}: {
  state: GameState;
  onPlayerDamage: (amount: number) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const d = Math.min(delta, 0.05);
    const now = performance.now() / 1000;
    const group = groupRef.current;
    if (!group) return;

    state.enemies.forEach((enemy, i) => {
      const toPlayer = new THREE.Vector3().subVectors(state.playerPos, enemy.pos);
      toPlayer.y = 0;
      const dist = toPlayer.length();

      if (dist > ENEMY_ATTACK_RANGE) {
        // Approach + strafe (never bee-line)
        toPlayer.normalize();
        const strafe = new THREE.Vector3(-toPlayer.z, 0, toPlayer.x).multiplyScalar(enemy.strafeDir * 0.6);
        const step = toPlayer.add(strafe).normalize().multiplyScalar(ENEMY_SPEED * d);
        enemy.pos.add(step);
        if (Math.random() < 0.005) enemy.strafeDir *= -1; // occasionally switch strafe side
      } else if (now - enemy.lastAttack >= ENEMY_ATTACK_COOLDOWN) {
        enemy.lastAttack = now;
        onPlayerDamage(ENEMY_DAMAGE);
      }

      // Keep inside arena
      const half = ARENA_SIZE / 2 - 1;
      enemy.pos.x = THREE.MathUtils.clamp(enemy.pos.x, -half, half);
      enemy.pos.z = THREE.MathUtils.clamp(enemy.pos.z, -half, half);

      // Sync mesh
      const mesh = group.children[i];
      if (mesh) {
        mesh.position.copy(enemy.pos);
        mesh.lookAt(state.playerPos.x, enemy.pos.y, state.playerPos.z);
        const hpBar = mesh.getObjectByName("hpBar");
        if (hpBar) hpBar.scale.x = Math.max(0.001, enemy.hp / enemy.maxHp);
      }
    });
  });

  return (
    <group ref={groupRef}>
      {state.enemies.map((e) => (
        <group key={e.id} position={e.pos.toArray()}>
          {/* body */}
          <mesh position={[0, 0, 0]} castShadow>
            <capsuleGeometry args={[0.35, 0.8, 4, 12]} />
            <meshStandardMaterial color="#c0392b" />
          </mesh>
          {/* head */}
          <mesh position={[0, 0.75, 0]} castShadow>
            <sphereGeometry args={[0.25, 12, 12]} />
            <meshStandardMaterial color="#e74c3c" />
          </mesh>
          {/* hp bar background */}
          <mesh position={[0, 1.3, 0]}>
            <planeGeometry args={[1, 0.12]} />
            <meshBasicMaterial color="#333333" />
          </mesh>
          {/* hp bar fill */}
          <mesh name="hpBar" position={[0, 1.3, 0.001]}>
            <planeGeometry args={[1, 0.1]} />
            <meshBasicMaterial color="#2ecc71" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ============================================================
 * BULLETS — moved with refs, collide with enemies
 * ============================================================ */
function Bullets({
  state,
  onEnemyKilled,
}: {
  state: GameState;
  onEnemyKilled: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const d = Math.min(delta, 0.05);
    const group = groupRef.current;
    if (!group) return;

    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i]!;
      b.pos.addScaledVector(b.vel, d);
      b.life -= d;

      let remove = b.life <= 0 || b.pos.lengthSq() > 200 * 200;

      // Wall hit (simple: outside arena)
      const half = ARENA_SIZE / 2;
      if (Math.abs(b.pos.x) > half || Math.abs(b.pos.z) > half || b.pos.y < 0) remove = true;

      // Enemy hit (1.0 unit radius around enemy center)
      if (!remove) {
        for (let j = state.enemies.length - 1; j >= 0; j--) {
          const e = state.enemies[j]!;
          const center = new THREE.Vector3(e.pos.x, e.pos.y + 0.3, e.pos.z);
          if (!b.hitEnemyIds.has(e.id) && b.pos.distanceToSquared(center) < 1.0) {
            e.hp -= b.damage;
            b.hitEnemyIds.add(e.id);
            b.piercesRemaining -= 1;
            remove = b.piercesRemaining <= 0;
            if (e.hp <= 0) {
              state.enemies.splice(j, 1);
              state.kills += 1;
              onEnemyKilled();
            }
            break;
          }
        }
      }

      if (remove) state.bullets.splice(i, 1);
    }

    // Sync meshes
    while (group.children.length > state.bullets.length) group.remove(group.children[0]!);
    state.bullets.forEach((b, i) => {
      let mesh = group.children[i] as THREE.Mesh | undefined;
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 6, 6),
          new THREE.MeshBasicMaterial({ color: "#ffe066" })
        );
        group.add(mesh);
      }
      mesh.position.copy(b.pos);
    });
  });

  return <group ref={groupRef} />;
}

/* ============================================================
 * ENVIRONMENT — floor, sky, walls (solid via position clamp)
 * ============================================================ */
function Environment() {
  const half = ARENA_SIZE / 2;
  return (
    <>
      <color attach="background" args={["#87ceeb"]} />
      <fog attach="fog" args={["#87ceeb", 40, 120]} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[20, 30, 10]} intensity={1.1} castShadow />

      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[ARENA_SIZE, ARENA_SIZE]} />
        <meshStandardMaterial color="#5fae5f" />
      </mesh>

      {/* walls */}
      {[
        { pos: [0, 2, -half] as const, rot: 0 },
        { pos: [0, 2, half] as const, rot: 0 },
        { pos: [-half, 2, 0] as const, rot: Math.PI / 2 },
        { pos: [half, 2, 0] as const, rot: Math.PI / 2 },
      ].map((w, i) => (
        <mesh key={i} position={[w.pos[0], w.pos[1], w.pos[2]]} rotation={[0, w.rot, 0]}>
          <boxGeometry args={[ARENA_SIZE, 4, 0.5]} />
          <meshStandardMaterial color="#8b7d6b" />
        </mesh>
      ))}

      {/* scattered cover blocks */}
      {useMemo(
        () =>
          Array.from({ length: 10 }, (_, i) => ({
            key: i,
            x: (Math.random() - 0.5) * (ARENA_SIZE - 12),
            z: (Math.random() - 0.5) * (ARENA_SIZE - 12),
            s: 1 + Math.random() * 2,
          })),
        []
      ).map((b) => (
        <mesh key={b.key} position={[b.x, b.s / 2, b.z]} castShadow>
          <boxGeometry args={[b.s, b.s, b.s]} />
          <meshStandardMaterial color="#a89f91" />
        </mesh>
      ))}
    </>
  );
}

/* ============================================================
 * MAIN COMPONENT
 * ============================================================ */
interface Shooter1ModeProps {
  username?: string;
  onBack?: () => void;
}

export function Shooter1Mode({ username, onBack }: Shooter1ModeProps) {
  const onExit = onBack;
  const stateRef = useRef<GameState>(createInitialState());
  const state = stateRef.current;

  const [weaponKey, setWeaponKey] = useState<WeaponKey>("rifle");
  const weaponKeyRef = useRef<WeaponKey>("rifle");
  weaponKeyRef.current = weaponKey;

  const [ammoInMag, setAmmoInMag] = useState(WEAPONS.rifle.magazineSize);
  const ammoRef = useRef(WEAPONS.rifle.magazineSize);
  ammoRef.current = ammoInMag;

  const [reloading, setReloading] = useState(false);
  const [playerHp, setPlayerHp] = useState(100);
  const [wave, setWave] = useState(0);
  const [kills, setKills] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [locked, setLocked] = useState(false);
  const [pierceStatus, setPierceStatus] = useState({ active: false, cooldownRemaining: 0 });

  // Refresh the ability HUD while its active window or cooldown is running.
  useEffect(() => {
    const updatePierceStatus = () => {
      const now = performance.now() / 1000;
      const s = stateRef.current;
      setPierceStatus({
        active: now < s.pierceActiveUntil,
        cooldownRemaining: Math.max(0, s.pierceCooldownUntil - now),
      });
    };
    updatePierceStatus();
    const interval = window.setInterval(updatePierceStatus, 100);
    return () => window.clearInterval(interval);
  }, []);

  const activatePierce = useCallback(() => {
    const s = stateRef.current;
    const now = performance.now() / 1000;
    if (s.gameOver || now < s.pierceCooldownUntil) return;

    s.pierceActiveUntil = now + PIERCE_DURATION;
    s.pierceCooldownUntil = now + PIERCE_COOLDOWN;

    // Burst in the direction the player is looking, without allowing wall clipping.
    const forward = new THREE.Vector3(-Math.sin(s.yaw), 0, -Math.cos(s.yaw)).normalize();
    s.playerPos.addScaledVector(forward, PIERCE_PUSH_DISTANCE);
    const half = ARENA_SIZE / 2 - 1;
    s.playerPos.x = THREE.MathUtils.clamp(s.playerPos.x, -half, half);
    s.playerPos.z = THREE.MathUtils.clamp(s.playerPos.z, -half, half);

    setPierceStatus({ active: true, cooldownRemaining: PIERCE_COOLDOWN });
  }, []);

  /* ---------- FIRE — edge-triggered, timestamp cooldown ----------
   * Exactly ONE shot per click. Blocked when:
   *   1. reloading (state.reloadingUntil > now)
   *   2. fire-rate cooldown active (now - lastShotTime < fireRateSeconds)
   *   3. magazine empty (auto-reloads instead)
   * There is NO hold-to-fire anywhere — holding the button does nothing.
   */
  const fire = useCallback(() => {
    const s = stateRef.current;
    if (s.gameOver) return;
    const now = performance.now() / 1000;
    const weapon = WEAPONS[weaponKeyRef.current];

    if (now < s.reloadingUntil) return;                          // hard reload block
    if (now - s.lastShotTime < weapon.fireRateSeconds) return;   // fire-rate cooldown

    if (ammoRef.current <= 0) {
      startReload();
      return;
    }

    s.lastShotTime = now;

    // Consume exactly 1 ammo
    const newAmmo = ammoRef.current - 1;
    ammoRef.current = newAmmo;
    setAmmoInMag(newAmmo);

    // Spawn bullet from camera direction
    const dir = new THREE.Vector3(
      -Math.sin(s.yaw) * Math.cos(s.pitch),
      Math.sin(s.pitch),
      -Math.cos(s.yaw) * Math.cos(s.pitch)
    ).normalize();

    const piercing = now < s.pierceActiveUntil;
    s.bullets.push({
      id: s.nextId++,
      pos: s.playerPos.clone().addScaledVector(dir, 0.5),
      vel: dir.multiplyScalar(weapon.bulletSpeed),
      life: 3,
      damage: weapon.damage * (piercing ? PIERCE_DAMAGE_MULTIPLIER : 1),
      piercesRemaining: piercing ? PIERCE_MAX_ENEMIES : 1,
      hitEnemyIds: new Set<number>(),
    });

    if (newAmmo <= 0) startReload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- RELOAD — during reload, fire() is fully blocked ---------- */
  const startReload = useCallback(() => {
    const s = stateRef.current;
    const now = performance.now() / 1000;
    if (now < s.reloadingUntil) return; // already reloading
    const weapon = WEAPONS[weaponKeyRef.current];
    s.reloadingUntil = now + weapon.reloadSeconds;
    setReloading(true);
    setTimeout(() => {
      const w = WEAPONS[weaponKeyRef.current];
      ammoRef.current = w.magazineSize;
      setAmmoInMag(w.magazineSize);
      setReloading(false);
    }, weapon.reloadSeconds * 1000);
  }, []);

  /* ---------- INPUT: keyboard + click-to-shoot ---------- */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      state.keys[e.code] = true;
      if (e.code === "KeyR") startReload();
      if (e.code === "KeyE" && !e.repeat) activatePierce();
      if (e.code === "Digit1") switchWeapon("rifle");
      if (e.code === "Digit2") switchWeapon("pistol");
      if (e.code === "Digit3") switchWeapon("ak47");
    };
    const onKeyUp = (e: KeyboardEvent) => {
      state.keys[e.code] = false;
    };
    // Only fires on a real click — one shot per press, never on hold
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0 && document.pointerLockElement) fire();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousedown", onMouseDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activatePierce, fire, startReload]);

  const switchWeapon = (key: WeaponKey) => {
    const s = stateRef.current;
    setWeaponKey(key);
    weaponKeyRef.current = key;
    ammoRef.current = WEAPONS[key].magazineSize;
    setAmmoInMag(WEAPONS[key].magazineSize);
    s.reloadingUntil = 0;
    setReloading(false);
  };

  /* ---------- WAVE MANAGEMENT ---------- */
  useEffect(() => {
    spawnWave(state);
    setWave(state.wave);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onEnemyKilled = useCallback(() => {
    setKills(stateRef.current.kills);
    // Next wave when all dead — enemies get +HP each wave
    if (stateRef.current.enemies.length === 0) {
      spawnWave(stateRef.current);
      setWave(stateRef.current.wave);
    }
  }, []);

  const onPlayerDamage = useCallback((amount: number) => {
    const s = stateRef.current;
    if (s.gameOver) return;
    s.playerHp = Math.max(0, s.playerHp - amount);
    setPlayerHp(s.playerHp);
    if (s.playerHp <= 0) {
      s.gameOver = true;
      setGameOver(true);
      document.exitPointerLock?.();
    }
  }, []);

  const restart = () => {
    const fresh = createInitialState();
    Object.assign(stateRef.current, fresh);
    spawnWave(stateRef.current);
    setPlayerHp(100);
    setKills(0);
    setWave(1);
    setGameOver(false);
    switchWeapon("rifle");
    setPierceStatus({ active: false, cooldownRemaining: 0 });
  };

  const weapon = WEAPONS[weaponKey];

  return (
    <div data-shooter1-root style={{ position: "fixed", inset: 0, background: "#000", zIndex: 40 }}>
      <Canvas
        shadows
        camera={{ fov: 75, near: 0.1, far: 300 }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener("click", () => {
            if (!document.pointerLockElement) gl.domElement.requestPointerLock();
          });
          document.addEventListener("pointerlockchange", () => {
            setLocked(document.pointerLockElement === gl.domElement);
          });
        }}
      >
        <Environment />
        <PlayerController state={state} />
        <Enemies state={state} onPlayerDamage={onPlayerDamage} />
        <Bullets state={state} onEnemyKilled={onEnemyKilled} />
      </Canvas>

      {/* Crosshair */}
      <div style={{
        position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)",
        width: 8, height: 8, borderRadius: "50%", background: weapon.color,
        boxShadow: `0 0 6px ${weapon.color}`, pointerEvents: "none",
      }} />

      {/* HUD */}
      <div style={{ position: "absolute", top: 16, left: 16, color: "#fff", fontFamily: "monospace", textShadow: "0 1px 3px #000" }}>
        <div style={{ fontSize: 20 }}>HP: {playerHp}</div>
        <div>{username ? `${username} · ` : ""}Wave: {wave} · Kills: {kills}</div>
        <div>Enemies left: {state.enemies.length}</div>
      </div>

      <div style={{ position: "absolute", bottom: 16, right: 16, color: "#fff", fontFamily: "monospace", textAlign: "right", textShadow: "0 1px 3px #000" }}>
        <div style={{ fontSize: 18, color: weapon.color }}>{weapon.name}</div>
        <div style={{ fontSize: 24 }}>{reloading ? "RELOADING…" : `${ammoInMag} / ${weapon.magazineSize}`}</div>
        <div style={{ opacity: 0.7, fontSize: 12 }}>1 Rifle · 2 Pistol · 3 AK-47 · R Reload</div>
      </div>

      {/* Pierce ability bar */}
      <div style={{
        position: "absolute", bottom: 20, left: "50%", transform: "translateX(-50%)",
        width: "min(360px, calc(100vw - 48px))", color: "#fff", fontFamily: "monospace",
        pointerEvents: "none", textShadow: "0 1px 3px #000",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 13, fontWeight: 700, letterSpacing: 1 }}>
          <span style={{ color: pierceStatus.active ? "#58f6ff" : "#fff" }}>E · PIERCE</span>
          <span>{pierceStatus.active ? "ACTIVE · 2.5× DAMAGE" : pierceStatus.cooldownRemaining > 0 ? `RECHARGING · ${pierceStatus.cooldownRemaining.toFixed(1)}s` : "READY"}</span>
        </div>
        <div style={{ height: 14, padding: 2, border: "1px solid #58f6ff", background: "rgba(1, 10, 22, 0.82)", boxShadow: pierceStatus.active ? "0 0 14px #58f6ff" : "0 0 6px rgba(88,246,255,.45)" }}>
          <div style={{
            width: `${pierceStatus.active ? 100 : Math.max(0, 100 - (pierceStatus.cooldownRemaining / PIERCE_COOLDOWN) * 100)}%`,
            height: "100%", transition: "width 100ms linear", background: pierceStatus.active ? "linear-gradient(90deg, #58f6ff, #f5ff73)" : "#2589ae",
          }} />
        </div>
        <div style={{ marginTop: 6, textAlign: "center", fontSize: 11, opacity: 0.86 }}>Pierce up to 10 enemies · forward burst</div>
      </div>


      {/* Click-to-play overlay */}
      {!locked && !gameOver && (
        <div
          onClick={() => {
            const c = document.querySelector<HTMLCanvasElement>("[data-shooter1-root] canvas");
            if (c && !document.pointerLockElement) {
              try {
                const r = c.requestPointerLock() as unknown;
                if (r && typeof (r as Promise<void>).catch === "function") (r as Promise<void>).catch(() => {});
              } catch { /* ignore */ }
            }
          }}
          style={{
          position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
          background: "rgba(0,0,0,0.6)", color: "#fff", fontFamily: "monospace", fontSize: 22, cursor: "pointer",
        }}>
          Click the game to lock your mouse and play
        </div>
      )}

      {onExit && (
        <button
          onClick={(e) => { e.stopPropagation(); if (document.pointerLockElement) document.exitPointerLock(); onExit(); }}
          style={{ position: "absolute", top: 16, left: 16, zIndex: 60, padding: "8px 14px", cursor: "pointer", background: "rgba(1,10,22,0.85)", color: "#58f6ff", border: "1px solid #58f6ff", fontFamily: "monospace", fontSize: 14 }}
        >
          ← Back (press Esc first to free mouse)
        </button>
      )}

      {/* Game over */}
      {gameOver && (
        <div style={{
          position: "absolute", inset: 0, display: "flex", flexDirection: "column", gap: 16,
          alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.75)",
          color: "#fff", fontFamily: "monospace",
        }}>
          <div style={{ fontSize: 36 }}>GAME OVER</div>
          <div>Survived to wave {wave} · {kills} kills</div>
          <button onClick={restart} style={{ padding: "10px 24px", fontSize: 18, cursor: "pointer" }}>
            Restart
          </button>
        </div>
      )}
    </div>
  );
}

export default Shooter1Mode;
