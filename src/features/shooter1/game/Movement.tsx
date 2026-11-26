import { useFrame } from "@react-three/fiber";
import { MutableRefObject, useRef, useMemo } from "react";
import * as THREE from "three";
import { getEnvironmentColliders, checkEnvironmentCollision } from "./EnvironmentColliders";
import { pushOutOfWalls3D } from "@/lib/wallRegistry3d";

const SHADOW_STEP_DISTANCE = 7;
const SHADOW_STEP_DURATION = 750; // 0.75 seconds in milliseconds
const SHADOW_STEP_COOLDOWN = 12; // 12 seconds

interface MovementProps {
  controlsRef: MutableRefObject<any>;
  moveForward: MutableRefObject<boolean>;
  moveBackward: MutableRefObject<boolean>;
  moveLeft: MutableRefObject<boolean>;
  moveRight: MutableRefObject<boolean>;
  jump: MutableRefObject<boolean>;
  dash: MutableRefObject<boolean>;
  shadowStep?: MutableRefObject<boolean>;
  onDashUsed: () => void;
  onShadowStep?: (cooldown: number, stepping: boolean, invisible: boolean) => void;
  velocity: MutableRefObject<THREE.Vector3>;
  direction: MutableRefObject<THREE.Vector3>;
  perspective: 1 | 2 | 3;
  spectatorMode: boolean;
  flyMode?: boolean;
  speedBoostActive?: boolean;
  playerPositionRef?: MutableRefObject<THREE.Vector3>;
  playerRotationRef?: MutableRefObject<number>;
  movementLocked?: boolean; // Ctrl/Cmd toggle to freeze movement
}

export const Movement = ({
  controlsRef,
  moveForward,
  moveBackward,
  moveLeft,
  moveRight,
  jump,
  dash,
  shadowStep,
  onDashUsed,
  onShadowStep,
  velocity,
  direction,
  perspective,
  spectatorMode,
  flyMode = false,
  speedBoostActive = false,
  playerPositionRef,
  playerRotationRef,
  movementLocked = false,
}: MovementProps) => {
  const verticalVelocity = useRef(0);
  const isGrounded = useRef(true);
  const dashActive = useRef(false);
  const dashTimer = useRef(0);
  const groundLevel = 1.6; // Eye level when on ground
  const thirdPersonOffset = useRef(new THREE.Vector3());
  const playerPosition = useRef(new THREE.Vector3(0, 1.6, 0)); // Track actual player position
  const prevPerspectiveRef = useRef<1 | 2 | 3>(perspective);
  const thirdPersonInitializedRef = useRef(false);
  
  // Shadow Step state
  const shadowStepActive = useRef(false);
  const shadowStepTimer = useRef(0);
  const shadowStepCooldownTimer = useRef(0);
  const shadowStepStartPos = useRef<THREE.Vector3 | null>(null);
  
  // Environment collision
  const colliders = useMemo(() => getEnvironmentColliders(), []);
  
  useFrame((state, delta) => {
    if (!controlsRef.current || movementLocked) return;
    
    // NOTE: movementLocked is no longer used to freeze movement
    // Free look mode only locks cursor, not movement

    const camera = state.camera;
    const baseSpeed = speedBoostActive ? 6.0 : 5.0;
    const moveSpeed = baseSpeed;

    const isThirdPerson = perspective === 3 && !spectatorMode;

    // Detect perspective changes (to initialize third-person without jumps)
    if (prevPerspectiveRef.current !== perspective) {
      if (perspective === 3) {
        thirdPersonInitializedRef.current = false;
      }
      prevPerspectiveRef.current = perspective;
    }

    // Establish the "player" position source.
    // In 3rd person, we move playerPosition.current (not the camera), and the camera follows via ThirdPersonCamera.
    const pos = isThirdPerson ? playerPosition.current : camera.position;

    if (isThirdPerson && !thirdPersonInitializedRef.current) {
      if (playerPositionRef) {
        playerPosition.current.set(playerPositionRef.current.x, groundLevel, playerPositionRef.current.z);
      } else {
        playerPosition.current.copy(camera.position);
        playerPosition.current.y = groundLevel;
      }
      verticalVelocity.current = 0;
      isGrounded.current = true;
      dashActive.current = false;
      thirdPersonInitializedRef.current = true;
    }

    // Update player rotation (based on camera look direction) and expose position/rotation via refs
    if (playerRotationRef || playerPositionRef) {
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      const rotY = Math.atan2(dir.x, dir.z);

      if (playerRotationRef) playerRotationRef.current = rotY;
      if (playerPositionRef) playerPositionRef.current.set(pos.x, 0, pos.z);
    }

    // Shadow Step cooldown management
    if (shadowStepCooldownTimer.current > 0) {
      shadowStepCooldownTimer.current = Math.max(0, shadowStepCooldownTimer.current - delta);
    }

    // Handle Shadow Step activation
    if (shadowStep?.current && !shadowStepActive.current && shadowStepCooldownTimer.current === 0) {
      shadowStep.current = false;
      shadowStepActive.current = true;
      shadowStepTimer.current = SHADOW_STEP_DURATION / 1000; // Convert to seconds
      shadowStepStartPos.current = pos.clone();

      // Calculate teleport direction (forward based on camera)
      const teleportDir = new THREE.Vector3();
      camera.getWorldDirection(teleportDir);
      teleportDir.y = 0; // Keep movement horizontal
      teleportDir.normalize();

      // Teleport player forward
      pos.add(teleportDir.multiplyScalar(SHADOW_STEP_DISTANCE));

      // Notify parent about shadow step state
      onShadowStep?.(SHADOW_STEP_COOLDOWN, true, true);
    }

    // Reset shadow step trigger if cooldown is active
    if (shadowStep?.current && shadowStepCooldownTimer.current > 0) {
      shadowStep.current = false;
    }

    // Manage Shadow Step duration
    if (shadowStepActive.current) {
      shadowStepTimer.current -= delta;

      if (shadowStepTimer.current <= 0) {
        // End shadow step
        shadowStepActive.current = false;
        shadowStepCooldownTimer.current = SHADOW_STEP_COOLDOWN;
        shadowStepStartPos.current = null;
        onShadowStep?.(SHADOW_STEP_COOLDOWN, false, false);
      }
    }

    // Reset horizontal velocity
    velocity.current.x = 0;
    velocity.current.z = 0;

    // Get camera direction (rotation source)
    camera.getWorldDirection(direction.current);

    // Use fly mode for spectators OR when admin fly mode is enabled
    const canFly = spectatorMode || flyMode;

    if (canFly) {
      // Don't zero out Y direction for flying
      direction.current.normalize();

      // Calculate right direction
      const right = new THREE.Vector3();
      right.crossVectors(camera.up, direction.current).normalize();

      // Apply movement in all directions
      if (moveForward.current) {
        pos.add(direction.current.clone().multiplyScalar(moveSpeed * delta));
      }
      if (moveBackward.current) {
        pos.add(direction.current.clone().multiplyScalar(-moveSpeed * delta));
      }
      if (moveLeft.current) {
        pos.add(right.clone().multiplyScalar(moveSpeed * delta));
      }
      if (moveRight.current) {
        pos.add(right.clone().multiplyScalar(-moveSpeed * delta));
      }

      // Flying up/down (space = up, shift = down)
      if (jump.current && !dash.current) {
        pos.y += moveSpeed * delta; // Fly up
      }
      if (dash.current && !jump.current) {
        pos.y -= moveSpeed * delta; // Fly down
      }
    } else {
      // Normal mode: Ground-based movement with gravity
      direction.current.y = 0;
      direction.current.normalize();

      // Calculate right direction
      const right = new THREE.Vector3();
      right.crossVectors(camera.up, direction.current).normalize();

      // Apply horizontal movement
      if (moveForward.current) {
        velocity.current.add(direction.current.clone().multiplyScalar(moveSpeed * delta));
      }
      if (moveBackward.current) {
        velocity.current.add(direction.current.clone().multiplyScalar(-moveSpeed * delta));
      }
      if (moveLeft.current) {
        velocity.current.add(right.clone().multiplyScalar(moveSpeed * delta));
      }
      if (moveRight.current) {
        velocity.current.add(right.clone().multiplyScalar(-moveSpeed * delta));
      }

      // Jump mechanics
      if (jump.current && isGrounded.current && !dashActive.current) {
        verticalVelocity.current = 4.9; // Initial jump velocity for ~0.5s fall
        isGrounded.current = false;
      }

      // Dash mechanics - launches player into air for 1 second
      if (dash.current && !dashActive.current && isGrounded.current) {
        dashActive.current = true;
        dashTimer.current = 1.0; // 1 second of air time
        verticalVelocity.current = 5.0; // Launch upward
        isGrounded.current = false;
        onDashUsed();
        dash.current = false;
      }

      // Update dash timer
      if (dashActive.current) {
        dashTimer.current -= delta;
        // During dash, hover in air (reduced gravity)
        if (dashTimer.current > 0) {
          verticalVelocity.current = Math.max(verticalVelocity.current - 2.0 * delta, 0);
        } else {
          dashActive.current = false;
        }
      }

      // Apply gravity
      if (!isGrounded.current || pos.y > groundLevel) {
        if (!dashActive.current || dashTimer.current <= 0) {
          verticalVelocity.current -= 9.8 * delta; // Normal gravity when not dashing
        }
        pos.y += verticalVelocity.current * delta;

        // Check if landed
        if (pos.y <= groundLevel) {
          pos.y = groundLevel;
          verticalVelocity.current = 0;
          isGrounded.current = true;
          dashActive.current = false;
        }
      }

      // Apply horizontal velocity
      pos.add(velocity.current);

      // Check collision with environment and push player out if needed
      const { collides, pushVector } = checkEnvironmentCollision(pos, colliders);
      if (collides) {
        pos.add(pushVector);
      }
      // Built walls block the player too.
      pushOutOfWalls3D(pos);

      // Store player position for 3rd person mode
      playerPosition.current.copy(pos);
    }

    // If we're in first-person, the camera IS the player, so keep it synced.
    if (!isThirdPerson) {
      camera.position.copy(pos);
    }

    // Keep exported refs updated after movement
    if (playerPositionRef) {
      playerPositionRef.current.set(pos.x, 0, pos.z);
    }

    if (isThirdPerson) {
      playerPosition.current.copy(pos);
    }
  });

  return null;
};
