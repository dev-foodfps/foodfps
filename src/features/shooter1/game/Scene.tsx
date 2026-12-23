import { useMemo, useRef, useState, useEffect } from "react";
import { matchPotionActive, matchPotionDamage, wanderEnemy } from "@/lib/matchPotions";
import { pushOutOfWalls3D } from "@/lib/wallRegistry3d";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Bullet } from "./Bullet";
import { WeaponPickup } from "./WeaponPickup";
import { FortniteEnvironment } from "./FortniteEnvironment";
import { DestructibleStructure } from "./DestructibleStructure";
import { PVPArena } from "./PVPArena";

interface SceneProps {
  paused?: boolean | undefined;
  onHit: () => void;
  shooting: boolean;
  onPlayerHit: () => void;
  controlsRef: React.MutableRefObject<any>;
  playerShootTrigger: number;
  spectatorMode: boolean;
  onWeaponPickup: () => void;
  weaponCollected: boolean;
  currentWeapon: "rifle" | "pistol" | "ak47";
  weaponDamage: number;
  mousePosition?: { x: number; y: number } | undefined;
  canvasSize?: { width: number; height: number } | undefined;
  onDamageDealt?: ((damage: number, position: [number, number, number], isKill: boolean) => void) | undefined;
  spawnedEnemyCount?: number | undefined;
  isPVPMode?: boolean | undefined;
  otherPlayerPositions?: { id: string; position: THREE.Vector3; userId: string }[] | undefined;
  onPVPHit?: ((targetUserId: string, damage: number, gunId?: string) => void) | undefined;
  pvpGunId?: string | undefined;
  externalEnemyPositionsRef?: React.MutableRefObject<[number, number, number][]> | undefined;
  externalEnemyHealthsRef?: React.MutableRefObject<number[]> | undefined;
}

interface BulletData {
  id: number;
  position: [number, number, number];
  direction: [number, number, number];
  isEnemy: boolean;
  damage?: number | undefined;
  gunId?: string | undefined;
}

const STRAFE_RANGE = 3;

// Health bar that floats above enemy and always faces camera - with numeric display
const EnemyHealthBar = ({ health, maxHealth = 3000 }: { health: number; maxHealth?: number }) => {
  const groupRef = useRef<THREE.Group>(null);
  const healthPercent = health / maxHealth;
  
  useFrame(({ camera }) => {
    if (groupRef.current) {
      // Make health bar always face the camera
      groupRef.current.quaternion.copy(camera.quaternion);
    }
  });
  
  return (
    <group ref={groupRef} position={[0, 1.5, 0]}>
      {/* Background bar */}
      <mesh position={[0, 0, 0]}>
        <planeGeometry args={[0.8, 0.1]} />
        <meshBasicMaterial color="#333333" transparent opacity={0.8} />
      </mesh>
      {/* Health fill - offset to left-align */}
      <mesh position={[(healthPercent - 1) * 0.4, 0, 0.001]}>
        <planeGeometry args={[0.78 * healthPercent, 0.08]} />
        <meshBasicMaterial 
          color={healthPercent > 0.5 ? "#22cc22" : healthPercent > 0.25 ? "#cccc22" : "#cc2222"} 
        />
      </mesh>
      {/* Border */}
      <lineSegments position={[0, 0, 0.002]}>
        <edgesGeometry args={[new THREE.PlaneGeometry(0.82, 0.12)]} />
        <lineBasicMaterial color="#ffffff" />
      </lineSegments>
      {/* Health text background */}
      <mesh position={[0, 0.15, 0]}>
        <planeGeometry args={[0.5, 0.12]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.7} />
      </mesh>
    </group>
  );
};

const Target = ({
  position,
  controlsRef,
  onEnemyShoot,
  spectatorMode,
  health,
  maxHealth,
  id,
  onPositionUpdate,
}: {
  position: [number, number, number];
  controlsRef: React.MutableRefObject<any>;
  onEnemyShoot: (pos: [number, number, number], dir: [number, number, number]) => void;
  spectatorMode: boolean;
  health: number;
  maxHealth: number;
  id: number;
  onPositionUpdate: (id: number, pos: [number, number, number]) => void;
}) => {
  const [shooting, setShooting] = useState(false);
  const groupRef = useRef<THREE.Group>(null);
  const lastShotTime = useRef(Math.random() * -3);
  const shootInterval = useRef(0.9 + Math.random() * 0.6);

  const strafePhase = useRef(Math.random() * Math.PI * 2);
  const baseX = useRef(position[0]);

  useFrame((state, delta) => {
    if (!groupRef.current || health <= 0) return;

    const playerPos = state.camera.position;
    const enemyPos = groupRef.current.position;
    const currentTime = state.clock.getElapsedTime();

    if (!spectatorMode && matchPotionActive("invisibility")) {
      wanderEnemy(enemyPos, delta / 20);
      enemyPos.x = Math.max(-40, Math.min(40, enemyPos.x));
      enemyPos.z = Math.max(-40, Math.min(40, enemyPos.z));
      pushOutOfWalls3D(enemyPos);
      onPositionUpdate(id, [enemyPos.x, enemyPos.y, enemyPos.z]);
      return;
    }

    if (!spectatorMode) {
      const strafeOffset = Math.sin(currentTime * 1.2 + strafePhase.current) * STRAFE_RANGE;
      enemyPos.x = baseX.current + strafeOffset;
      onPositionUpdate(id, [enemyPos.x, enemyPos.y, enemyPos.z]);
    }

    // Face player
    groupRef.current.rotation.y = Math.atan2(playerPos.x - enemyPos.x, playerPos.z - enemyPos.z);

    // Shoot at player (less frequent)
    if (!spectatorMode && health > 0 && controlsRef.current) {
      if (currentTime - lastShotTime.current >= shootInterval.current) {
        lastShotTime.current = currentTime;

        const direction = new THREE.Vector3().subVectors(playerPos, enemyPos).normalize();
        const spread = 0.08;
        direction.x += (Math.random() - 0.5) * spread;
        direction.y += (Math.random() - 0.5) * spread;
        direction.z += (Math.random() - 0.5) * spread;
        direction.normalize();

        setShooting(true);
        onEnemyShoot([enemyPos.x, enemyPos.y + 0.85, enemyPos.z], [direction.x, direction.y, direction.z]);
        setTimeout(() => setShooting(false), 120);
      }
    }
  });

  if (health <= 0) return null;

  return (
    <group ref={groupRef} position={position}>
      {shooting && <pointLight position={[0, 0.85, 0.3]} intensity={0.6} distance={3} color="#ff4444" />}

      {/* Health Bar floating above enemy with health number */}
      <EnemyHealthBar health={health} maxHealth={maxHealth} />

      <mesh position={[0, 0.85, 0]}>
        <sphereGeometry args={[0.15, 10, 10]} />
        <meshStandardMaterial color="#ff4444" emissive="#ff4444" emissiveIntensity={0.25} />
      </mesh>

      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[0.4, 0.6, 0.25]} />
        <meshStandardMaterial color="#cc2222" emissive="#cc2222" emissiveIntensity={0.15} />
      </mesh>

      <mesh position={[-0.12, -0.35, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 0.7, 6]} />
        <meshStandardMaterial color="#cc2222" />
      </mesh>
      <mesh position={[0.12, -0.35, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 0.7, 6]} />
        <meshStandardMaterial color="#cc2222" />
      </mesh>
    </group>
  );
};
// Note: ENEMY_POSITIONS constant moved inside component as BASE_ENEMY_POSITIONS

export const Scene = ({
  paused = false,
  onHit,
  onPlayerHit,
  controlsRef,
  playerShootTrigger,
  spectatorMode,
  onWeaponPickup,
  weaponCollected,
  currentWeapon,
  weaponDamage,
  mousePosition,
  canvasSize,
  onDamageDealt,
  spawnedEnemyCount = 0, // Default to 0 extra enemies
  isPVPMode = false, // Default to normal mode
  otherPlayerPositions = [],
  onPVPHit,
  externalEnemyPositionsRef,
  externalEnemyHealthsRef,
  pvpGunId,
}: SceneProps) => {
  const [bullets, setBullets] = useState<BulletData[]>([]);
  const bulletIdCounter = useRef(0);

  // =====================================================================
  // ENEMY SPAWN SYSTEM
  // Base enemies (always present) + dynamically spawned enemies from /spawn command
  // =====================================================================
  const BASE_ENEMY_POSITIONS: [number, number, number][] = [
    [-4, 0.7, -14],
    [-2, 0.7, -16],
    [0, 0.7, -15],
    [2, 0.7, -16],
    [4, 0.7, -14],
  ];
  
  // Generate random positions for spawned enemies
  const generateSpawnPositions = (count: number): [number, number, number][] => {
    const positions: [number, number, number][] = [];
    for (let i = 0; i < count; i++) {
      // Random position in a wide area around the map
      const x = (Math.random() - 0.5) * 60; // -30 to +30
      const z = -10 - Math.random() * 40;   // -10 to -50 (in front of player)
      positions.push([x, 0.7, z]);
    }
    return positions;
  };
  
  // Combine base enemies with spawned enemies
  const [spawnedPositions, setSpawnedPositions] = useState<[number, number, number][]>([]);
  
  // Update spawned positions when count changes
  useEffect(() => {
    setSpawnedPositions(generateSpawnPositions(spawnedEnemyCount));
  }, [spawnedEnemyCount]);
  
  // All enemy positions (base + spawned)
  const allEnemyPositions = useMemo(() => {
    return [...BASE_ENEMY_POSITIONS, ...spawnedPositions];
  }, [spawnedPositions]);

  // Wave counter for progressive difficulty
  const [waveCount, setWaveCount] = useState(0);
  
  // Base health is 3000, +100 per wave
  const currentMaxHealth = 3000 + (waveCount * 100);

  const [enemyHealths, setEnemyHealths] = useState<number[]>(allEnemyPositions.map(() => 3000));
  
  // PERF: ref for tracking actual enemy positions (no React state updates per frame)
  const enemyPositionsRef = useRef<[number, number, number][]>(
    allEnemyPositions.map((p) => [...p] as [number, number, number])
  );
  
  // Update ref when enemy positions change
  useEffect(() => {
    enemyPositionsRef.current = allEnemyPositions.map((p) => [...p] as [number, number, number]);
    if (externalEnemyPositionsRef) {
      externalEnemyPositionsRef.current = enemyPositionsRef.current;
    }
  }, [allEnemyPositions, externalEnemyPositionsRef]);
  
  const handleEnemyPositionUpdate = (id: number, pos: [number, number, number]) => {
    if (enemyPositionsRef.current[id]) {
      enemyPositionsRef.current[id] = pos;
    }
    if (externalEnemyPositionsRef?.current?.[id]) {
      externalEnemyPositionsRef.current[id] = pos;
    }
  };
  
  // Update healths when enemy count changes
  useEffect(() => {
    setEnemyHealths(allEnemyPositions.map(() => currentMaxHealth));
  }, [allEnemyPositions.length, currentMaxHealth]);

  // Sync enemy healths to external ref
  useEffect(() => {
    if (externalEnemyHealthsRef) {
      externalEnemyHealthsRef.current = enemyHealths;
    }
  }, [enemyHealths, externalEnemyHealthsRef]);

  // Respawn all enemies when all are dead - with increased health
  useEffect(() => {
    const allDead = enemyHealths.every((h) => h <= 0);
    if (!allDead) return;

    const timer = setTimeout(() => {
      // Increase wave count for next spawn
      setWaveCount(prev => prev + 1);
      const newMaxHealth = 3000 + ((waveCount + 1) * 100);
      setEnemyHealths(allEnemyPositions.map(() => newMaxHealth));
      enemyPositionsRef.current = allEnemyPositions.map((p) => [...p] as [number, number, number]);
    }, 1500);

    return () => clearTimeout(timer);
  }, [enemyHealths, allEnemyPositions]);

  // Shooting: cursor-raycast when not pointer-locked; camera direction when pointer-locked
  const lastShootTriggerRef = useRef(playerShootTrigger);
  useEffect(() => {
    // Fire exactly once per trigger change; other prop changes (cursor, canvas size) must not spawn bullets.
    if (playerShootTrigger === lastShootTriggerRef.current) return;
    lastShootTriggerRef.current = playerShootTrigger;
    if (playerShootTrigger <= 0 || !controlsRef.current) return;

    const camera = controlsRef.current.getObject();
    const direction = new THREE.Vector3();

    const isPointerLocked = document.pointerLockElement !== null;

    if (!isPointerLocked && mousePosition && canvasSize?.width && canvasSize?.height) {
      const ndcX = (mousePosition.x / canvasSize.width) * 2 - 1;
      const ndcY = -(mousePosition.y / canvasSize.height) * 2 + 1;

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
      direction.copy(raycaster.ray.direction);
    } else {
      camera.getWorldDirection(direction);
    }

    const position = camera.position.clone().add(direction.clone().multiplyScalar(0.5));

    setBullets((prev) => [
      ...prev,
      {
        id: bulletIdCounter.current++,
        position: [position.x, position.y, position.z],
        direction: [direction.x, direction.y, direction.z],
        isEnemy: false,
        damage: isPVPMode ? weaponDamage : matchPotionDamage(weaponDamage),
        gunId: pvpGunId,
      },
    ]);
  }, [playerShootTrigger, controlsRef, mousePosition, canvasSize]);

  const handleEnemyShoot = (pos: [number, number, number], dir: [number, number, number]) => {
    setBullets((prev) => [
      ...prev,
      {
        id: bulletIdCounter.current++,
        position: pos,
        direction: dir,
        isEnemy: true,
      },
    ]);
  };

  const removeBullet = (id: number) => setBullets((prev) => prev.filter((b) => b.id !== id));

  // PVP: Handle bullet hitting another player
  const handleBulletHitPlayer = (targetUserId: string, gunId?: string) => {
    if (onPVPHit) {
      // PVP damage values: Rifle=1, Pistol=2, AK47=5 (as requested)
      const pvpDamage = currentWeapon === 'rifle' ? 1 : currentWeapon === 'pistol' ? 2 : 5;
      onPVPHit(targetUserId, pvpDamage, gunId);
    }
  };

  const handleBulletHitEnemy = (enemyIndex: number, damage: number) => {
    const enemyPos = enemyPositionsRef.current[enemyIndex];
    
    setEnemyHealths((prev) => {
      if (prev[enemyIndex]! <= 0) return prev;
      const next = [...prev];
      const newHealth = Math.max(0, next[enemyIndex]! - damage);
      const isKill = newHealth === 0;
      next[enemyIndex] = newHealth;
      
      // Report damage dealt with position for visual feedback
      if (onDamageDealt && enemyPos) {
        onDamageDealt(damage, enemyPos, isKill);
      }
      
      if (isKill) onHit();
      return next;
    });
  };

  // Small snapshot for Bullet (5 items)
  const enemyPositionsSnapshot = useMemo(() => [...enemyPositionsRef.current], [enemyHealths]);

  // Destructible structure positions
  const destructiblePositions = useMemo(() => [
    { pos: [-5, 0, -8] as [number, number, number], type: "wall" as const },
    { pos: [5, 0, -8] as [number, number, number], type: "wall" as const },
    { pos: [-8, 0, -5] as [number, number, number], type: "crate" as const },
    { pos: [8, 0, -5] as [number, number, number], type: "crate" as const },
    { pos: [0, 0, -10] as [number, number, number], type: "barrel" as const },
    { pos: [-3, 0, -12] as [number, number, number], type: "barrel" as const },
    { pos: [3, 0, -12] as [number, number, number], type: "barrel" as const },
    { pos: [-10, 0, 0] as [number, number, number], type: "ramp" as const },
    { pos: [10, 0, 0] as [number, number, number], type: "ramp" as const },
  ], []);

  return (
    <>
      {/* Render PVP Arena for PVP mode, otherwise normal environment */}
      {isPVPMode ? (
        <PVPArena />
      ) : (
        <>
          {/* Fortnite-style environment with textures */}
          <FortniteEnvironment />
          
          {/* Destructible structures - only in non-PVP */}
          {destructiblePositions.map((struct, i) => (
            <DestructibleStructure
              key={`destruct-${i}`}
              position={struct.pos}
              type={struct.type}
              playerPosition={controlsRef.current?.getObject()?.position}
            />
          ))}

          {/* Enemies - only in non-PVP */}
          {allEnemyPositions.map((pos, index) => (
            <Target
              key={`enemy-${index}`}
              id={index}
              position={pos}
              controlsRef={controlsRef}
              onEnemyShoot={handleEnemyShoot}
              spectatorMode={spectatorMode}
              health={enemyHealths[index] ?? currentMaxHealth}
              maxHealth={currentMaxHealth}
              onPositionUpdate={handleEnemyPositionUpdate}
            />
          ))}

          <WeaponPickup
            position={[-22, 1, -22]}
            onPickup={onWeaponPickup}
            playerPosition={controlsRef.current?.getObject()?.position}
            collected={weaponCollected}
          />
        </>
      )}
      
      {/* Bullets work in all modes */}
      {bullets.map((bullet) => (
        <Bullet
          paused={paused}
          key={bullet.id}
          position={bullet.position}
          direction={bullet.direction}
          isEnemy={bullet.isEnemy}
          onRemove={() => removeBullet(bullet.id)}
          onPlayerHit={bullet.isEnemy ? onPlayerHit : undefined}
          onEnemyHit={!bullet.isEnemy && !isPVPMode ? index => handleBulletHitEnemy(index, bullet.damage ?? weaponDamage) : undefined}
          playerPosition={controlsRef.current?.getObject()?.position}
          enemyPositions={!bullet.isEnemy && !isPVPMode ? enemyPositionsSnapshot : undefined}
          // PVP: Pass other player positions and hit callback
          otherPlayerPositions={!bullet.isEnemy && isPVPMode ? otherPlayerPositions : undefined}
          onPVPPlayerHit={!bullet.isEnemy && isPVPMode ? targetId => handleBulletHitPlayer(targetId, bullet.gunId) : undefined}
        />
      ))}
    </>
  );
};
