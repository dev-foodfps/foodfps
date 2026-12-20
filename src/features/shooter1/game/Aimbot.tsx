import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

interface AimbotProps {
  enabled: boolean;
  controlsRef: React.MutableRefObject<any>;
  enemyPositionsRef: React.MutableRefObject<[number, number, number][]>;
  enemyHealths: number[];
  onShoot: () => void;
  fireRateSeconds: number;
}

export const Aimbot = ({
  enabled,
  controlsRef,
  enemyPositionsRef,
  enemyHealths,
  onShoot,
  fireRateSeconds,
}: AimbotProps) => {
  const lastAimbotShot = useRef<number>(0);
  const { camera } = useThree();

  useFrame(() => {
    if (!enabled || !controlsRef.current) return;

    const positions = enemyPositionsRef.current;
    if (!positions || positions.length === 0) return;

    // Find nearest alive enemy
    let nearestDist = Infinity;
    let nearestIdx = -1;
    const camPos = camera.position;

    for (let i = 0; i < positions.length; i++) {
      if ((enemyHealths[i] ?? 0) <= 0) continue;
      const ep = positions[i]!;
      const dx = ep[0] - camPos.x;
      const dy = (ep[1] + 0.85) - camPos.y; // aim at head height
      const dz = ep[2] - camPos.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIdx = i;
      }
    }

    if (nearestIdx < 0) return;

    const target = positions[nearestIdx]!;
    const targetPos = new THREE.Vector3(target[0], target[1] + 0.85, target[2]);

    // Smoothly rotate camera to look at target
    const direction = new THREE.Vector3().subVectors(targetPos, camPos).normalize();
    const targetQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, -1),
      direction
    );

    // Apply rotation to controls object
    const obj = controlsRef.current.getObject();
    if (obj) {
      obj.quaternion.slerp(targetQuat, 0.15);
    }

    // Auto-fire at fire rate
    const now = performance.now();
    const cooldownMs = Math.max(fireRateSeconds * 1000, 150);
    if (now - lastAimbotShot.current >= cooldownMs && nearestDist < 100) {
      lastAimbotShot.current = now;
      onShoot();
    }
  });

  return null;
};
