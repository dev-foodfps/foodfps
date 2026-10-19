import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

// Seeded random for consistent positions
const seededRandom = (seed: number) => {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

// Pre-compute grass patches once
const grassPatches = Array.from({ length: 50 }).map((_, i) => ({
  rotation: seededRandom(i * 3) * Math.PI,
  x: (seededRandom(i * 5) - 0.5) * 80,
  z: (seededRandom(i * 7) - 0.5) * 80,
  radius: 1 + seededRandom(i * 11) * 2,
  color: seededRandom(i * 13) > 0.5 ? "#2E7D32" : "#4CAF50",
}));

// Grass texture pattern with color variation
const GrassPlane = () => {
  return (
    <group>
      {/* Main grass ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[150, 150, 32, 32]} />
        <meshStandardMaterial color="#3D8C40" roughness={0.85} metalness={0} />
      </mesh>
      
      {/* Grass detail patches for visual variety - static positions */}
      {grassPatches.map((patch, i) => (
        <mesh
          key={i}
          rotation={[-Math.PI / 2, 0, patch.rotation]}
          position={[patch.x, 0.01, patch.z]}
        >
          <circleGeometry args={[patch.radius, 8]} />
          <meshStandardMaterial 
            color={patch.color} 
            roughness={0.9} 
            transparent
            opacity={0.6}
          />
        </mesh>
      ))}
    </group>
  );
};

// Pre-compute brick colors based on position
const getBrickColor = (col: number, row: number) => {
  const seed = col * 17 + row * 31;
  const saturation = 20 + seededRandom(seed) * 10;
  const lightness = 25 + seededRandom(seed + 100) * 15;
  return `hsl(30, ${saturation}%, ${lightness}%)`;
};

// Fortnite-style stone/brick wall texture
const StoneWall = ({ position, rotation = [0, 0, 0], size = [30, 8, 1] }: {
  position: [number, number, number];
  rotation?: [number, number, number];
  size?: [number, number, number];
}) => {
  // Memoize brick data to prevent recalculation
  const bricks = useMemo(() => {
    const result: Array<{ col: number; row: number; color: string }> = [];
    const cols = Math.floor(size[0] / 3);
    const rows = Math.floor(size[1] / 1.5);
    for (let col = 0; col < cols; col++) {
      for (let row = 0; row < rows; row++) {
        result.push({
          col,
          row,
          color: getBrickColor(col, row),
        });
      }
    }
    return result;
  }, [size[0], size[1]]);

  return (
    <group position={position} rotation={rotation}>
      {/* Main wall */}
      <mesh position={[0, size[1] / 2, 0]}>
        <boxGeometry args={size} />
        <meshStandardMaterial color="#5D4E37" roughness={0.95} metalness={0.05} />
      </mesh>
      
      {/* Stone brick pattern overlay - static colors */}
      {bricks.map((brick) => (
        <mesh
          key={`${brick.col}-${brick.row}`}
          position={[
            -size[0] / 2 + 1.5 + brick.col * 3 + (brick.row % 2) * 1.5,
            0.8 + brick.row * 1.5,
            size[2] / 2 + 0.01
          ]}
        >
          <planeGeometry args={[2.8, 1.3]} />
          <meshStandardMaterial color={brick.color} roughness={0.9} />
        </mesh>
      ))}
      
      {/* Wall top cap */}
      <mesh position={[0, size[1] + 0.2, 0]}>
        <boxGeometry args={[size[0] + 0.4, 0.4, size[2] + 0.2]} />
        <meshStandardMaterial color="#4A3C2A" roughness={0.85} />
      </mesh>
    </group>
  );
};

// Fortnite-style tree
const FortniteTree = ({ position }: { position: [number, number, number] }) => {
  const treeRef = useRef<THREE.Group>(null);
  const swayOffset = useRef(Math.random() * Math.PI * 2);
  
  useFrame((state) => {
    if (treeRef.current) {
      const sway = Math.sin(state.clock.getElapsedTime() * 0.5 + swayOffset.current) * 0.02;
      treeRef.current.rotation.z = sway;
    }
  });

  return (
    <group ref={treeRef} position={position}>
      {/* Trunk */}
      <mesh position={[0, 2, 0]}>
        <cylinderGeometry args={[0.4, 0.6, 4, 8]} />
        <meshStandardMaterial color="#5D4037" roughness={0.9} />
      </mesh>
      
      {/* Trunk bark details */}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0.35, 1 + i * 0.8, 0]} rotation={[0, i * 0.5, 0]}>
          <boxGeometry args={[0.15, 0.6, 0.1]} />
          <meshStandardMaterial color="#3E2723" roughness={0.95} />
        </mesh>
      ))}
      
      {/* Foliage layers - Fortnite cartoon style */}
      <mesh position={[0, 5, 0]}>
        <sphereGeometry args={[2.5, 8, 6]} />
        <meshStandardMaterial color="#2E7D32" roughness={0.8} />
      </mesh>
      <mesh position={[1, 4.5, 0.5]}>
        <sphereGeometry args={[1.8, 8, 6]} />
        <meshStandardMaterial color="#388E3C" roughness={0.8} />
      </mesh>
      <mesh position={[-0.8, 4.2, -0.5]}>
        <sphereGeometry args={[1.6, 8, 6]} />
        <meshStandardMaterial color="#43A047" roughness={0.8} />
      </mesh>
      <mesh position={[0, 6, 0]}>
        <coneGeometry args={[1.5, 2, 8]} />
        <meshStandardMaterial color="#1B5E20" roughness={0.8} />
      </mesh>
    </group>
  );
};

// Rock formation
const Rock = ({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) => {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.5, 0]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#757575" roughness={0.9} metalness={0.1} />
      </mesh>
      <mesh position={[0.6, 0.3, 0.3]} scale={0.6}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#616161" roughness={0.95} />
      </mesh>
    </group>
  );
};

// Bush
const Bush = ({ position }: { position: [number, number, number] }) => {
  return (
    <group position={position}>
      <mesh position={[0, 0.5, 0]}>
        <sphereGeometry args={[0.8, 8, 6]} />
        <meshStandardMaterial color="#2E7D32" roughness={0.85} />
      </mesh>
      <mesh position={[0.4, 0.4, 0.3]}>
        <sphereGeometry args={[0.5, 8, 6]} />
        <meshStandardMaterial color="#388E3C" roughness={0.85} />
      </mesh>
      <mesh position={[-0.3, 0.3, -0.2]}>
        <sphereGeometry args={[0.4, 8, 6]} />
        <meshStandardMaterial color="#43A047" roughness={0.85} />
      </mesh>
    </group>
  );
};

// Building structure base
const BuildingBase = ({ position }: { position: [number, number, number] }) => {
  return (
    <group position={position}>
      {/* Foundation */}
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[8, 0.4, 8]} />
        <meshStandardMaterial color="#9E9E9E" roughness={0.8} />
      </mesh>
      
      {/* Walls */}
      <mesh position={[0, 2, -3.9]}>
        <boxGeometry args={[8, 4, 0.3]} />
        <meshStandardMaterial color="#BCAAA4" roughness={0.85} />
      </mesh>
      <mesh position={[0, 2, 3.9]}>
        <boxGeometry args={[8, 4, 0.3]} />
        <meshStandardMaterial color="#BCAAA4" roughness={0.85} />
      </mesh>
      <mesh position={[-3.9, 2, 0]}>
        <boxGeometry args={[0.3, 4, 8]} />
        <meshStandardMaterial color="#A1887F" roughness={0.85} />
      </mesh>
      <mesh position={[3.9, 2, 0]}>
        <boxGeometry args={[0.3, 4, 8]} />
        <meshStandardMaterial color="#A1887F" roughness={0.85} />
      </mesh>
      
      {/* Windows */}
      {[-1.5, 1.5].map((x, i) => (
        <mesh key={i} position={[x, 2.5, -4.01]}>
          <planeGeometry args={[1.5, 2]} />
          <meshStandardMaterial color="#81D4FA" roughness={0.3} metalness={0.1} />
        </mesh>
      ))}
      
      {/* Door frame */}
      <mesh position={[0, 1.5, 4.01]}>
        <planeGeometry args={[2, 3]} />
        <meshStandardMaterial color="#5D4037" roughness={0.8} />
      </mesh>
    </group>
  );
};

export const FortniteEnvironment = () => {
  // Tree positions
  const treePositions: [number, number, number][] = useMemo(() => [
    [-20, 0, -15],
    [-25, 0, -8],
    [22, 0, -12],
    [18, 0, -20],
    [-15, 0, 10],
    [25, 0, 5],
    [-30, 0, -25],
    [30, 0, -18],
  ], []);

  // Rock positions
  const rockPositions: Array<{ pos: [number, number, number]; scale: number }> = useMemo(() => [
    { pos: [-8, 0, -10], scale: 1.2 },
    { pos: [10, 0, -8], scale: 0.8 },
    { pos: [-12, 0, 5], scale: 1.5 },
    { pos: [15, 0, 8], scale: 1 },
    { pos: [-5, 0, 15], scale: 0.7 },
  ], []);

  // Bush positions
  const bushPositions: [number, number, number][] = useMemo(() => [
    [-6, 0, -5],
    [8, 0, -3],
    [-3, 0, 8],
    [12, 0, 12],
    [-18, 0, -3],
    [20, 0, -5],
  ], []);

  return (
    <>
      {/* Skybox color via fog-like ambient */}
      <color attach="background" args={["#87CEEB"]} />
      <fog attach="fog" args={["#87CEEB", 50, 120]} />
      
      {/* Enhanced lighting for Fortnite style */}
      <ambientLight intensity={0.6} color="#FFF8E1" />
      <directionalLight
        position={[30, 50, 20]}
        intensity={1.2}
        color="#FFFDE7"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />
      <hemisphereLight args={["#87CEEB", "#3D8C40", 0.4]} />
      
      {/* Grass ground */}
      <GrassPlane />
      
      {/* Border walls - stone style */}
      <StoneWall position={[0, 0, -40]} size={[100, 10, 2]} />
      <StoneWall position={[-50, 0, 0]} rotation={[0, Math.PI / 2, 0]} size={[80, 10, 2]} />
      <StoneWall position={[50, 0, 0]} rotation={[0, Math.PI / 2, 0]} size={[80, 10, 2]} />
      
      {/* Trees */}
      {treePositions.map((pos, i) => (
        <FortniteTree key={`tree-${i}`} position={pos} />
      ))}
      
      {/* Rocks */}
      {rockPositions.map((rock, i) => (
        <Rock key={`rock-${i}`} position={rock.pos} scale={rock.scale} />
      ))}
      
      {/* Bushes */}
      {bushPositions.map((pos, i) => (
        <Bush key={`bush-${i}`} position={pos} />
      ))}
      
      {/* Building */}
      <BuildingBase position={[0, 0, -25]} />
    </>
  );
};
