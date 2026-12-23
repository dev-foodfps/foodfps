import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface HazardZone {
  id: string;
  position: [number, number, number];
  radius: number;
  active: boolean;
  type: 'toxic' | 'lava' | 'electric' | 'acid';
}

interface HazardZoneVisualProps {
  zone: HazardZone;
}

// Lava/Toxic zone with fiery particles - NOW SPREADS
const FireZone = ({ zone }: { zone: HazardZone }) => {
  const particlesRef = useRef<THREE.Points>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const spreadRef = useRef(0.3); // Start at 30% size
  
  const particleCount = 200;
  
  const { positions, velocities, colors } = useMemo(() => {
    const pos = new Float32Array(particleCount * 3);
    const vel = new Float32Array(particleCount * 3);
    const col = new Float32Array(particleCount * 3);
    
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * zone.radius * 0.9;
      pos[i * 3] = Math.cos(angle) * r;
      pos[i * 3 + 1] = Math.random() * 3;
      pos[i * 3 + 2] = Math.sin(angle) * r;
      
      vel[i * 3] = (Math.random() - 0.5) * 0.5;
      vel[i * 3 + 1] = Math.random() * 2 + 1;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
      
      // Orange to red gradient
      const t = Math.random();
      col[i * 3] = 1; // R
      col[i * 3 + 1] = 0.3 + t * 0.4; // G (0.3-0.7 for orange-yellow)
      col[i * 3 + 2] = 0; // B
    }
    return { positions: pos, velocities: vel, colors: col };
  }, [zone.radius]);

  useFrame((state, delta) => {
    if (!zone.active) {
      spreadRef.current = 0.3;
      return;
    }
    
    // Spread the fire over time (grows from 30% to 100% over 8 seconds)
    spreadRef.current = Math.min(1, spreadRef.current + delta * 0.09);
    
    if (!particlesRef.current) return;
    
    const positions = particlesRef.current.geometry.attributes["position"]!.array as Float32Array;
    const currentRadius = zone.radius * spreadRef.current;
    
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3 + 1]! += velocities[i * 3 + 1]! * delta * 2;
      positions[i * 3]! += Math.sin(state.clock.elapsedTime * 2 + i) * delta * 0.3;
      positions[i * 3 + 2]! += Math.cos(state.clock.elapsedTime * 2 + i) * delta * 0.3;
      
      // Reset particle if too high or outside spread
      const dist = Math.sqrt(positions[i * 3]! ** 2 + positions[i * 3 + 2]! ** 2);
      if (positions[i * 3 + 1]! > 4 || dist > currentRadius) {
        const angle = Math.random() * Math.PI * 2;
        const r = Math.random() * currentRadius * 0.9;
        positions[i * 3] = Math.cos(angle) * r;
        positions[i * 3 + 1] = 0;
        positions[i * 3 + 2] = Math.sin(angle) * r;
      }
    }
    particlesRef.current.geometry.attributes["position"]!.needsUpdate = true;

    // Animate ring with spread
    if (ringRef.current) {
      ringRef.current.scale.setScalar(spreadRef.current);
      ringRef.current.rotation.z += delta * 0.5;
      (ringRef.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 
        0.5 + Math.sin(state.clock.elapsedTime * 3) * 0.3;
    }

    // Pulse glow with spread
    if (glowRef.current) {
      const scale = spreadRef.current * (1 + Math.sin(state.clock.elapsedTime * 4) * 0.1);
      glowRef.current.scale.setScalar(scale);
    }
  });

  if (!zone.active) {
    return (
      <group position={zone.position}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[zone.radius * 0.3 - 0.3, zone.radius * 0.3, 64]} />
          <meshStandardMaterial color="#333" transparent opacity={0.3} side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }

  return (
    <group position={zone.position}>
      {/* Ground glow - scales with spread */}
      <mesh ref={glowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <circleGeometry args={[zone.radius, 64]} />
        <meshStandardMaterial
          color={zone.type === 'lava' ? '#ff4500' : '#ff8c00'}
          emissive={zone.type === 'lava' ? '#ff2200' : '#ff6600'}
          emissiveIntensity={0.8}
          transparent
          opacity={0.6}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Animated ring - scales with spread */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}>
        <ringGeometry args={[zone.radius - 0.3, zone.radius, 64]} />
        <meshStandardMaterial
          color="#ffcc00"
          emissive="#ff6600"
          emissiveIntensity={0.5}
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Fire particles */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position" args={[positions, 3]}
            count={particleCount}
            array={positions}
            itemSize={3}
          />
          <bufferAttribute
            attach="attributes-color" args={[colors, 3]}
            count={particleCount}
            array={colors}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.3}
          vertexColors
          transparent
          opacity={0.8}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* Point light for glow */}
      <pointLight color="#ff4500" intensity={2} distance={zone.radius * 2} position={[0, 1, 0]} />
    </group>
  );
};

// Electric zone with lightning bolts - NOW SPREADS
const ElectricZone = ({ zone }: { zone: HazardZone }) => {
  const coreRef = useRef<THREE.Mesh>(null);
  const arcsRef = useRef<THREE.Group>(null);
  const groundRef = useRef<THREE.Mesh>(null);
  const spreadRef = useRef(0.3); // Start at 30% size
  
  const lightningCount = 8;
  
  // Generate lightning bolt geometry
  const generateLightning = (startY: number, endY: number, currentRadius: number, segments: number = 10): THREE.Vector3[] => {
    const points: THREE.Vector3[] = [];
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * currentRadius * 0.8;
    
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const x = Math.cos(angle) * radius * (1 - t * 0.3) + (Math.random() - 0.5) * 1.5;
      const y = startY + (endY - startY) * t;
      const z = Math.sin(angle) * radius * (1 - t * 0.3) + (Math.random() - 0.5) * 1.5;
      points.push(new THREE.Vector3(x, y, z));
    }
    return points;
  };

  useFrame((state, delta) => {
    if (!zone.active) {
      spreadRef.current = 0.3;
      return;
    }

    // Spread the electric zone over time (grows from 30% to 100% over 8 seconds)
    spreadRef.current = Math.min(1, spreadRef.current + delta * 0.09);
    const currentRadius = zone.radius * spreadRef.current;

    // Update ground scale
    if (groundRef.current) {
      groundRef.current.scale.setScalar(spreadRef.current);
    }

    // Animate core
    if (coreRef.current) {
      const pulse = 0.8 + Math.sin(state.clock.elapsedTime * 10) * 0.2;
      coreRef.current.scale.setScalar(pulse);
      (coreRef.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 
        1 + Math.sin(state.clock.elapsedTime * 15) * 0.5;
    }

    // Regenerate lightning every few frames for flickering effect
    if (arcsRef.current && Math.random() > 0.7) {
      arcsRef.current.children.forEach((child) => {
        if (child instanceof THREE.Line) {
          const points = generateLightning(0, 5 + Math.random() * 3, currentRadius);
          child.geometry.setFromPoints(points);
        }
      });
    }

    // Rotate arcs
    if (arcsRef.current) {
      arcsRef.current.rotation.y += 0.02;
    }
  });

  if (!zone.active) {
    return (
      <group position={zone.position}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[zone.radius * 0.3 - 0.3, zone.radius * 0.3, 64]} />
          <meshStandardMaterial color="#222" transparent opacity={0.3} side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }

  const electricMaterial = new THREE.LineBasicMaterial({
    color: 0x00ffff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
  });

  return (
    <group position={zone.position}>
      {/* Electric ground effect - scales with spread */}
      <mesh ref={groundRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <circleGeometry args={[zone.radius, 64]} />
        <meshStandardMaterial
          color="#001133"
          emissive="#0066ff"
          emissiveIntensity={0.5}
          transparent
          opacity={0.4}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Electric core */}
      <mesh ref={coreRef} position={[0, 3, 0]}>
        <sphereGeometry args={[0.5, 16, 16]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#00ffff"
          emissiveIntensity={1.5}
          transparent
          opacity={0.9}
        />
      </mesh>

      {/* Lightning arcs */}
      <group ref={arcsRef}>
        {Array.from({ length: lightningCount }).map((_, i) => {
          const points = generateLightning(0, 5 + Math.random() * 3, zone.radius * 0.3);
          const geometry = new THREE.BufferGeometry().setFromPoints(points);
          return (
            <primitive key={i} object={new THREE.Line(geometry, electricMaterial)} />
          );
        })}
      </group>

      {/* Point lights for glow */}
      <pointLight color="#00aaff" intensity={2} distance={zone.radius * 2} position={[0, 2, 0]} />
    </group>
  );
};

// Acid zone that spreads over time
const AcidZone = ({ zone }: { zone: HazardZone }) => {
  const spreadRef = useRef(0.3); // Start at 30% size
  const bubblesRef = useRef<THREE.Points>(null);
  const poolRef = useRef<THREE.Mesh>(null);
  const edgeRef = useRef<THREE.Mesh>(null);
  
  const bubbleCount = 150;
  
  const { positions, velocities } = useMemo(() => {
    const pos = new Float32Array(bubbleCount * 3);
    const vel = new Float32Array(bubbleCount * 3);
    
    for (let i = 0; i < bubbleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * zone.radius;
      pos[i * 3] = Math.cos(angle) * r;
      pos[i * 3 + 1] = Math.random() * 0.5;
      pos[i * 3 + 2] = Math.sin(angle) * r;
      
      vel[i * 3 + 1] = Math.random() * 0.5 + 0.2;
    }
    return { positions: pos, velocities: vel };
  }, [zone.radius]);

  useFrame((state, delta) => {
    if (!zone.active) {
      spreadRef.current = 0.3;
      return;
    }
    
    // Spread the acid over time (grows from 30% to 100% over 10 seconds)
    spreadRef.current = Math.min(1, spreadRef.current + delta * 0.07);
    
    // Update pool scale
    if (poolRef.current) {
      poolRef.current.scale.setScalar(spreadRef.current);
      const mat = poolRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = 0.7 + Math.sin(state.clock.elapsedTime * 2) * 0.1;
    }
    
    if (edgeRef.current) {
      edgeRef.current.scale.setScalar(spreadRef.current);
      edgeRef.current.rotation.z += delta * 0.3;
    }
    
    // Animate bubbles
    if (bubblesRef.current) {
      const positions = bubblesRef.current.geometry.attributes["position"]!.array as Float32Array;
      const currentRadius = zone.radius * spreadRef.current;
      
      for (let i = 0; i < bubbleCount; i++) {
        positions[i * 3 + 1]! += velocities[i * 3 + 1]! * delta;
        
        // Pop and respawn bubbles
        if (positions[i * 3 + 1]! > 1) {
          const angle = Math.random() * Math.PI * 2;
          const r = Math.random() * currentRadius;
          positions[i * 3] = Math.cos(angle) * r;
          positions[i * 3 + 1] = 0;
          positions[i * 3 + 2] = Math.sin(angle) * r;
        }
        
        // Keep bubbles within current spread
        const dist = Math.sqrt(positions[i * 3]! ** 2 + positions[i * 3 + 2]! ** 2);
        if (dist > currentRadius) {
          const angle = Math.atan2(positions[i * 3 + 2]!, positions[i * 3]!);
          positions[i * 3] = Math.cos(angle) * currentRadius * 0.9;
          positions[i * 3 + 2] = Math.sin(angle) * currentRadius * 0.9;
        }
      }
      bubblesRef.current.geometry.attributes["position"]!.needsUpdate = true;
    }
  });

  if (!zone.active) {
    return (
      <group position={zone.position}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[zone.radius * 0.3 - 0.3, zone.radius * 0.3, 64]} />
          <meshStandardMaterial color="#1a4d1a" transparent opacity={0.3} side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }

  return (
    <group position={zone.position}>
      {/* Acid pool - scales with spread */}
      <mesh ref={poolRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[zone.radius, 64]} />
        <meshStandardMaterial
          color="#39ff14"
          emissive="#00ff00"
          emissiveIntensity={0.4}
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Spreading edge effect */}
      <mesh ref={edgeRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <ringGeometry args={[zone.radius - 0.4, zone.radius, 64]} />
        <meshStandardMaterial
          color="#7fff00"
          emissive="#39ff14"
          emissiveIntensity={0.8}
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Bubbling particles */}
      <points ref={bubblesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position" args={[positions, 3]}
            count={bubbleCount}
            array={positions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.2}
          color="#7fff00"
          transparent
          opacity={0.9}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* Toxic fumes rising */}
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          position={[
            Math.cos((i / 5) * Math.PI * 2) * zone.radius * 0.5 * spreadRef.current,
            0.5 + Math.sin(Date.now() * 0.002 + i) * 0.3,
            Math.sin((i / 5) * Math.PI * 2) * zone.radius * 0.5 * spreadRef.current,
          ]}
        >
          <sphereGeometry args={[0.3, 8, 8]} />
          <meshStandardMaterial
            color="#39ff14"
            emissive="#00ff00"
            emissiveIntensity={0.5}
            transparent
            opacity={0.4}
          />
        </mesh>
      ))}

      {/* Glow light */}
      <pointLight color="#39ff14" intensity={1.5} distance={zone.radius * 2} position={[0, 0.5, 0]} />
    </group>
  );
};

export const HazardZoneVisual = ({ zone }: HazardZoneVisualProps) => {
  if (zone.type === 'electric') {
    return <ElectricZone zone={zone} />;
  }
  if (zone.type === 'acid') {
    return <AcidZone zone={zone} />;
  }
  return <FireZone zone={zone} />;
};
