import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { GunDefinition } from "./GunPickups";

interface PlayerProps {
  shooting: boolean;
  perspective: 1 | 2 | 3;
  currentWeapon: 'rifle' | 'pistol' | 'ak47';
  loadoutWeapons?: {
    rifle: GunDefinition | null;
    pistol: GunDefinition | null;
    ak47: GunDefinition | null;
  } | undefined;
}

// Get color based on rarity
const getRarityColor = (rarity: string): string => {
  switch (rarity) {
    case 'legendary': return '#f97316';
    case 'epic': return '#a855f7';
    case 'rare': return '#3b82f6';
    case 'uncommon': return '#22c55e';
    default: return '#888888';
  }
};

// Get glow intensity based on rarity
const getGlowIntensity = (rarity: string): number => {
  switch (rarity) {
    case 'legendary': return 1.5;
    case 'epic': return 1.0;
    case 'rare': return 0.7;
    case 'uncommon': return 0.4;
    default: return 0.2;
  }
};

export const Player = ({ shooting, perspective, currentWeapon, loadoutWeapons }: PlayerProps) => {
  const groupRef = useRef<THREE.Group>(null);
  const weaponRef = useRef<THREE.Group>(null);
  const originalPosition = useRef(new THREE.Vector3(0.3, -0.2, -0.4));
  const recoilAmount = useRef(0);

  // Get the active custom gun (if any)
  const activeCustomGun = loadoutWeapons?.[currentWeapon];

  useFrame((state) => {
    if (!weaponRef.current || !groupRef.current) return;

    const camera = state.camera;
    groupRef.current.position.copy(camera.position);
    groupRef.current.rotation.copy(camera.rotation);

    if (shooting) {
      recoilAmount.current = currentWeapon === 'pistol' ? 0.08 : 0.15;
    } else {
      recoilAmount.current *= 0.8;
    }

    weaponRef.current.position.set(
      originalPosition.current.x,
      originalPosition.current.y,
      originalPosition.current.z - recoilAmount.current
    );

    const time = state.clock.getElapsedTime();
    weaponRef.current.rotation.z = Math.sin(time * 2) * 0.015;
    weaponRef.current.position.y = originalPosition.current.y + Math.sin(time * 3) * 0.015;
  });

  // Custom gun visual based on gun ID
  const renderCustomGun = (gun: GunDefinition) => {
    const color = gun.color;
    const glowIntensity = getGlowIntensity(gun.rarity);
    
    // Determine gun type from ID prefix
    if (gun.id.includes('pistol') || gun.id.includes('revolver')) {
      return renderCustomPistol(gun, color, glowIntensity);
    } else if (gun.id.includes('smg') || gun.id.includes('vector')) {
      return renderCustomSMG(gun, color, glowIntensity);
    } else if (gun.id.includes('shotgun')) {
      return renderCustomShotgun(gun, color, glowIntensity);
    } else if (gun.id.includes('sniper')) {
      return renderCustomSniper(gun, color, glowIntensity);
    } else if (gun.id.includes('lmg') || gun.id.includes('minigun')) {
      return renderCustomLMG(gun, color, glowIntensity);
    } else {
      return renderCustomRifle(gun, color, glowIntensity);
    }
  };

  // Custom pistol designs
  const renderCustomPistol = (gun: GunDefinition, color: string, glow: number) => (
    <group ref={weaponRef} position={[0.3, -0.2, -0.4]} scale={1.5}>
      {/* Slide with custom color */}
      <mesh position={[0, 0.03, -0.08]} castShadow>
        <boxGeometry args={[0.08, 0.1, 0.28]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} metalness={0.95} roughness={0.1} />
      </mesh>
      
      {/* Frame */}
      <mesh position={[0, -0.02, 0]} castShadow>
        <boxGeometry args={[0.07, 0.06, 0.18]} />
        <meshStandardMaterial color="#2a2a2a" metalness={0.8} roughness={0.2} />
      </mesh>
      
      {/* Barrel with glow */}
      <mesh position={[0, 0.03, -0.25]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.015, 0.015, 0.08, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow * 0.5} metalness={0.95} roughness={0.1} />
      </mesh>
      
      {/* Grip */}
      <mesh position={[0, -0.12, 0.05]} rotation={[0.2, 0, 0]} castShadow>
        <boxGeometry args={[0.065, 0.16, 0.08]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.8} metalness={0.1} />
      </mesh>
      
      {/* Laser sight indicator */}
      {gun.rarity === 'legendary' && (
        <mesh position={[0, 0, -0.18]} castShadow>
          <boxGeometry args={[0.02, 0.02, 0.03]} />
          <meshStandardMaterial color="#ff0000" emissive="#ff0000" emissiveIntensity={2} />
        </mesh>
      )}
      
      {/* Front sight */}
      <mesh position={[0, 0.1, -0.2]} castShadow>
        <boxGeometry args={[0.015, 0.03, 0.015]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} />
      </mesh>

      {shooting && (
        <>
          <pointLight position={[0, 0.03, -0.35]} intensity={8} color={color} distance={4} />
          <mesh position={[0, 0.03, -0.32]}>
            <coneGeometry args={[0.08, 0.15, 8]} />
            <meshBasicMaterial color={color} transparent opacity={0.9} />
          </mesh>
        </>
      )}
    </group>
  );

  // Custom SMG designs
  const renderCustomSMG = (gun: GunDefinition, color: string, glow: number) => (
    <group ref={weaponRef} position={[0.3, -0.2, -0.4]} scale={1.6}>
      {/* Main receiver */}
      <mesh position={[0, 0.02, -0.05]} castShadow>
        <boxGeometry args={[0.08, 0.08, 0.3]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} metalness={0.85} roughness={0.2} />
      </mesh>
      
      {/* Barrel shroud */}
      <mesh position={[0, 0.02, -0.28]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.02, 0.2, 12]} />
        <meshStandardMaterial color="#1a1a1a" metalness={0.9} roughness={0.1} />
      </mesh>
      
      {/* Magazine */}
      <mesh position={[0, -0.1, 0]} rotation={[0.1, 0, 0]} castShadow>
        <boxGeometry args={[0.05, 0.12, 0.035]} />
        <meshStandardMaterial color="#2a2a2a" metalness={0.7} roughness={0.3} />
      </mesh>
      
      {/* Stock */}
      <mesh position={[0, 0, 0.18]} castShadow>
        <boxGeometry args={[0.04, 0.06, 0.12]} />
        <meshStandardMaterial color="#1a1a1a" metalness={0.5} roughness={0.5} />
      </mesh>
      
      {/* Grip */}
      <mesh position={[0, -0.08, 0.1]} rotation={[0.3, 0, 0]} castShadow>
        <boxGeometry args={[0.045, 0.1, 0.045]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow * 0.3} roughness={0.7} metalness={0.2} />
      </mesh>
      
      {/* Foregrip */}
      <mesh position={[0, -0.06, -0.12]} castShadow>
        <boxGeometry args={[0.03, 0.06, 0.04]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.8} />
      </mesh>

      {/* LED strip for legendary */}
      {gun.rarity === 'legendary' && (
        <mesh position={[0, 0.065, -0.05]}>
          <boxGeometry args={[0.06, 0.01, 0.25]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2} />
        </mesh>
      )}

      {shooting && (
        <>
          <pointLight position={[0, 0.02, -0.45]} intensity={10} color={color} distance={5} />
          <mesh position={[0, 0.02, -0.42]}>
            <coneGeometry args={[0.1, 0.18, 8]} />
            <meshBasicMaterial color={color} transparent opacity={0.9} />
          </mesh>
        </>
      )}
    </group>
  );

  // Custom rifle designs
  const renderCustomRifle = (gun: GunDefinition, color: string, glow: number) => (
    <group ref={weaponRef} position={[0.3, -0.2, -0.4]} scale={1.8}>
      {/* Main receiver */}
      <mesh position={[0, 0.02, -0.05]} castShadow>
        <boxGeometry args={[0.08, 0.1, 0.35]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} metalness={0.85} roughness={0.2} />
      </mesh>
      
      {/* Barrel */}
      <mesh position={[0, 0.02, -0.38]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.018, 0.3, 16]} />
        <meshStandardMaterial color="#1a1a1a" metalness={0.95} roughness={0.1} />
      </mesh>
      
      {/* Scope mount */}
      <mesh position={[0, 0.1, 0]} castShadow>
        <boxGeometry args={[0.03, 0.04, 0.15]} />
        <meshStandardMaterial color="#2a2a2a" metalness={0.8} roughness={0.2} />
      </mesh>
      
      {/* Scope */}
      <mesh position={[0, 0.15, -0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.12, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow * 0.5} metalness={0.9} roughness={0.1} />
      </mesh>
      
      {/* Handguard */}
      <mesh position={[0, -0.02, -0.2]} castShadow>
        <boxGeometry args={[0.075, 0.06, 0.15]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.7} metalness={0.3} />
      </mesh>
      
      {/* Magazine */}
      <mesh position={[0, -0.12, 0]} rotation={[0.15, 0, 0]} castShadow>
        <boxGeometry args={[0.055, 0.15, 0.04]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow * 0.3} metalness={0.7} roughness={0.3} />
      </mesh>
      
      {/* Stock */}
      <mesh position={[0, 0, 0.22]} castShadow>
        <boxGeometry args={[0.05, 0.08, 0.18]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.75} metalness={0.2} />
      </mesh>
      
      {/* Grip */}
      <mesh position={[0, -0.1, 0.1]} rotation={[0.25, 0, 0]} castShadow>
        <boxGeometry args={[0.045, 0.1, 0.05]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow * 0.3} roughness={0.7} metalness={0.2} />
      </mesh>

      {shooting && (
        <>
          <pointLight position={[0, 0.02, -0.55]} intensity={12} color={color} distance={6} />
          <mesh position={[0, 0.02, -0.55]}>
            <coneGeometry args={[0.12, 0.2, 8]} />
            <meshBasicMaterial color={color} transparent opacity={0.9} />
          </mesh>
        </>
      )}
    </group>
  );

  // Custom shotgun designs
  const renderCustomShotgun = (gun: GunDefinition, color: string, glow: number) => (
    <group ref={weaponRef} position={[0.3, -0.2, -0.4]} scale={1.7}>
      {/* Receiver */}
      <mesh position={[0, 0.02, -0.05]} castShadow>
        <boxGeometry args={[0.1, 0.12, 0.25]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} metalness={0.85} roughness={0.2} />
      </mesh>
      
      {/* Barrel */}
      <mesh position={[0, 0.02, -0.32]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, 0.35, 12]} />
        <meshStandardMaterial color="#1a1a1a" metalness={0.95} roughness={0.1} />
      </mesh>
      
      {/* Pump grip */}
      <mesh position={[0, -0.04, -0.18]} castShadow>
        <boxGeometry args={[0.08, 0.06, 0.1]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow * 0.5} roughness={0.6} metalness={0.3} />
      </mesh>
      
      {/* Stock */}
      <mesh position={[0, 0, 0.15]} castShadow>
        <boxGeometry args={[0.06, 0.1, 0.2]} />
        <meshStandardMaterial color="#3a2a1a" roughness={0.75} metalness={0.1} />
      </mesh>
      
      {/* Grip */}
      <mesh position={[0, -0.12, 0.08]} rotation={[0.3, 0, 0]} castShadow>
        <boxGeometry args={[0.05, 0.12, 0.06]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.8} metalness={0.1} />
      </mesh>

      {shooting && (
        <>
          <pointLight position={[0, 0.02, -0.52]} intensity={20} color={color} distance={8} />
          <mesh position={[0, 0.02, -0.52]}>
            <coneGeometry args={[0.2, 0.25, 8]} />
            <meshBasicMaterial color={color} transparent opacity={0.9} />
          </mesh>
        </>
      )}
    </group>
  );

  // Custom sniper designs
  const renderCustomSniper = (gun: GunDefinition, color: string, glow: number) => (
    <group ref={weaponRef} position={[0.3, -0.2, -0.4]} scale={2}>
      {/* Main body */}
      <mesh position={[0, 0.02, -0.1]} castShadow>
        <boxGeometry args={[0.07, 0.1, 0.5]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} metalness={0.9} roughness={0.15} />
      </mesh>
      
      {/* Long barrel */}
      <mesh position={[0, 0.02, -0.5]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 0.5, 16]} />
        <meshStandardMaterial color="#1a1a1a" metalness={0.95} roughness={0.1} />
      </mesh>
      
      {/* Large scope */}
      <mesh position={[0, 0.12, -0.05]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 0.2, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow * 0.7} metalness={0.9} roughness={0.1} />
      </mesh>
      
      {/* Scope mount */}
      <mesh position={[0, 0.07, -0.05]} castShadow>
        <boxGeometry args={[0.02, 0.04, 0.15]} />
        <meshStandardMaterial color="#2a2a2a" metalness={0.8} roughness={0.2} />
      </mesh>
      
      {/* Bipod legs */}
      <mesh position={[-0.04, -0.08, -0.25]} rotation={[0.5, 0, -0.2]} castShadow>
        <cylinderGeometry args={[0.008, 0.008, 0.12, 6]} />
        <meshStandardMaterial color="#1a1a1a" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0.04, -0.08, -0.25]} rotation={[0.5, 0, 0.2]} castShadow>
        <cylinderGeometry args={[0.008, 0.008, 0.12, 6]} />
        <meshStandardMaterial color="#1a1a1a" metalness={0.7} roughness={0.3} />
      </mesh>
      
      {/* Magazine */}
      <mesh position={[0, -0.1, 0]} castShadow>
        <boxGeometry args={[0.04, 0.1, 0.03]} />
        <meshStandardMaterial color="#2a2a2a" metalness={0.7} roughness={0.3} />
      </mesh>
      
      {/* Stock */}
      <mesh position={[0, 0, 0.22]} castShadow>
        <boxGeometry args={[0.045, 0.08, 0.2]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.75} metalness={0.2} />
      </mesh>

      {shooting && (
        <>
          <pointLight position={[0, 0.02, -0.78]} intensity={15} color={color} distance={10} />
          <mesh position={[0, 0.02, -0.78]}>
            <coneGeometry args={[0.1, 0.25, 8]} />
            <meshBasicMaterial color={color} transparent opacity={0.9} />
          </mesh>
        </>
      )}
    </group>
  );

  // Custom LMG/Minigun designs
  const renderCustomLMG = (gun: GunDefinition, color: string, glow: number) => (
    <group ref={weaponRef} position={[0.3, -0.2, -0.4]} scale={1.6}>
      {/* Large receiver */}
      <mesh position={[0, 0.02, -0.05]} castShadow>
        <boxGeometry args={[0.12, 0.14, 0.35]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} metalness={0.85} roughness={0.2} />
      </mesh>
      
      {/* Multiple barrel array (for minigun) */}
      {gun.id === 'minigun' ? (
        <group position={[0, 0.02, -0.35]}>
          {[0, 60, 120, 180, 240, 300].map((angle, i) => (
            <mesh 
              key={i} 
              position={[Math.sin(angle * Math.PI / 180) * 0.04, Math.cos(angle * Math.PI / 180) * 0.04, 0]} 
              rotation={[Math.PI / 2, 0, 0]} 
              castShadow
            >
              <cylinderGeometry args={[0.012, 0.012, 0.25, 8]} />
              <meshStandardMaterial color="#1a1a1a" metalness={0.95} roughness={0.1} />
            </mesh>
          ))}
        </group>
      ) : (
        <mesh position={[0, 0.02, -0.38]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 0.35, 12]} />
          <meshStandardMaterial color="#1a1a1a" metalness={0.95} roughness={0.1} />
        </mesh>
      )}
      
      {/* Drum magazine / Box magazine */}
      <mesh position={[0, -0.15, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 0.08, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow * 0.4} metalness={0.7} roughness={0.3} />
      </mesh>
      
      {/* Handle */}
      <mesh position={[0.08, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.015, 0.015, 0.08, 8]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.8} />
      </mesh>
      
      {/* Stock */}
      <mesh position={[0, 0, 0.2]} castShadow>
        <boxGeometry args={[0.06, 0.1, 0.15]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.75} metalness={0.2} />
      </mesh>
      
      {/* Grip */}
      <mesh position={[0, -0.1, 0.1]} rotation={[0.25, 0, 0]} castShadow>
        <boxGeometry args={[0.05, 0.1, 0.05]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow * 0.3} roughness={0.7} metalness={0.2} />
      </mesh>

      {shooting && (
        <>
          <pointLight position={[0, 0.02, -0.58]} intensity={18} color={color} distance={7} />
          <mesh position={[0, 0.02, -0.58]}>
            <coneGeometry args={[0.15, 0.22, 8]} />
            <meshBasicMaterial color={color} transparent opacity={0.9} />
          </mesh>
        </>
      )}
    </group>
  );

  return (
    <group ref={groupRef}>
      {perspective === 1 && (
        <>
          {/* Arms */}
          <group position={[-0.3, -0.2, -0.5]}>
            <mesh position={[0, 0, 0]} rotation={[0.3, 0.2, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 0.25, 8]} />
              <meshStandardMaterial color="#d4a574" />
            </mesh>
            <mesh position={[-0.05, -0.15, 0.1]} rotation={[0.5, 0.3, 0]}>
              <cylinderGeometry args={[0.035, 0.035, 0.25, 8]} />
              <meshStandardMaterial color="#d4a574" />
            </mesh>
            <mesh position={[-0.1, -0.3, 0.15]} rotation={[0, 0, 0]}>
              <boxGeometry args={[0.06, 0.08, 0.04]} />
              <meshStandardMaterial color="#c99966" />
            </mesh>
          </group>

          <group position={[0.3, -0.2, -0.5]}>
            <mesh position={[0, 0, 0]} rotation={[0.3, -0.2, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 0.25, 8]} />
              <meshStandardMaterial color="#d4a574" />
            </mesh>
            <mesh position={[0.05, -0.15, 0.1]} rotation={[0.5, -0.3, 0]}>
              <cylinderGeometry args={[0.035, 0.035, 0.25, 8]} />
              <meshStandardMaterial color="#d4a574" />
            </mesh>
            <mesh position={[0.1, -0.28, 0.15]} rotation={[-0.2, -0.1, 0]}>
              <boxGeometry args={[0.06, 0.08, 0.04]} />
              <meshStandardMaterial color="#c99966" />
            </mesh>
          </group>

          {/* Render custom gun if equipped, otherwise render default weapons */}
          {activeCustomGun ? (
            renderCustomGun(activeCustomGun)
          ) : (
            <>
              {/* Default Rifle */}
              {currentWeapon === 'rifle' && (
                <group ref={weaponRef} position={[0.3, -0.2, -0.4]} scale={2}>
                  <mesh position={[0, 0.05, -0.05]} castShadow>
                    <boxGeometry args={[0.12, 0.15, 0.5]} />
                    <meshStandardMaterial color="#4a4a4a" metalness={0.9} roughness={0.2} />
                  </mesh>
                  <mesh position={[0, -0.05, 0]} castShadow>
                    <boxGeometry args={[0.11, 0.12, 0.4]} />
                    <meshStandardMaterial color="#3a3a3a" metalness={0.7} roughness={0.3} />
                  </mesh>
                  <mesh position={[0, 0.05, -0.35]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry args={[0.025, 0.025, 0.25, 16]} />
                    <meshStandardMaterial color="#2a2a2a" metalness={0.95} roughness={0.1} />
                  </mesh>
                  <mesh position={[0, -0.18, 0.08]} rotation={[0.15, 0, 0]} castShadow>
                    <boxGeometry args={[0.09, 0.2, 0.12]} />
                    <meshStandardMaterial color="#3a3a3a" roughness={0.7} metalness={0.3} />
                  </mesh>
                  <mesh position={[0, -0.1, 0.05]} castShadow>
                    <torusGeometry args={[0.04, 0.008, 8, 16, Math.PI]} />
                    <meshStandardMaterial color="#2a2a2a" metalness={0.8} />
                  </mesh>
                  <mesh position={[0, -0.12, 0.05]} castShadow>
                    <boxGeometry args={[0.02, 0.04, 0.02]} />
                    <meshStandardMaterial color="#2a2a2a" metalness={0.8} />
                  </mesh>
                  <mesh position={[0, 0.12, 0.15]} castShadow>
                    <boxGeometry args={[0.03, 0.06, 0.03]} />
                    <meshStandardMaterial color="#1a1a1a" metalness={0.9} />
                  </mesh>
                  <mesh position={[0, 0.17, -0.25]} castShadow>
                    <boxGeometry args={[0.02, 0.05, 0.02]} />
                    <meshStandardMaterial color="#ff3333" emissive="#ff3333" emissiveIntensity={0.8} />
                  </mesh>
                  <group position={[0, 0.17, 0.1]}>
                    <mesh position={[-0.02, 0, 0]} castShadow>
                      <boxGeometry args={[0.015, 0.04, 0.02]} />
                      <meshStandardMaterial color="#2a2a2a" metalness={0.8} />
                    </mesh>
                    <mesh position={[0.02, 0, 0]} castShadow>
                      <boxGeometry args={[0.015, 0.04, 0.02]} />
                      <meshStandardMaterial color="#2a2a2a" metalness={0.8} />
                    </mesh>
                  </group>
                  <mesh position={[0, -0.25, 0.05]} castShadow>
                    <boxGeometry args={[0.08, 0.15, 0.1]} />
                    <meshStandardMaterial color="#1a1a1a" metalness={0.8} roughness={0.3} />
                  </mesh>
                  {shooting && (
                    <>
                      <pointLight position={[0, 0.05, -0.5]} intensity={12} color="#ffaa00" distance={5} />
                      <mesh position={[0, 0.05, -0.5]}>
                        <coneGeometry args={[0.12, 0.2, 8]} />
                        <meshBasicMaterial color="#ffaa00" transparent opacity={0.9} />
                      </mesh>
                    </>
                  )}
                </group>
              )}

              {/* Default Pistol */}
              {currentWeapon === 'pistol' && (
                <group ref={weaponRef} position={[0.3, -0.2, -0.4]} scale={1.5}>
                  <mesh position={[0, 0.03, -0.08]} castShadow>
                    <boxGeometry args={[0.08, 0.1, 0.28]} />
                    <meshStandardMaterial color="#2a2a2a" metalness={0.95} roughness={0.1} />
                  </mesh>
                  <mesh position={[0, -0.02, 0]} castShadow>
                    <boxGeometry args={[0.07, 0.06, 0.18]} />
                    <meshStandardMaterial color="#3a3a3a" metalness={0.8} roughness={0.2} />
                  </mesh>
                  <mesh position={[0, 0.03, -0.25]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry args={[0.015, 0.015, 0.08, 12]} />
                    <meshStandardMaterial color="#1a1a1a" metalness={0.95} roughness={0.1} />
                  </mesh>
                  <mesh position={[0, -0.12, 0.05]} rotation={[0.2, 0, 0]} castShadow>
                    <boxGeometry args={[0.065, 0.16, 0.08]} />
                    <meshStandardMaterial color="#4a3a2a" roughness={0.8} metalness={0.1} />
                  </mesh>
                  <mesh position={[0, -0.05, -0.02]} castShadow>
                    <torusGeometry args={[0.025, 0.006, 6, 12, Math.PI]} />
                    <meshStandardMaterial color="#2a2a2a" metalness={0.8} />
                  </mesh>
                  <mesh position={[0, -0.06, 0]} castShadow>
                    <boxGeometry args={[0.015, 0.03, 0.015]} />
                    <meshStandardMaterial color="#1a1a1a" metalness={0.8} />
                  </mesh>
                  <mesh position={[0, 0.1, -0.2]} castShadow>
                    <boxGeometry args={[0.015, 0.03, 0.015]} />
                    <meshStandardMaterial color="#1a1a1a" metalness={0.9} />
                  </mesh>
                  <mesh position={[0, 0.1, 0.05]} castShadow>
                    <boxGeometry args={[0.04, 0.025, 0.015]} />
                    <meshStandardMaterial color="#1a1a1a" metalness={0.9} />
                  </mesh>
                  {shooting && (
                    <>
                      <pointLight position={[0, 0.03, -0.35]} intensity={8} color="#ffaa00" distance={4} />
                      <mesh position={[0, 0.03, -0.32]}>
                        <coneGeometry args={[0.08, 0.15, 8]} />
                        <meshBasicMaterial color="#ffaa00" transparent opacity={0.9} />
                      </mesh>
                    </>
                  )}
                </group>
              )}

              {/* Default AK-47 */}
              {currentWeapon === 'ak47' && (
                <group ref={weaponRef} position={[0.3, -0.2, -0.4]} scale={1.8}>
                  <mesh position={[0, 0.02, -0.05]} castShadow>
                    <boxGeometry args={[0.08, 0.1, 0.35]} />
                    <meshStandardMaterial color="#2a2a2a" metalness={0.85} roughness={0.2} />
                  </mesh>
                  <mesh position={[0, 0.08, -0.1]} castShadow>
                    <boxGeometry args={[0.07, 0.03, 0.25]} />
                    <meshStandardMaterial color="#3a3a3a" metalness={0.9} roughness={0.15} />
                  </mesh>
                  <mesh position={[0, 0.06, -0.32]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry args={[0.018, 0.018, 0.2, 12]} />
                    <meshStandardMaterial color="#4a4a4a" metalness={0.8} roughness={0.25} />
                  </mesh>
                  <mesh position={[0, 0.02, -0.38]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry args={[0.015, 0.015, 0.3, 16]} />
                    <meshStandardMaterial color="#1a1a1a" metalness={0.95} roughness={0.1} />
                  </mesh>
                  <mesh position={[0, 0.1, -0.48]} castShadow>
                    <boxGeometry args={[0.025, 0.06, 0.03]} />
                    <meshStandardMaterial color="#1a1a1a" metalness={0.9} />
                  </mesh>
                  <mesh position={[0, 0.14, -0.48]} castShadow>
                    <boxGeometry args={[0.008, 0.03, 0.008]} />
                    <meshStandardMaterial color="#1a1a1a" metalness={0.9} />
                  </mesh>
                  <mesh position={[0, 0.11, 0.05]} castShadow>
                    <boxGeometry args={[0.04, 0.025, 0.02]} />
                    <meshStandardMaterial color="#1a1a1a" metalness={0.9} />
                  </mesh>
                  <mesh position={[0, -0.02, -0.28]} castShadow>
                    <boxGeometry args={[0.085, 0.08, 0.18]} />
                    <meshStandardMaterial color="#8B4513" roughness={0.7} metalness={0.1} />
                  </mesh>
                  <mesh position={[0, 0.04, -0.28]} castShadow>
                    <boxGeometry args={[0.06, 0.03, 0.16]} />
                    <meshStandardMaterial color="#6B3510" roughness={0.75} metalness={0.1} />
                  </mesh>
                  <group position={[0, -0.12, 0]} rotation={[0.25, 0, 0]}>
                    <mesh castShadow>
                      <boxGeometry args={[0.065, 0.18, 0.05]} />
                      <meshStandardMaterial color="#2a2a2a" metalness={0.8} roughness={0.25} />
                    </mesh>
                    <mesh position={[0, -0.12, 0.03]} rotation={[0.3, 0, 0]} castShadow>
                      <boxGeometry args={[0.065, 0.1, 0.05]} />
                      <meshStandardMaterial color="#2a2a2a" metalness={0.8} roughness={0.25} />
                    </mesh>
                  </group>
                  <mesh position={[0, -0.1, 0.1]} rotation={[0.3, 0, 0]} castShadow>
                    <boxGeometry args={[0.055, 0.12, 0.06]} />
                    <meshStandardMaterial color="#5a3a1a" roughness={0.8} metalness={0.1} />
                  </mesh>
                  <mesh position={[0, -0.04, 0.02]} castShadow>
                    <torusGeometry args={[0.025, 0.006, 6, 12, Math.PI]} />
                    <meshStandardMaterial color="#2a2a2a" metalness={0.8} />
                  </mesh>
                  <mesh position={[0, -0.05, 0.03]} castShadow>
                    <boxGeometry args={[0.012, 0.025, 0.012]} />
                    <meshStandardMaterial color="#1a1a1a" metalness={0.8} />
                  </mesh>
                  <mesh position={[0, 0, 0.25]} castShadow>
                    <boxGeometry args={[0.06, 0.09, 0.22]} />
                    <meshStandardMaterial color="#8B4513" roughness={0.7} metalness={0.1} />
                  </mesh>
                  <mesh position={[0, -0.02, 0.38]} castShadow>
                    <boxGeometry args={[0.055, 0.12, 0.06]} />
                    <meshStandardMaterial color="#6B3510" roughness={0.75} metalness={0.1} />
                  </mesh>
                  <mesh position={[0, -0.02, 0.42]} castShadow>
                    <boxGeometry args={[0.05, 0.1, 0.015]} />
                    <meshStandardMaterial color="#3a3a3a" metalness={0.9} roughness={0.2} />
                  </mesh>
                  <mesh position={[0.045, 0.02, 0.08]} castShadow>
                    <boxGeometry args={[0.015, 0.025, 0.04]} />
                    <meshStandardMaterial color="#2a2a2a" metalness={0.8} />
                  </mesh>
                  {shooting && (
                    <>
                      <pointLight position={[0, 0.02, -0.55]} intensity={15} color="#ffaa00" distance={6} />
                      <mesh position={[0, 0.02, -0.55]}>
                        <coneGeometry args={[0.12, 0.2, 8]} />
                        <meshBasicMaterial color="#ffaa00" transparent opacity={0.9} />
                      </mesh>
                    </>
                  )}
                </group>
              )}
            </>
          )}
        </>
      )}
    </group>
  );
};
