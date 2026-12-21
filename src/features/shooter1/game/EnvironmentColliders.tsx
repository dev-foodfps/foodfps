import { useMemo } from "react";
import * as THREE from "three";

// Collision boxes for the environment
// These are invisible boxes that prevent player from walking through objects

interface ColliderData {
  position: [number, number, number];
  size: [number, number, number];
  rotation?: [number, number, number];
}

// Wall colliders (for the border walls)
const wallColliders: ColliderData[] = [
  // Back wall
  { position: [0, 5, -40], size: [100, 10, 2] },
  // Left wall
  { position: [-50, 5, 0], size: [2, 10, 80], rotation: [0, 0, 0] },
  // Right wall
  { position: [50, 5, 0], size: [2, 10, 80], rotation: [0, 0, 0] },
];

// Tree colliders (trunk only - players can't walk through trees)
const treePositions: [number, number, number][] = [
  [-20, 0, -15],
  [-25, 0, -8],
  [22, 0, -12],
  [18, 0, -20],
  [-15, 0, 10],
  [25, 0, 5],
  [-30, 0, -25],
  [30, 0, -18],
];

// Rock colliders
const rockPositions: Array<{ pos: [number, number, number]; scale: number }> = [
  { pos: [-8, 0, -10], scale: 1.2 },
  { pos: [10, 0, -8], scale: 0.8 },
  { pos: [-12, 0, 5], scale: 1.5 },
  { pos: [15, 0, 8], scale: 1 },
  { pos: [-5, 0, 15], scale: 0.7 },
];

// Building collider
const buildingColliders: ColliderData[] = [
  // Foundation - walkable floor
  { position: [0, 0.4, -25], size: [8, 0.8, 8] },
  // Walls - blocking
  { position: [0, 2, -28.9], size: [8, 4, 0.3] }, // Back wall
  { position: [0, 2, -21.1], size: [8, 4, 0.3] }, // Front wall (with door gap)
  { position: [-3.9, 2, -25], size: [0.3, 4, 8] }, // Left wall
  { position: [3.9, 2, -25], size: [0.3, 4, 8] }, // Right wall
];

interface EnvironmentCollidersProps {
  playerPosition: React.RefObject<THREE.Vector3>;
  onCollision?: (normal: THREE.Vector3) => void;
}

export const getEnvironmentColliders = (): ColliderData[] => {
  const colliders: ColliderData[] = [];
  
  // Add wall colliders
  colliders.push(...wallColliders);
  
  // Add tree trunk colliders (cylinder approximated as box)
  treePositions.forEach(pos => {
    colliders.push({
      position: [pos[0], 2, pos[2]],
      size: [1.2, 4, 1.2], // Tree trunk
    });
  });
  
  // Add rock colliders
  rockPositions.forEach(rock => {
    colliders.push({
      position: [rock.pos[0], rock.scale, rock.pos[2]],
      size: [2 * rock.scale, 2 * rock.scale, 2 * rock.scale],
    });
  });
  
  // Add building colliders
  colliders.push(...buildingColliders);
  
  return colliders;
};

// Check if a position would collide with any environment object
export const checkEnvironmentCollision = (
  position: THREE.Vector3,
  colliders: ColliderData[],
  playerRadius: number = 0.5
): { collides: boolean; pushVector: THREE.Vector3 } => {
  const pushVector = new THREE.Vector3();
  let collides = false;
  
  for (const collider of colliders) {
    const halfSize = [
      collider.size[0] / 2 + playerRadius,
      collider.size[1] / 2,
      collider.size[2] / 2 + playerRadius,
    ];
    
    const dx = position.x - collider.position[0];
    const dy = position.y - collider.position[1];
    const dz = position.z - collider.position[2];
    
    // Check if inside the collider bounds
    if (
      Math.abs(dx) < halfSize[0]! &&
      Math.abs(dy) < halfSize[1]! &&
      Math.abs(dz) < halfSize[2]!
    ) {
      collides = true;
      
      // Calculate push-out vector (push player out of the collider)
      const overlapX = halfSize[0]! - Math.abs(dx);
      const overlapZ = halfSize[2]! - Math.abs(dz);
      
      // Push in the direction of least overlap
      if (overlapX < overlapZ) {
        pushVector.x += dx > 0 ? overlapX : -overlapX;
      } else {
        pushVector.z += dz > 0 ? overlapZ : -overlapZ;
      }
    }
  }
  
  return { collides, pushVector };
};

// Debug visualization of colliders (only in development)
export const EnvironmentColliderDebug = ({ visible = false }: { visible?: boolean }) => {
  const colliders = useMemo(() => getEnvironmentColliders(), []);
  
  if (!visible) return null;
  
  return (
    <group>
      {colliders.map((collider, i) => (
        <mesh
          key={i}
          position={collider.position}
          rotation={collider.rotation || [0, 0, 0]}
        >
          <boxGeometry args={collider.size} />
          <meshBasicMaterial color="red" wireframe transparent opacity={0.3} />
        </mesh>
      ))}
    </group>
  );
};