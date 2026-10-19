import { useRef, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import * as THREE from "three";

const PISTOL_IMAGE = "data:image/jpeg;base64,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";

interface WeaponPickupProps {
  position: [number, number, number];
  onPickup: () => void;
  playerPosition: THREE.Vector3 | undefined;
  collected: boolean;
}

export const WeaponPickup = ({ position, onPickup, collected }: WeaponPickupProps) => {
  const groupRef = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const hasPickedUp = useRef(false);
  
  // Create texture from base64
  const texture = useMemo(() => {
    const loader = new THREE.TextureLoader();
    return loader.load(PISTOL_IMAGE);
  }, []);
  
  useFrame(() => {
    if (groupRef.current && !collected && !hasPickedUp.current) {
      // Floating animation
      groupRef.current.position.y = position[1] + Math.sin(Date.now() * 0.002) * 0.15;
      
      // Check for player collision using camera position
      const distance = Math.sqrt(
        Math.pow(position[0] - camera.position.x, 2) +
        Math.pow(position[2] - camera.position.z, 2)
      );
      
      if (distance < 3) {
        hasPickedUp.current = true;
        onPickup();
      }
    }
  });

  if (collected) return null;

  return (
    <group ref={groupRef} position={position}>
      {/* Glow effect */}
      <pointLight intensity={2} distance={8} color="#ffcc00" />
      
      {/* Pistol image billboard - always faces camera */}
      <Billboard>
        <mesh>
          <planeGeometry args={[1.5, 1.2]} />
          <meshStandardMaterial 
            map={texture}
            transparent
            emissive="#ffcc00"
            emissiveIntensity={0.3}
          />
        </mesh>
      </Billboard>
      
      {/* Floating ring indicator */}
      <mesh position={[0, -0.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.8, 0.03, 8, 32]} />
        <meshStandardMaterial 
          color="#ffcc00"
          emissive="#ffcc00"
          emissiveIntensity={0.8}
          transparent
          opacity={0.6}
        />
      </mesh>
    </group>
  );
};