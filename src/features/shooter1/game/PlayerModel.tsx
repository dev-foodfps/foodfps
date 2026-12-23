import { useRef, MutableRefObject, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { CustomSkinColors } from "../types";

// Skin color definitions
const SKIN_COLORS: Record<string, { body: string; head: string; vest: string; belt: string; legs?: string; boots?: string }> = {
  gray: { body: '#5a5a5a', head: '#707070', vest: '#3d3d3d', belt: '#2a2a2a', legs: '#4a4a4a', boots: '#1a1a1a' },
  red: { body: '#dc2626', head: '#ef4444', vest: '#991b1b', belt: '#7f1d1d', legs: '#b91c1c', boots: '#1a1a1a' },
  blue: { body: '#2563eb', head: '#3b82f6', vest: '#1d4ed8', belt: '#1e40af', legs: '#1d4ed8', boots: '#1a1a1a' },
  green: { body: '#16a34a', head: '#22c55e', vest: '#15803d', belt: '#166534', legs: '#15803d', boots: '#1a1a1a' },
  purple: { body: '#9333ea', head: '#a855f7', vest: '#7e22ce', belt: '#6b21a8', legs: '#7e22ce', boots: '#1a1a1a' },
  orange: { body: '#ea580c', head: '#f97316', vest: '#c2410c', belt: '#9a3412', legs: '#c2410c', boots: '#1a1a1a' },
  pink: { body: '#db2777', head: '#ec4899', vest: '#be185d', belt: '#9d174d', legs: '#be185d', boots: '#1a1a1a' },
  cyan: { body: '#0891b2', head: '#06b6d4', vest: '#0e7490', belt: '#155e75', legs: '#0e7490', boots: '#1a1a1a' },
  gold: { body: '#ca8a04', head: '#eab308', vest: '#a16207', belt: '#854d0e', legs: '#a16207', boots: '#1a1a1a' },
  rainbow: { body: '#ec4899', head: '#8b5cf6', vest: '#06b6d4', belt: '#22c55e', legs: '#f97316', boots: '#ef4444' },
  neon: { body: '#22d3ee', head: '#a3e635', vest: '#f472b6', belt: '#818cf8', legs: '#22d3ee', boots: '#a3e635' },
  galaxy: { body: '#312e81', head: '#4c1d95', vest: '#1e1b4b', belt: '#0f0a2e', legs: '#312e81', boots: '#1e1b4b' },
};

interface PlayerModelProps {
  controlsRef: MutableRefObject<any>;
  isMoving: boolean;
  currentWeapon?: 'rifle' | 'pistol' | 'ak47' | undefined;
  playerPositionRef?: MutableRefObject<THREE.Vector3> | undefined;
  playerRotationRef?: MutableRefObject<number> | undefined;
  isThirdPerson?: boolean | undefined;
  skinId?: string | undefined;
  customColors?: CustomSkinColors | null | undefined;
  isOwnerSkin?: boolean | undefined; // Show crown for owner skins
}

export const PlayerModel = ({ 
  controlsRef, 
  isMoving, 
  currentWeapon = 'rifle',
  playerPositionRef,
  playerRotationRef,
  isThirdPerson = false,
  skinId = 'gray',
  customColors = null,
  isOwnerSkin = false
}: PlayerModelProps) => {
  const groupRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const legRotation = useRef(0);

  // Get skin colors
  const colors = useMemo(() => {
    if (skinId === 'custom' && customColors) return customColors;
    return SKIN_COLORS[skinId] || SKIN_COLORS["gray"]!;
  }, [skinId, customColors]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    // In third-person mode, use the refs directly (don't follow camera)
    if (isThirdPerson && playerPositionRef && playerRotationRef) {
      const playerPos = playerPositionRef.current;
      groupRef.current.position.set(playerPos.x, 0.7, playerPos.z);
      groupRef.current.rotation.y = playerRotationRef.current;
    } else if (controlsRef.current) {
      // First-person mode: follow camera position
      const camera = state.camera;
      
      // Get camera direction for rotation
      const cameraDirection = new THREE.Vector3();
      camera.getWorldDirection(cameraDirection);
      const angle = Math.atan2(cameraDirection.x, cameraDirection.z);
      
      // Update refs for third-person camera
      if (playerRotationRef) {
        playerRotationRef.current = angle;
      }
      
      // Get player position from camera (ground level)
      const playerPos = new THREE.Vector3(camera.position.x, 0.7, camera.position.z);
      
      if (playerPositionRef) {
        playerPositionRef.current.set(camera.position.x, 0, camera.position.z);
      }
      
      // Position player model at camera X/Z but on ground
      groupRef.current.position.copy(playerPos);
      groupRef.current.rotation.y = angle;
    }

    // Walking animation
    if (isMoving) {
      legRotation.current += delta * 10;
      
      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = Math.sin(legRotation.current) * 0.6;
        rightLegRef.current.rotation.x = Math.sin(legRotation.current + Math.PI) * 0.6;
      }
      
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = Math.sin(legRotation.current + Math.PI) * 0.4;
        rightArmRef.current.rotation.x = Math.sin(legRotation.current) * 0.4;
      }
    } else {
      // Reset to idle pose
      if (leftLegRef.current) leftLegRef.current.rotation.x = 0;
      if (rightLegRef.current) rightLegRef.current.rotation.x = 0;
      if (leftArmRef.current) leftArmRef.current.rotation.x = 0;
      if (rightArmRef.current) rightArmRef.current.rotation.x = 0;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Crown for Owner skins - floating above head */}
      {isOwnerSkin && (
        <group position={[0, 1.35, 0]}>
          {/* Crown base ring */}
          <mesh>
            <cylinderGeometry args={[0.12, 0.15, 0.06, 6]} />
            <meshStandardMaterial 
              color="#fbbf24"
              emissive="#fbbf24"
              emissiveIntensity={0.8}
              metalness={1}
              roughness={0}
            />
          </mesh>
          {/* Crown points */}
          {[0, 60, 120, 180, 240, 300].map((angle, i) => (
            <mesh 
              key={i} 
              position={[
                Math.cos(angle * Math.PI / 180) * 0.1,
                0.08,
                Math.sin(angle * Math.PI / 180) * 0.1
              ]}
            >
              <coneGeometry args={[0.03, 0.1, 4]} />
              <meshStandardMaterial 
                color="#fbbf24"
                emissive="#fbbf24"
                emissiveIntensity={1}
                metalness={1}
              />
            </mesh>
          ))}
          {/* Crown jewel */}
          <mesh position={[0, 0.15, 0]}>
            <sphereGeometry args={[0.035, 16, 16]} />
            <meshStandardMaterial 
              color="#dc2626"
              emissive="#dc2626"
              emissiveIntensity={2}
            />
          </mesh>
          {/* Glow light */}
          <pointLight intensity={2} distance={3} color="#fbbf24" />
        </group>
      )}

      {/* Head with helmet */}
      <group position={[0, 0.95, 0]}>
        {/* Base head */}
        <mesh>
          <sphereGeometry args={[0.14, 16, 16]} />
          <meshStandardMaterial 
            color={colors.head} 
            metalness={0.1}
            roughness={0.8}
          />
        </mesh>
        {/* Helmet */}
        <mesh position={[0, 0.03, 0]}>
          <sphereGeometry args={[0.16, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial 
            color={colors.vest} 
            metalness={0.3}
            roughness={0.6}
          />
        </mesh>
        {/* Visor */}
        <mesh position={[0, -0.02, 0.12]} rotation={[0.2, 0, 0]}>
          <boxGeometry args={[0.2, 0.08, 0.02]} />
          <meshStandardMaterial 
            color="#1a1a1a" 
            metalness={0.9}
            roughness={0.1}
          />
        </mesh>
      </group>
      
      {/* Neck */}
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[0.07, 0.08, 0.1, 8]} />
        <meshStandardMaterial color={colors.body} roughness={0.8} />
      </mesh>
      
      {/* Torso with tactical vest */}
      <group position={[0, 0.38, 0]}>
        {/* Base torso */}
        <mesh>
          <boxGeometry args={[0.42, 0.55, 0.22]} />
          <meshStandardMaterial 
            color={colors.body}
            metalness={0.1}
            roughness={0.8}
          />
        </mesh>
        {/* Tactical vest front */}
        <mesh position={[0, 0.05, 0.08]}>
          <boxGeometry args={[0.38, 0.45, 0.1]} />
          <meshStandardMaterial 
            color={colors.vest}
            metalness={0.15}
            roughness={0.7}
          />
        </mesh>
        {/* Ammo pouches */}
        <mesh position={[-0.12, -0.1, 0.14]}>
          <boxGeometry args={[0.08, 0.12, 0.06]} />
          <meshStandardMaterial color={colors.belt} roughness={0.9} />
        </mesh>
        <mesh position={[0, -0.1, 0.14]}>
          <boxGeometry args={[0.08, 0.12, 0.06]} />
          <meshStandardMaterial color={colors.belt} roughness={0.9} />
        </mesh>
        <mesh position={[0.12, -0.1, 0.14]}>
          <boxGeometry args={[0.08, 0.12, 0.06]} />
          <meshStandardMaterial color={colors.belt} roughness={0.9} />
        </mesh>
      </group>
      
      {/* Belt */}
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.44, 0.08, 0.24]} />
        <meshStandardMaterial color={colors.belt} roughness={0.9} metalness={0.2} />
      </mesh>
      
      {/* Left arm (holding weapon) */}
      <group position={[-0.3, 0.45, 0]}>
        {/* Upper arm */}
        <mesh ref={leftArmRef} position={[0, -0.1, 0.1]} rotation={[0.5, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.055, 0.25, 8]} />
          <meshStandardMaterial color={colors.body} roughness={0.8} />
        </mesh>
        {/* Forearm */}
        <mesh position={[0, -0.25, 0.25]} rotation={[1, 0, 0]}>
          <cylinderGeometry args={[0.055, 0.05, 0.25, 8]} />
          <meshStandardMaterial color={colors.body} roughness={0.8} />
        </mesh>
      </group>
      
      {/* Right arm */}
      <group position={[0.3, 0.45, 0]}>
        {/* Upper arm */}
        <mesh ref={rightArmRef} position={[0, -0.1, 0.08]} rotation={[0.4, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.055, 0.25, 8]} />
          <meshStandardMaterial color={colors.body} roughness={0.8} />
        </mesh>
        {/* Forearm */}
        <mesh position={[0, -0.22, 0.22]} rotation={[0.8, 0, 0]}>
          <cylinderGeometry args={[0.055, 0.05, 0.25, 8]} />
          <meshStandardMaterial color={colors.body} roughness={0.8} />
        </mesh>
      </group>
      
      {/* Weapon in hands */}
      <group position={[0, 0.25, 0.35]} rotation={[0, 0, 0]}>
        {currentWeapon === 'rifle' && (
          <group scale={0.65}>
            {/* Rifle body - tactical assault rifle design */}
            <mesh position={[0, 0, -0.15]} rotation={[Math.PI / 2, 0, 0]}>
              <boxGeometry args={[0.065, 0.32, 0.085]} />
              <meshStandardMaterial color="#1a1a1a" metalness={0.95} roughness={0.15} />
            </mesh>
            {/* Rifle barrel with suppressor */}
            <mesh position={[0, 0, -0.36]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.018, 0.016, 0.18, 12]} />
              <meshStandardMaterial color="#0d0d0d" metalness={0.98} roughness={0.1} />
            </mesh>
            {/* Suppressor attachment */}
            <mesh position={[0, 0, -0.48]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.08, 12]} />
              <meshStandardMaterial color="#2d2d2d" metalness={0.8} roughness={0.3} />
            </mesh>
            {/* Rifle stock - adjustable style */}
            <mesh position={[0, 0.02, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
              <boxGeometry args={[0.05, 0.15, 0.05]} />
              <meshStandardMaterial color="#3d3d3d" metalness={0.6} roughness={0.5} />
            </mesh>
            {/* Stock buffer tube */}
            <mesh position={[0, 0.02, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.08, 8]} />
              <meshStandardMaterial color="#2a2a2a" metalness={0.85} roughness={0.2} />
            </mesh>
            {/* Rifle scope - red dot sight */}
            <mesh position={[0, 0.075, -0.1]}>
              <boxGeometry args={[0.035, 0.04, 0.08]} />
              <meshStandardMaterial color="#1a1a1a" metalness={0.9} roughness={0.2} />
            </mesh>
            {/* Scope lens */}
            <mesh position={[0, 0.075, -0.06]}>
              <cylinderGeometry args={[0.012, 0.012, 0.01, 8]} />
              <meshStandardMaterial color="#ff0000" emissive="#ff0000" emissiveIntensity={0.3} metalness={0.1} roughness={0.1} />
            </mesh>
            {/* Foregrip */}
            <mesh position={[0, -0.06, -0.22]} rotation={[0.2, 0, 0]}>
              <boxGeometry args={[0.03, 0.08, 0.04]} />
              <meshStandardMaterial color="#1d1d1d" roughness={0.8} />
            </mesh>
            {/* Picatinny rail top */}
            <mesh position={[0, 0.05, -0.15]}>
              <boxGeometry args={[0.04, 0.01, 0.2]} />
              <meshStandardMaterial color="#2a2a2a" metalness={0.9} roughness={0.15} />
            </mesh>
            {/* Magazine */}
            <mesh position={[0, -0.07, -0.12]} rotation={[0.15, 0, 0]}>
              <boxGeometry args={[0.035, 0.1, 0.04]} />
              <meshStandardMaterial color="#1a1a1a" metalness={0.85} roughness={0.2} />
            </mesh>
          </group>
        )}
        {currentWeapon === 'pistol' && (
          <group scale={0.6}>
            {/* Pistol slide - tactical design */}
            <mesh position={[0, 0.025, -0.06]} rotation={[Math.PI / 2, 0, 0]}>
              <boxGeometry args={[0.042, 0.14, 0.055]} />
              <meshStandardMaterial color="#1a1a1a" metalness={0.97} roughness={0.08} />
            </mesh>
            {/* Slide serrations (visual) */}
            <mesh position={[0, 0.025, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <boxGeometry args={[0.044, 0.03, 0.058]} />
              <meshStandardMaterial color="#2a2a2a" metalness={0.9} roughness={0.15} />
            </mesh>
            {/* Pistol frame */}
            <mesh position={[0, -0.01, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <boxGeometry args={[0.045, 0.12, 0.055]} />
              <meshStandardMaterial color="#2d2d2d" metalness={0.85} roughness={0.2} />
            </mesh>
            {/* Grip - textured */}
            <mesh position={[0, -0.055, 0.02]} rotation={[0.15, 0, 0]}>
              <boxGeometry args={[0.04, 0.08, 0.04]} />
              <meshStandardMaterial color="#1a1a1a" roughness={0.9} />
            </mesh>
            {/* Barrel */}
            <mesh position={[0, 0.025, -0.14]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.06, 10]} />
              <meshStandardMaterial color="#0d0d0d" metalness={0.98} roughness={0.05} />
            </mesh>
            {/* Compensator */}
            <mesh position={[0, 0.025, -0.17]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.018, 0.015, 0.025, 10]} />
              <meshStandardMaterial color="#3a3a3a" metalness={0.9} roughness={0.1} />
            </mesh>
            {/* Trigger guard */}
            <mesh position={[0, -0.03, -0.04]}>
              <torusGeometry args={[0.025, 0.005, 8, 12, Math.PI]} />
              <meshStandardMaterial color="#2a2a2a" metalness={0.85} roughness={0.2} />
            </mesh>
            {/* Magazine base */}
            <mesh position={[0, -0.1, 0.02]}>
              <boxGeometry args={[0.035, 0.02, 0.035]} />
              <meshStandardMaterial color="#4a4a4a" metalness={0.8} roughness={0.3} />
            </mesh>
            {/* Mini red dot */}
            <mesh position={[0, 0.06, -0.04]}>
              <boxGeometry args={[0.02, 0.02, 0.03]} />
              <meshStandardMaterial color="#1a1a1a" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.06, -0.025]}>
              <sphereGeometry args={[0.005, 8, 8]} />
              <meshStandardMaterial color="#ff0000" emissive="#ff0000" emissiveIntensity={0.5} />
            </mesh>
          </group>
        )}
        {currentWeapon === 'ak47' && (
          <group scale={0.6}>
            {/* AK-47 receiver - authentic design */}
            <mesh position={[0, 0, -0.16]} rotation={[Math.PI / 2, 0, 0]}>
              <boxGeometry args={[0.065, 0.38, 0.085]} />
              <meshStandardMaterial color="#2d2d2d" metalness={0.82} roughness={0.25} />
            </mesh>
            {/* Gas tube */}
            <mesh position={[0, 0.04, -0.26]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.15, 8]} />
              <meshStandardMaterial color="#1a1a1a" metalness={0.9} roughness={0.15} />
            </mesh>
            {/* Wooden handguard - top */}
            <mesh position={[0, 0.025, -0.24]} rotation={[Math.PI / 2, 0, 0]}>
              <boxGeometry args={[0.05, 0.12, 0.03]} />
              <meshStandardMaterial color="#8B4513" roughness={0.85} />
            </mesh>
            {/* Wooden handguard - bottom */}
            <mesh position={[0, -0.025, -0.24]} rotation={[Math.PI / 2, 0, 0]}>
              <boxGeometry args={[0.05, 0.12, 0.03]} />
              <meshStandardMaterial color="#6B3510" roughness={0.85} />
            </mesh>
            {/* AK barrel */}
            <mesh position={[0, 0.02, -0.4]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.016, 0.016, 0.16, 10]} />
              <meshStandardMaterial color="#1a1a1a" metalness={0.95} roughness={0.1} />
            </mesh>
            {/* Muzzle brake */}
            <mesh position={[0, 0.02, -0.5]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.022, 0.018, 0.04, 10]} />
              <meshStandardMaterial color="#3d3d3d" metalness={0.9} roughness={0.2} />
            </mesh>
            {/* Front sight block */}
            <mesh position={[0, 0.06, -0.38]}>
              <boxGeometry args={[0.015, 0.05, 0.02]} />
              <meshStandardMaterial color="#2a2a2a" metalness={0.85} roughness={0.2} />
            </mesh>
            {/* Wooden stock */}
            <mesh position={[0, -0.02, 0.08]} rotation={[-0.1, 0, 0]}>
              <boxGeometry args={[0.055, 0.08, 0.2]} />
              <meshStandardMaterial color="#5C3317" roughness={0.9} />
            </mesh>
            {/* Stock butt plate */}
            <mesh position={[0, -0.04, 0.18]} rotation={[-0.1, 0, 0]}>
              <boxGeometry args={[0.06, 0.1, 0.02]} />
              <meshStandardMaterial color="#1a1a1a" roughness={0.8} />
            </mesh>
            {/* Pistol grip - wood */}
            <mesh position={[0, -0.08, -0.04]} rotation={[0.25, 0, 0]}>
              <boxGeometry args={[0.045, 0.1, 0.035]} />
              <meshStandardMaterial color="#6B3510" roughness={0.85} />
            </mesh>
            {/* Curved magazine - iconic AK look */}
            <mesh position={[0, -0.12, -0.14]} rotation={[0.2, 0, 0]}>
              <boxGeometry args={[0.042, 0.14, 0.05]} />
              <meshStandardMaterial color="#3a3a3a" metalness={0.75} roughness={0.28} />
            </mesh>
            {/* Magazine curve detail */}
            <mesh position={[0, -0.17, -0.12]} rotation={[0.35, 0, 0]}>
              <boxGeometry args={[0.04, 0.04, 0.045]} />
              <meshStandardMaterial color="#3a3a3a" metalness={0.75} roughness={0.28} />
            </mesh>
            {/* Rear sight */}
            <mesh position={[0, 0.055, -0.08]}>
              <boxGeometry args={[0.04, 0.02, 0.02]} />
              <meshStandardMaterial color="#2a2a2a" metalness={0.85} roughness={0.2} />
            </mesh>
            {/* Dust cover */}
            <mesh position={[0, 0.04, -0.12]}>
              <boxGeometry args={[0.058, 0.015, 0.1]} />
              <meshStandardMaterial color="#3d3d3d" metalness={0.8} roughness={0.25} />
            </mesh>
          </group>
        )}
      </group>
      
      {/* Left leg */}
      <group position={[-0.1, -0.15, 0]}>
        {/* Thigh */}
        <mesh ref={leftLegRef} position={[0, -0.15, 0]}>
          <cylinderGeometry args={[0.08, 0.07, 0.35, 8]} />
          <meshStandardMaterial color={colors.body} roughness={0.8} />
        </mesh>
        {/* Shin */}
        <mesh position={[0, -0.4, 0]}>
          <cylinderGeometry args={[0.07, 0.06, 0.35, 8]} />
          <meshStandardMaterial color={colors.body} roughness={0.8} />
        </mesh>
        {/* Boot */}
        <mesh position={[0, -0.62, 0.02]}>
          <boxGeometry args={[0.1, 0.1, 0.16]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.9} />
        </mesh>
      </group>
      
      {/* Right leg */}
      <group position={[0.1, -0.15, 0]}>
        {/* Thigh */}
        <mesh ref={rightLegRef} position={[0, -0.15, 0]}>
          <cylinderGeometry args={[0.08, 0.07, 0.35, 8]} />
          <meshStandardMaterial color={colors.body} roughness={0.8} />
        </mesh>
        {/* Shin */}
        <mesh position={[0, -0.4, 0]}>
          <cylinderGeometry args={[0.07, 0.06, 0.35, 8]} />
          <meshStandardMaterial color={colors.body} roughness={0.8} />
        </mesh>
        {/* Boot */}
        <mesh position={[0, -0.62, 0.02]}>
          <boxGeometry args={[0.1, 0.1, 0.16]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
};