import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { enemyBulletHitsWall3D } from "@/lib/wallRegistry3d";

interface BulletProps {
  paused?: boolean | undefined;
  position: [number, number, number];
  direction: [number, number, number];
  isEnemy?: boolean | undefined;
  onRemove: () => void;
  onPlayerHit?: (() => void) | undefined;
  onEnemyHit?: ((enemyIndex: number) => void) | undefined;
  playerPosition?: THREE.Vector3 | undefined;
  enemyPositions?: [number, number, number][] | undefined;
  // PVP: Other player positions to check for hits
  otherPlayerPositions?: { id: string; position: THREE.Vector3; userId: string }[] | undefined;
  // PVP: Callback when hitting another player
  onPVPPlayerHit?: ((targetUserId: string) => void) | undefined;
}

export const Bullet = ({
  paused = false,
  position,
  direction,
  isEnemy = false,
  onRemove,
  onPlayerHit,
  onEnemyHit,
  playerPosition,
  enemyPositions,
  otherPlayerPositions,
  onPVPPlayerHit,
}: BulletProps) => {
  const meshRef = useRef<THREE.Mesh>(null);

  // SLOWER BULLETS for better gameplay feel - both player and enemy bullets travel slower
  // Player bullets: 0.8 (was 2.0, way too fast)
  // Enemy bullets: 0.1 (was 0.15, slightly slower for dodging)
  const speed = isEnemy ? 0.1 : 0.8;

  // Avoid per-frame allocations
  const velocity = useMemo(() => new THREE.Vector3(...direction).normalize().multiplyScalar(speed), [direction, speed]);
  const tmp = useRef(new THREE.Vector3());

  const lifetime = useRef(0);
  const hasHit = useRef(false);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (paused || !mesh || hasHit.current) return;

    // Move bullet
    mesh.position.add(velocity);

    // Enemy bullets are stopped by built walls (each hit damages the wall).
    if (isEnemy && enemyBulletHitsWall3D(mesh.position.x, mesh.position.z)) {
      hasHit.current = true;
      onRemove();
      return;
    }

    // Check collision with player for enemy bullets
    if (isEnemy && onPlayerHit && playerPosition) {
      const dx = mesh.position.x - playerPosition.x;
      const dy = mesh.position.y - playerPosition.y;
      const dz = mesh.position.z - playerPosition.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      // Within 0.5 units
      if (distSq < 0.25) {
        hasHit.current = true;
        onPlayerHit();
        onRemove();
        return;
      }
    }

    // PVP: Check collision with other players
    if (!isEnemy && otherPlayerPositions && otherPlayerPositions.length > 0 && onPVPPlayerHit) {
      const bx = mesh.position.x;
      const by = mesh.position.y;
      const bz = mesh.position.z;

      // Hit radius for players - increased for better hit detection
      const hitDistSq = 2.25; // 1.5 unit radius squared

      for (const player of otherPlayerPositions) {
        const px = player.position.x;
        const py = player.position.y + 0.7; // Adjust for player model center
        const pz = player.position.z;

        const dx = bx - px;
        const dy = by - py;
        const dz = bz - pz;
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq < hitDistSq) {
          hasHit.current = true;
          console.log('[PVP] Hit player:', player.userId, 'at distance:', Math.sqrt(distSq));
          onPVPPlayerHit(player.userId);
          onRemove();
          return;
        }
      }
    }

    // Check collision with enemies for player bullets (non-PVP)
    if (!isEnemy && onEnemyHit && enemyPositions) {
      const bx = mesh.position.x;
      const by = mesh.position.y;
      const bz = mesh.position.z;

      // Within 1.2 units of enemy center (~y+0.4) - increased for better hit detection
      const hitDistSq = 1.44;

      for (let i = 0; i < enemyPositions.length; i++) {
        const epos = enemyPositions[i]!;
        const ex = epos[0];
        const ey = epos[1] + 0.4;
        const ez = epos[2];

        const dx = bx - ex;
        const dy = by - ey;
        const dz = bz - ez;
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq < hitDistSq) {
          hasHit.current = true;
          onEnemyHit(i);
          onRemove();
          return;
        }
      }
    }

    // Remove after 3 seconds or if too far
    lifetime.current += delta;
    if (lifetime.current > 3 || mesh.position.lengthSq() > 100 * 100) {
      onRemove();
    }

    // Keep tmp ref "used" so TS doesn't tree-shake it unexpectedly in some builds
    tmp.current.set(0, 0, 0);
  });

  return (
    <mesh ref={meshRef} position={position} frustumCulled>
      <sphereGeometry args={[0.05, 6, 6]} />
      <meshStandardMaterial
        color={isEnemy ? "#ff4444" : "#ffff00"}
        emissive={isEnemy ? "#ff4444" : "#ffff00"}
        emissiveIntensity={1}
      />
    </mesh>
  );
};
