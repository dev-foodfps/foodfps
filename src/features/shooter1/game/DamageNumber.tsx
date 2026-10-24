import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface DamageNumberProps {
  position: [number, number, number];
  damage: number;
  onComplete: () => void;
  isKill?: boolean;
}

export const DamageNumber = ({ position, damage, onComplete, isKill = false }: DamageNumberProps) => {
  const groupRef = useRef<THREE.Group>(null);
  const lifetime = useRef(0);
  const startY = useRef(position[1]);
  const completed = useRef(false);

  useFrame(({ camera }, delta) => {
    if (!groupRef.current || completed.current) return;

    lifetime.current += delta;
    
    // Float upward
    groupRef.current.position.y = startY.current + lifetime.current * 2;
    
    // Always face camera
    groupRef.current.quaternion.copy(camera.quaternion);
    
    // Fade out and scale down
    const progress = lifetime.current / 0.8; // 0.8 second duration
    const opacity = Math.max(0, 1 - progress);
    const scale = 1 + progress * 0.5; // Grow slightly
    
    groupRef.current.scale.setScalar(scale);
    
    // Update material opacity
    groupRef.current.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
        child.material.opacity = opacity;
      }
    });
    
    // Remove after animation
    if (lifetime.current > 0.8) {
      completed.current = true;
      onComplete();
    }
  });

  // Determine color based on damage amount and kill status
  const getColor = () => {
    if (isKill) return "#ff4444"; // Red for kills
    if (damage >= 50) return "#ff8800"; // Orange for high damage
    if (damage >= 20) return "#ffff00"; // Yellow for medium damage
    return "#ffffff"; // White for normal damage
  };

  return (
    <group ref={groupRef} position={[position[0] + (Math.random() - 0.5) * 0.5, position[1] + 1.5, position[2] + (Math.random() - 0.5) * 0.5]}>
      {/* Background for readability */}
      <mesh position={[0, 0, -0.01]}>
        <planeGeometry args={[0.5, 0.25]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.5} />
      </mesh>
      {/* Damage text using a simple mesh (we'll render the number as geometry) */}
      <mesh>
        <planeGeometry args={[0.4, 0.2]} />
        <meshBasicMaterial color={getColor()} transparent opacity={1} />
      </mesh>
      {/* Additional visual indicator for damage amount using size */}
      <sprite scale={[0.15 + damage * 0.005, 0.15 + damage * 0.005, 1]}>
        <spriteMaterial color={getColor()} transparent opacity={1} />
      </sprite>
    </group>
  );
};

// HTML-based damage number overlay (rendered outside Canvas)
interface DamagePopupData {
  id: number;
  x: number;
  y: number;
  damage: number;
  isKill: boolean;
}

interface DamageNumberOverlayProps {
  popups: DamagePopupData[];
  onRemove: (id: number) => void;
}

export const DamageNumberOverlay = ({ popups, onRemove }: DamageNumberOverlayProps) => {
  return (
    <div className="fixed inset-0 pointer-events-none z-40 overflow-hidden">
      {popups.map((popup) => (
        <DamagePopup key={popup.id} {...popup} onComplete={() => onRemove(popup.id)} />
      ))}
    </div>
  );
};

const DamagePopup = ({ x, y, damage, isKill, onComplete }: DamagePopupData & { onComplete: () => void }) => {
  const getColor = () => {
    if (isKill) return "text-red-500";
    if (damage >= 50) return "text-orange-400";
    if (damage >= 20) return "text-yellow-400";
    return "text-white";
  };

  const getSize = () => {
    if (isKill) return "text-3xl";
    if (damage >= 50) return "text-2xl";
    if (damage >= 20) return "text-xl";
    return "text-lg";
  };

  return (
    <div
      className={`absolute font-bold ${getColor()} ${getSize()} animate-damage-popup`}
      style={{
        left: x,
        top: y,
        transform: 'translate(-50%, -50%)',
        textShadow: '0 0 4px rgba(0,0,0,0.8), 0 0 8px rgba(0,0,0,0.6)',
        animation: 'damage-float 0.8s ease-out forwards',
      }}
      onAnimationEnd={onComplete}
    >
      {isKill ? `💀 ${damage}` : `-${damage}`}
    </div>
  );
};
