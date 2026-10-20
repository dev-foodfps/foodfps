import { useRef, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import * as THREE from "three";

import { GUNS, GUN_RARITY_CONFIG } from "../weaponCatalog";
import type { GunDefinition, GunRarity } from "../weaponCatalog";
export { GUNS, GUN_RARITY_CONFIG } from "../weaponCatalog";
export type { GunDefinition, GunRarity } from "../weaponCatalog";

// Rarity spawn weights (higher = more common)
// Common: 40, Uncommon: 25, Rare: 15, Epic: 10, Legendary: 5, Mythic: 3, Exotic: 1.5, Godly: 0.5
const RARITY_WEIGHTS: Record<GunRarity, number> = {
  common: 40,
  uncommon: 25,
  rare: 15,
  epic: 10,
  legendary: 5,
  mythic: 3,
  exotic: 1.5,
  godly: 0.5,
  owner: 0, // Never spawns naturally
};

// Get a weighted random gun based on rarity
export const getWeightedRandomGun = (): GunDefinition => {
  const availableGuns = GUNS.filter(g => !g.ownerOnly);
  
  // Calculate total weight
  let totalWeight = 0;
  for (const gun of availableGuns) {
    totalWeight += RARITY_WEIGHTS[gun.rarity] || 0;
  }
  
  // Pick random
  let random = Math.random() * totalWeight;
  for (const gun of availableGuns) {
    random -= RARITY_WEIGHTS[gun.rarity] || 0;
    if (random <= 0) {
      return gun;
    }
  }
  
  // Fallback to first common gun
  return availableGuns.find(g => g.rarity === 'common') || availableGuns[0];
};

interface GunPickupProps {
  gun: GunDefinition;
  position: [number, number, number];
  onPickup: (gun: GunDefinition) => void;
  collected: boolean;
}

export const GunPickup = ({ gun, position, onPickup, collected }: GunPickupProps) => {
  const groupRef = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const hasPickedUp = useRef(false);
  const floatOffset = useMemo(() => Math.random() * Math.PI * 2, []);
  
  useFrame(({ clock }) => {
    if (groupRef.current && !collected && !hasPickedUp.current) {
      // Floating and rotating animation
      const t = clock.getElapsedTime();
      groupRef.current.position.y = position[1] + Math.sin(t * 2 + floatOffset) * 0.4;
      groupRef.current.rotation.y = t * 1.5;
      
      // Check for player collision
      const distance = Math.sqrt(
        Math.pow(position[0] - camera.position.x, 2) +
        Math.pow(position[2] - camera.position.z, 2)
      );
      
      if (distance < 3) {
        hasPickedUp.current = true;
        onPickup(gun);
      }
    }
  });

  if (collected) return null;

  const rarityConfig = GUN_RARITY_CONFIG[gun.rarity] || GUN_RARITY_CONFIG.common;
  const glowIntensity = rarityConfig.glow;
  const scale = rarityConfig.scale;
  const gunColor = rarityConfig.color;

  return (
    <group ref={groupRef} position={position} scale={scale}>
      {/* Large glowing pillar of light */}
      <mesh position={[0, 4, 0]}>
        <cylinderGeometry args={[0.4, 1, 10, 12]} />
        <meshStandardMaterial 
          color={gunColor}
          emissive={gunColor}
          emissiveIntensity={1.5}
          transparent
          opacity={0.4}
        />
      </mesh>
      
      {/* Glow effect - much stronger */}
      <pointLight intensity={glowIntensity * 4} distance={25} color={gunColor} />
      <spotLight 
        position={[0, 12, 0]} 
        angle={0.4} 
        penumbra={0.5} 
        intensity={glowIntensity * 6} 
        color={gunColor}
        target-position={[0, 0, 0]}
      />
      
      {/* Enhanced Gun Model - Weapon-type specific */}
      <group>
        {/* Main receiver body */}
        <mesh castShadow position={[0, 0, 0]}>
          <boxGeometry args={[1.6, 0.4, 0.3]} />
          <meshStandardMaterial 
            color={gunColor}
            emissive={gunColor}
            emissiveIntensity={0.6}
            metalness={0.95}
            roughness={0.05}
          />
        </mesh>
        
        {/* Upper receiver - sleek angular */}
        <mesh position={[0.1, 0.24, 0]} castShadow>
          <boxGeometry args={[1.3, 0.1, 0.22]} />
          <meshStandardMaterial color="#0d0d0d" metalness={0.95} roughness={0.1} />
        </mesh>
        
        {/* Rail system with tactical grooves */}
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={`rail-${i}`} position={[-0.5 + i * 0.14, 0.32, 0]}>
            <boxGeometry args={[0.06, 0.04, 0.24]} />
            <meshStandardMaterial color="#1a1a1a" metalness={0.9} />
          </mesh>
        ))}
        
        {/* Barrel assembly - multi-segment */}
        <mesh position={[1.05, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.07, 0.09, 0.7, 16]} />
          <meshStandardMaterial color="#080808" metalness={0.98} roughness={0.02} />
        </mesh>
        
        {/* Barrel heat shield with vents */}
        <mesh position={[0.85, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.12, 0.12, 0.4, 8]} />
          <meshStandardMaterial color="#1a1a1a" metalness={0.8} roughness={0.3} transparent opacity={0.7} />
        </mesh>
        {[0, 90, 180, 270].map((angle, i) => (
          <mesh key={`vent-${i}`} position={[0.85, Math.sin(angle * Math.PI / 180) * 0.1, Math.cos(angle * Math.PI / 180) * 0.1]}>
            <boxGeometry args={[0.25, 0.02, 0.02]} />
            <meshStandardMaterial color={gunColor} emissive={gunColor} emissiveIntensity={1.5} />
          </mesh>
        ))}
        
        {/* Flash hider / compensator */}
        <mesh position={[1.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.1, 0.06, 0.2, 6]} />
          <meshStandardMaterial color={gunColor} emissive={gunColor} emissiveIntensity={0.8} metalness={0.95} />
        </mesh>
        
        {/* Muzzle crown cuts */}
        {[0, 60, 120, 180, 240, 300].map((angle, i) => (
          <mesh key={`crown-${i}`} position={[1.62, Math.sin(angle * Math.PI / 180) * 0.07, Math.cos(angle * Math.PI / 180) * 0.07]} rotation={[0, 0, Math.PI / 2]}>
            <boxGeometry args={[0.04, 0.03, 0.015]} />
            <meshStandardMaterial color="#333" metalness={0.9} />
          </mesh>
        ))}

        {/* Foregrip - tactical angled */}
        <mesh position={[0.35, -0.32, 0]} rotation={[0, 0, -0.15]} castShadow>
          <boxGeometry args={[0.12, 0.3, 0.14]} />
          <meshStandardMaterial color="#111" metalness={0.5} roughness={0.5} />
        </mesh>
        <mesh position={[0.35, -0.5, 0]} rotation={[0, 0, -0.15]}>
          <boxGeometry args={[0.14, 0.06, 0.16]} />
          <meshStandardMaterial color="#222" metalness={0.4} />
        </mesh>
        
        {/* Pistol grip - ergonomic */}
        <mesh position={[-0.4, -0.35, 0]} rotation={[0, 0, -0.2]} castShadow>
          <boxGeometry args={[0.18, 0.45, 0.16]} />
          <meshStandardMaterial color="#141414" metalness={0.3} roughness={0.7} />
        </mesh>
        {/* Grip stippling texture */}
        {Array.from({ length: 6 }).map((_, i) => (
          <mesh key={`stip-${i}`} position={[-0.4, -0.2 - i * 0.06, 0.09]} rotation={[0, 0, -0.2]}>
            <boxGeometry args={[0.1, 0.015, 0.005]} />
            <meshStandardMaterial color="#2a2a2a" />
          </mesh>
        ))}
        
        {/* Stock - adjustable skeleton */}
        <mesh position={[-0.95, 0.05, 0]} castShadow>
          <boxGeometry args={[0.55, 0.3, 0.14]} />
          <meshStandardMaterial color="#1f1f1f" metalness={0.75} roughness={0.25} />
        </mesh>
        <mesh position={[-0.85, 0.05, 0]}>
          <boxGeometry args={[0.15, 0.15, 0.16]} />
          <meshStandardMaterial color="#0a0a0a" metalness={0.3} roughness={0.8} />
        </mesh>
        <mesh position={[-1.25, 0.05, 0]}>
          <boxGeometry args={[0.06, 0.34, 0.16]} />
          <meshStandardMaterial color="#0d0d0d" metalness={0.4} roughness={0.6} />
        </mesh>
        
        {/* Magazine - curved */}
        <mesh position={[-0.05, -0.42, 0]} rotation={[0, 0, -0.08]} castShadow>
          <boxGeometry args={[0.15, 0.45, 0.1]} />
          <meshStandardMaterial color={gunColor} emissive={gunColor} emissiveIntensity={0.4} metalness={0.9} roughness={0.1} />
        </mesh>
        {/* Magazine base plate */}
        <mesh position={[-0.05, -0.67, 0]} rotation={[0, 0, -0.08]}>
          <boxGeometry args={[0.17, 0.05, 0.12]} />
          <meshStandardMaterial color="#333" metalness={0.8} />
        </mesh>
        
        {/* Holographic sight */}
        <group position={[0.15, 0.45, 0]}>
          <mesh>
            <boxGeometry args={[0.22, 0.18, 0.2]} />
            <meshStandardMaterial color="#111" metalness={0.85} roughness={0.15} />
          </mesh>
          {/* Front lens */}
          <mesh position={[0.1, 0, 0]}>
            <boxGeometry args={[0.02, 0.12, 0.14]} />
            <meshStandardMaterial color="#00ffff" emissive="#00ffff" emissiveIntensity={3} transparent opacity={0.5} />
          </mesh>
          {/* Rear lens */}
          <mesh position={[-0.1, 0, 0]}>
            <boxGeometry args={[0.02, 0.12, 0.14]} />
            <meshStandardMaterial color="#00ffff" emissive="#00ffff" emissiveIntensity={1} transparent opacity={0.3} />
          </mesh>
        </group>
        
        {/* Tactical laser / flashlight */}
        <mesh position={[0.5, -0.15, 0.18]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.035, 0.035, 0.15, 8]} />
          <meshStandardMaterial color={gunColor} emissive={gunColor} emissiveIntensity={4} />
        </mesh>
        
        {/* Side charging handle */}
        <mesh position={[-0.2, 0.15, 0.18]}>
          <boxGeometry args={[0.12, 0.06, 0.04]} />
          <meshStandardMaterial color="#222" metalness={0.7} />
        </mesh>
        
        {/* Ejection port */}
        <mesh position={[0.05, 0.1, 0.16]}>
          <boxGeometry args={[0.15, 0.08, 0.01]} />
          <meshStandardMaterial color="#0a0a0a" />
        </mesh>
        
        {/* Rarity accent strips - glowing lines along body */}
        <mesh position={[0, -0.21, 0.16]}>
          <boxGeometry args={[1.4, 0.015, 0.005]} />
          <meshStandardMaterial color={gunColor} emissive={gunColor} emissiveIntensity={3} />
        </mesh>
        <mesh position={[0, -0.21, -0.16]}>
          <boxGeometry args={[1.4, 0.015, 0.005]} />
          <meshStandardMaterial color={gunColor} emissive={gunColor} emissiveIntensity={3} />
        </mesh>
      </group>
      
      {/* Crown for owner weapons */}
      {gun.rarity === 'owner' && (
        <group position={[0, 1.2, 0]}>
          {/* Crown base */}
          <mesh>
            <cylinderGeometry args={[0.3, 0.35, 0.15, 6]} />
            <meshStandardMaterial 
              color="#fbbf24"
              emissive="#fbbf24"
              emissiveIntensity={2}
              metalness={1}
              roughness={0}
            />
          </mesh>
          {/* Crown points */}
          {[0, 60, 120, 180, 240, 300].map((angle, i) => (
            <mesh key={i} position={[
              Math.cos(angle * Math.PI / 180) * 0.25,
              0.2,
              Math.sin(angle * Math.PI / 180) * 0.25
            ]}>
              <coneGeometry args={[0.08, 0.25, 4]} />
              <meshStandardMaterial 
                color="#fbbf24"
                emissive="#fbbf24"
                emissiveIntensity={3}
                metalness={1}
              />
            </mesh>
          ))}
          {/* Crown jewel */}
          <mesh position={[0, 0.35, 0]}>
            <sphereGeometry args={[0.1, 16, 16]} />
            <meshStandardMaterial 
              color="#dc2626"
              emissive="#dc2626"
              emissiveIntensity={5}
            />
          </mesh>
        </group>
      )}
      
      {/* Floating ring indicator - larger and more visible */}
      <mesh position={[0, -1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.5, 0.1, 12, 32]} />
        <meshStandardMaterial 
          color={gunColor}
          emissive={gunColor}
          emissiveIntensity={1.2}
          transparent
          opacity={0.9}
        />
      </mesh>
      
      {/* Second outer ring */}
      <mesh position={[0, -0.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2, 0.06, 12, 32]} />
        <meshStandardMaterial 
          color={gunColor}
          emissive={gunColor}
          emissiveIntensity={0.8}
          transparent
          opacity={0.6}
        />
      </mesh>
      
      {/* Ground glow circle */}
      <mesh position={[0, -1.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3, 32]} />
        <meshStandardMaterial 
          color={gunColor}
          emissive={gunColor}
          emissiveIntensity={0.6}
          transparent
          opacity={0.5}
        />
      </mesh>
      
      {/* Gun name label - larger and higher */}
      <Billboard position={[0, 3, 0]}>
        <Text
          fontSize={0.45}
          color={gunColor}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.05}
          outlineColor="#000000"
          font={undefined}
        >
          {gun.rarity === 'owner' ? '👑 ' : ''}{gun.name}
        </Text>
        <Text
          fontSize={0.25}
          color="#ffffff"
          position={[0, -0.5, 0]}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.03}
          outlineColor="#000000"
          font={undefined}
        >
          DMG: {gun.damage} | ROF: {gun.fireRate}/s
        </Text>
        <Text
          fontSize={0.22}
          color={gunColor}
          position={[0, -0.9, 0]}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.02}
          outlineColor="#000000"
          font={undefined}
        >
          [{gun.rarity.toUpperCase()}]
        </Text>
      </Billboard>
    </group>
  );
};

// Spawns ONLY 1 random gun pickup per game session - uses weighted rarity
interface GunPickupManagerProps {
  onPickup: (gun: GunDefinition) => void;
  collected: boolean;
}

export const GunPickupManager = ({ onPickup, collected }: GunPickupManagerProps) => {
  // Pick ONE weighted random gun for this session
  const gunSpawn = useMemo(() => {
    const randomGun = getWeightedRandomGun();
    // Spawn position - near spawn but visible
    const position: [number, number, number] = [
      (Math.random() - 0.5) * 40,
      2,
      (Math.random() - 0.5) * 40
    ];
    return { gun: randomGun, position };
  }, []);

  return (
    <GunPickup
      gun={gunSpawn.gun}
      position={gunSpawn.position}
      onPickup={onPickup}
      collected={collected}
    />
  );
};

// Admin-spawned guns that appear globally
interface AdminSpawnedGunProps {
  guns: Array<{ gun: GunDefinition; position: [number, number, number]; id: string }>;
  onPickup: (gun: GunDefinition, id: string) => void;
  collectedIds: string[];
}

export const AdminSpawnedGuns = ({ guns, onPickup, collectedIds }: AdminSpawnedGunProps) => {
  return (
    <>
      {guns.map((spawn) => (
        <GunPickup
          key={spawn.id}
          gun={spawn.gun}
          position={spawn.position}
          onPickup={(gun) => onPickup(gun, spawn.id)}
          collected={collectedIds.includes(spawn.id)}
        />
      ))}
    </>
  );
};
