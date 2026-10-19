import { MutableRefObject, useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

interface ThirdPersonCameraProps {
  controlsRef: MutableRefObject<any>;
  enabled: boolean;
  orbitEnabled?: boolean;
  playerPositionRef: MutableRefObject<THREE.Vector3>;
  playerRotationRef: MutableRefObject<number>;
  freeLookMode?: boolean; // Cmd/Ctrl mode - permanent orbit without right-click
}

export const ThirdPersonCamera = ({
  controlsRef,
  enabled,
  orbitEnabled = false,
  playerPositionRef,
  playerRotationRef,
  freeLookMode = false,
}: ThirdPersonCameraProps) => {
  const { gl } = useThree();
  const smoothedCameraPos = useRef(new THREE.Vector3(0, 3, 6));
  const smoothedLookTarget = useRef(new THREE.Vector3(0, 1, 0));
  const initializedRef = useRef(false);

  // Orbit state (right click drag or free look mode)
  const orbitingRef = useRef(false);
  const lastMouseRef = useRef<{ x: number; y: number } | null>(null);
  const yawOffsetRef = useRef(0); // radians - allow full 360 rotation
  const pitchOffsetRef = useRef(0); // radians

  // Camera configuration
  const distance = 5;
  const height = 2.5;
  const lookHeight = 1.0;
  const smoothing = 10;

  // Reset camera when enabled changes
  useEffect(() => {
    if (enabled) {
      initializedRef.current = false;
      yawOffsetRef.current = 0;
      pitchOffsetRef.current = 0;
    }
  }, [enabled]);

  // Orbit handlers - work with right-click OR free look mode
  useEffect(() => {
    if (!enabled) return;
    
    // Only set up right-click handlers if not in free look mode
    const canOrbit = orbitEnabled || freeLookMode;
    if (!canOrbit) return;

    const onMouseDown = (e: MouseEvent) => {
      // In free look mode, no need to hold right-click
      if (freeLookMode) return;
      
      if (e.button !== 2) return;
      orbitingRef.current = true;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = (e: MouseEvent) => {
      if (freeLookMode) return;
      
      if (e.button !== 2) return;
      orbitingRef.current = false;
      lastMouseRef.current = null;
    };

    const onMouseMove = (e: MouseEvent) => {
      // Allow orbit when right-clicking OR in free look mode
      const shouldOrbit = orbitingRef.current || freeLookMode;
      if (!shouldOrbit) return;

      // Use movement delta for smooth control
      const dx = e.movementX || 0;
      const dy = e.movementY || 0;

      // Full 360 degree yaw rotation - no clamping on yaw
      yawOffsetRef.current -= dx * 0.005;
      pitchOffsetRef.current -= dy * 0.005;

      // Clamp pitch so you can't flip over (but allow looking up/down more)
      pitchOffsetRef.current = Math.max(-0.8, Math.min(0.6, pitchOffsetRef.current));
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("contextmenu", onContextMenu);

    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("contextmenu", onContextMenu);
    };
  }, [enabled, orbitEnabled, freeLookMode]);

  // Handle pointer lock for free look mode in third person
  useEffect(() => {
    if (!enabled) return;
    
    if (freeLookMode) {
      gl.domElement.requestPointerLock();
    }
  }, [freeLookMode, enabled, gl]);

  useFrame((state, delta) => {
    if (!enabled) return;

    const camera = state.camera;
    const playerPos = playerPositionRef.current;
    const playerRotY = playerRotationRef.current;

    // Allow orbiting when orbitEnabled OR in freeLookMode
    const canOrbit = orbitEnabled || freeLookMode;
    const yaw = playerRotY + (canOrbit ? yawOffsetRef.current : 0);
    const pitch = canOrbit ? pitchOffsetRef.current : 0;

    // Orbit around the player
    const horizontalDistance = Math.cos(pitch) * distance;
    const verticalOffset = height + Math.sin(pitch) * 2;

    const targetCameraPos = new THREE.Vector3(
      playerPos.x - Math.sin(yaw) * horizontalDistance,
      playerPos.y + verticalOffset,
      playerPos.z - Math.cos(yaw) * horizontalDistance,
    );

    // On first frame, snap to position
    if (!initializedRef.current) {
      smoothedCameraPos.current.copy(targetCameraPos);
      smoothedLookTarget.current.set(playerPos.x, playerPos.y + lookHeight, playerPos.z);
      initializedRef.current = true;
    }

    // Smoothly interpolate camera position
    const lerpFactor = Math.min(1, delta * smoothing);
    smoothedCameraPos.current.lerp(targetCameraPos, lerpFactor);
    camera.position.copy(smoothedCameraPos.current);

    // Smoothly interpolate look target
    const lookTarget = new THREE.Vector3(playerPos.x, playerPos.y + lookHeight, playerPos.z);
    smoothedLookTarget.current.lerp(lookTarget, lerpFactor);

    camera.lookAt(smoothedLookTarget.current);
  });

  return null;
};
