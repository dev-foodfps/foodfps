import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface DestructibleStructureProps {
  position: [number, number, number];
  type: "wall" | "floor" | "ramp" | "crate" | "barrel";
  onDestroyed?: () => void;
  playerPosition?: THREE.Vector3;
}

// Health bar component for structures
const StructureHealthBar = ({ health, maxHealth }: { health: number; maxHealth: number }) => {
  const groupRef = useRef<THREE.Group>(null);
  const healthPercent = health / maxHealth;
  
  useFrame(({ camera }) => {
    if (groupRef.current) {
      groupRef.current.quaternion.copy(camera.quaternion);
    }
  });
  
  if (healthPercent >= 1) return null;
  
  return (
    <group ref={groupRef} position={[0, 2.5, 0]}>
      <mesh position={[0, 0, 0]}>
        <planeGeometry args={[1.2, 0.12]} />
        <meshBasicMaterial color="#222222" transparent opacity={0.9} />
      </mesh>
      <mesh position={[(healthPercent - 1) * 0.6, 0, 0.001]}>
        <planeGeometry args={[1.18 * healthPercent, 0.1]} />
        <meshBasicMaterial 
          color={healthPercent > 0.5 ? "#44aaff" : healthPercent > 0.25 ? "#ffaa44" : "#ff4444"} 
        />
      </mesh>
    </group>
  );
};

// Destruction particles
const DestructionParticles = ({ position, color }: { position: [number, number, number]; color: string }) => {
  const particlesRef = useRef<THREE.Group>(null);
  const [particles] = useState(() => 
    Array.from({ length: 12 }, () => ({
      offset: [
        (Math.random() - 0.5) * 2,
        Math.random() * 2,
        (Math.random() - 0.5) * 2
      ] as [number, number, number],
      velocity: [
        (Math.random() - 0.5) * 4,
        Math.random() * 3 + 2,
        (Math.random() - 0.5) * 4
      ] as [number, number, number],
      rotation: Math.random() * Math.PI * 2,
      scale: 0.1 + Math.random() * 0.2
    }))
  );
  const [opacity, setOpacity] = useState(1);
  const timeRef = useRef(0);

  useFrame((_, delta) => {
    if (!particlesRef.current) return;
    timeRef.current += delta;
    
    particlesRef.current.children.forEach((child, i) => {
      const p = particles[i]!;
      child.position.x += p.velocity[0] * delta;
      child.position.y += p.velocity[1] * delta;
      child.position.z += p.velocity[2] * delta;
      p.velocity[1] -= 9.8 * delta; // gravity
      child.rotation.x += delta * 3;
      child.rotation.z += delta * 2;
    });
    
    setOpacity(Math.max(0, 1 - timeRef.current * 2));
  });

  if (opacity <= 0) return null;

  return (
    <group ref={particlesRef} position={position}>
      {particles.map((p, i) => (
        <mesh key={i} position={p.offset} scale={p.scale}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={color} transparent opacity={opacity} />
        </mesh>
      ))}
    </group>
  );
};

export const DestructibleStructure = ({
  position,
  type,
  onDestroyed,
  playerPosition
}: DestructibleStructureProps) => {
  const meshRef = useRef<THREE.Group>(null);
  const [health, setHealth] = useState(() => {
    switch (type) {
      case "wall": return 150;
      case "floor": return 100;
      case "ramp": return 100;
      case "crate": return 50;
      case "barrel": return 30;
      default: return 100;
    }
  });
  const maxHealth = health;
  const [isDestroyed, setIsDestroyed] = useState(false);
  const [showParticles, setShowParticles] = useState(false);

  // Damage detection (can be triggered externally)
  const takeDamage = (amount: number) => {
    setHealth(prev => {
      const newHealth = Math.max(0, prev - amount);
      if (newHealth === 0 && !isDestroyed) {
        setIsDestroyed(true);
        setShowParticles(true);
        onDestroyed?.();
        setTimeout(() => setShowParticles(false), 1500);
      }
      return newHealth;
    });
  };

  // Store takeDamage on the mesh for external access
  useFrame(() => {
    if (meshRef.current) {
      (meshRef.current as any).takeDamage = takeDamage;
    }
  });

  const getColor = () => {
    switch (type) {
      case "wall": return "#8B7355";
      case "floor": return "#A0522D";
      case "ramp": return "#CD853F";
      case "crate": return "#DEB887";
      case "barrel": return "#B22222";
      default: return "#8B7355";
    }
  };

  const getSecondaryColor = () => {
    switch (type) {
      case "wall": return "#6B5344";
      case "floor": return "#8B4513";
      case "ramp": return "#A0522D";
      case "crate": return "#D2691E";
      case "barrel": return "#8B0000";
      default: return "#6B5344";
    }
  };

  if (isDestroyed && !showParticles) return null;

  return (
    <>
      {showParticles && (
        <DestructionParticles position={position} color={getColor()} />
      )}
      
      {!isDestroyed && (
        <group ref={meshRef} position={position} userData={{ destructible: true, takeDamage }}>
          <StructureHealthBar health={health} maxHealth={maxHealth} />
          
          {type === "wall" && (
            <>
              {/* Fortnite-style wooden wall with planks */}
              <mesh position={[0, 1.5, 0]}>
                <boxGeometry args={[3, 3, 0.2]} />
                <meshStandardMaterial color={getColor()} roughness={0.8} />
              </mesh>
              {/* Horizontal planks */}
              {[-0.8, 0, 0.8].map((y, i) => (
                <mesh key={i} position={[0, 1.5 + y, 0.11]}>
                  <boxGeometry args={[2.9, 0.25, 0.02]} />
                  <meshStandardMaterial color={getSecondaryColor()} roughness={0.9} />
                </mesh>
              ))}
              {/* Diagonal support */}
              <mesh position={[0, 1.5, 0.12]} rotation={[0, 0, Math.PI / 4]}>
                <boxGeometry args={[0.15, 3.5, 0.02]} />
                <meshStandardMaterial color={getSecondaryColor()} roughness={0.85} />
              </mesh>
            </>
          )}

          {type === "crate" && (
            <>
              {/* Fortnite ammo crate style */}
              <mesh position={[0, 0.6, 0]}>
                <boxGeometry args={[1.2, 1.2, 1.2]} />
                <meshStandardMaterial color={getColor()} roughness={0.7} />
              </mesh>
              {/* Crate straps */}
              <mesh position={[0, 0.6, 0.61]}>
                <boxGeometry args={[1.1, 0.15, 0.02]} />
                <meshStandardMaterial color="#444444" metalness={0.6} roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.6, -0.61]}>
                <boxGeometry args={[1.1, 0.15, 0.02]} />
                <meshStandardMaterial color="#444444" metalness={0.6} roughness={0.4} />
              </mesh>
              <mesh position={[0.61, 0.6, 0]}>
                <boxGeometry args={[0.02, 0.15, 1.1]} />
                <meshStandardMaterial color="#444444" metalness={0.6} roughness={0.4} />
              </mesh>
              <mesh position={[-0.61, 0.6, 0]}>
                <boxGeometry args={[0.02, 0.15, 1.1]} />
                <meshStandardMaterial color="#444444" metalness={0.6} roughness={0.4} />
              </mesh>
            </>
          )}

          {type === "barrel" && (
            <>
              {/* Explosive barrel */}
              <mesh position={[0, 0.7, 0]}>
                <cylinderGeometry args={[0.4, 0.45, 1.4, 16]} />
                <meshStandardMaterial color={getColor()} roughness={0.5} metalness={0.3} />
              </mesh>
              {/* Hazard stripes */}
              <mesh position={[0, 0.7, 0.41]}>
                <planeGeometry args={[0.6, 0.3]} />
                <meshStandardMaterial color="#FFD700" roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.7, -0.41]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[0.6, 0.3]} />
                <meshStandardMaterial color="#FFD700" roughness={0.6} />
              </mesh>
            </>
          )}

          {type === "ramp" && (
            <>
              {/* Fortnite-style wooden ramp */}
              <mesh position={[0, 0.75, 0]} rotation={[Math.PI / 6, 0, 0]}>
                <boxGeometry args={[3, 0.15, 3.5]} />
                <meshStandardMaterial color={getColor()} roughness={0.8} />
              </mesh>
              {/* Support beams */}
              <mesh position={[-1.2, 0.5, 0.5]}>
                <boxGeometry args={[0.15, 1.5, 0.15]} />
                <meshStandardMaterial color={getSecondaryColor()} roughness={0.85} />
              </mesh>
              <mesh position={[1.2, 0.5, 0.5]}>
                <boxGeometry args={[0.15, 1.5, 0.15]} />
                <meshStandardMaterial color={getSecondaryColor()} roughness={0.85} />
              </mesh>
            </>
          )}

          {type === "floor" && (
            <>
              {/* Fortnite floor panel */}
              <mesh position={[0, 0.1, 0]}>
                <boxGeometry args={[3, 0.2, 3]} />
                <meshStandardMaterial color={getColor()} roughness={0.8} />
              </mesh>
              {/* Floor planks pattern */}
              {[-1, 0, 1].map((x, i) => (
                <mesh key={i} position={[x, 0.21, 0]}>
                  <boxGeometry args={[0.9, 0.02, 2.9]} />
                  <meshStandardMaterial color={getSecondaryColor()} roughness={0.9} />
                </mesh>
              ))}
            </>
          )}
        </group>
      )}
    </>
  );
};
