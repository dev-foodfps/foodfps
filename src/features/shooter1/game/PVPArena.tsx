import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/**
 * PVP Battle Arena - A cool arena specifically for PVP multiplayer mode
 * Features: Glowing platforms, force fields, neon lighting, floating obstacles
 */
export const PVPArena = () => {
  const ringRef = useRef<THREE.Mesh>(null);
  const forceFieldRef = useRef<THREE.Mesh>(null);
  const platformRefs = useRef<THREE.Mesh[]>([]);
  
  useFrame((state) => {
    const time = state.clock.elapsedTime;
    
    // Rotate the ring slowly
    if (ringRef.current) {
      ringRef.current.rotation.z = time * 0.1;
    }
    
    // Pulse the force field
    if (forceFieldRef.current) {
      (forceFieldRef.current.material as THREE.MeshStandardMaterial).opacity = 
        0.15 + Math.sin(time * 2) * 0.05;
    }
    
    // Animate floating platforms
    platformRefs.current.forEach((platform, i) => {
      if (platform) {
        platform.position.y = 0.5 + Math.sin(time + i * 0.5) * 0.3;
      }
    });
  });

  const platformPositions: [number, number, number][] = [
    [-8, 0.5, -8],
    [8, 0.5, -8],
    [-8, 0.5, 8],
    [8, 0.5, 8],
    [0, 0.5, -12],
    [0, 0.5, 12],
    [-12, 0.5, 0],
    [12, 0.5, 0],
  ];

  return (
    <group>
      {/* Main arena floor - dark with glowing grid */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <circleGeometry args={[25, 64]} />
        <meshStandardMaterial 
          color="#1a1a2e" 
          metalness={0.8} 
          roughness={0.2}
        />
      </mesh>
      
      {/* Glowing grid lines on floor */}
      {Array.from({ length: 21 }).map((_, i) => (
        <group key={`grid-${i}`}>
          <mesh 
            position={[-20 + i * 2, 0.01, 0]} 
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <planeGeometry args={[0.05, 40]} />
            <meshBasicMaterial color="#00ffff" transparent opacity={0.3} />
          </mesh>
          <mesh 
            position={[0, 0.01, -20 + i * 2]} 
            rotation={[-Math.PI / 2, 0, Math.PI / 2]}
          >
            <planeGeometry args={[0.05, 40]} />
            <meshBasicMaterial color="#00ffff" transparent opacity={0.3} />
          </mesh>
        </group>
      ))}
      
      {/* Central platform - main fighting area */}
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <cylinderGeometry args={[8, 8, 0.3, 32]} />
        <meshStandardMaterial 
          color="#2d2d44" 
          metalness={0.9} 
          roughness={0.1}
          emissive="#4a0080"
          emissiveIntensity={0.2}
        />
      </mesh>
      
      {/* Glowing ring around central platform */}
      <mesh ref={ringRef} position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[8.5, 0.1, 16, 64]} />
        <meshBasicMaterial color="#ff00ff" />
      </mesh>
      
      {/* Force field dome (visual boundary) */}
      <mesh ref={forceFieldRef} position={[0, 12, 0]}>
        <sphereGeometry args={[25, 32, 32, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial 
          color="#00aaff"
          transparent
          opacity={0.15}
          side={THREE.BackSide}
          emissive="#0066ff"
          emissiveIntensity={0.3}
        />
      </mesh>
      
      {/* Floating combat platforms */}
      {platformPositions.map((pos, i) => (
        <mesh 
          key={`platform-${i}`}
          ref={(el) => { if (el) platformRefs.current[i] = el; }}
          position={pos}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[4, 0.5, 4]} />
          <meshStandardMaterial 
            color="#3d3d5c"
            metalness={0.7}
            roughness={0.3}
            emissive={i % 2 === 0 ? "#ff0044" : "#00ff88"}
            emissiveIntensity={0.3}
          />
        </mesh>
      ))}
      
      {/* Cover objects - pillars */}
      {[
        [-5, 1.5, -5],
        [5, 1.5, -5],
        [-5, 1.5, 5],
        [5, 1.5, 5],
      ].map((pos, i) => (
        <mesh key={`pillar-${i}`} position={pos as [number, number, number]} castShadow>
          <cylinderGeometry args={[0.8, 0.8, 3, 8]} />
          <meshStandardMaterial 
            color="#4a4a6a"
            metalness={0.6}
            roughness={0.4}
            emissive="#6600cc"
            emissiveIntensity={0.2}
          />
        </mesh>
      ))}
      
      {/* Barriers for cover */}
      {[
        { pos: [-3, 0.75, 0], rot: 0 },
        { pos: [3, 0.75, 0], rot: 0 },
        { pos: [0, 0.75, -3], rot: Math.PI / 2 },
        { pos: [0, 0.75, 3], rot: Math.PI / 2 },
      ].map((barrier, i) => (
        <mesh 
          key={`barrier-${i}`} 
          position={barrier.pos as [number, number, number]}
          rotation={[0, barrier.rot, 0]}
          castShadow
        >
          <boxGeometry args={[2.5, 1.5, 0.4]} />
          <meshStandardMaterial 
            color="#333355"
            metalness={0.8}
            roughness={0.2}
          />
        </mesh>
      ))}
      
      {/* Dramatic lighting */}
      <ambientLight intensity={0.3} color="#4a4a6a" />
      <pointLight position={[0, 15, 0]} intensity={2} color="#ff00ff" distance={40} />
      <pointLight position={[-15, 10, -15]} intensity={1.5} color="#00ffff" distance={30} />
      <pointLight position={[15, 10, 15]} intensity={1.5} color="#ff0066" distance={30} />
      <pointLight position={[-15, 10, 15]} intensity={1} color="#00ff88" distance={25} />
      <pointLight position={[15, 10, -15]} intensity={1} color="#ffaa00" distance={25} />
      
      {/* Spotlight on center */}
      <spotLight 
        position={[0, 20, 0]} 
        angle={0.5} 
        penumbra={0.5} 
        intensity={3}
        color="#ffffff"
        castShadow
      />
      
      {/* Sky dome - dark with stars effect */}
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[100, 32, 32]} />
        <meshBasicMaterial color="#0a0a1a" side={THREE.BackSide} />
      </mesh>
      
      {/* Fake stars */}
      {Array.from({ length: 100 }).map((_, i) => {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.5;
        const r = 95;
        const x = r * Math.sin(phi) * Math.cos(theta);
        const y = r * Math.cos(phi) + 20;
        const z = r * Math.sin(phi) * Math.sin(theta);
        return (
          <mesh key={`star-${i}`} position={[x, y, z]}>
            <sphereGeometry args={[0.2 + Math.random() * 0.3, 8, 8]} />
            <meshBasicMaterial color={i % 3 === 0 ? "#ffffff" : i % 3 === 1 ? "#aaccff" : "#ffccaa"} />
          </mesh>
        );
      })}
    </group>
  );
};
