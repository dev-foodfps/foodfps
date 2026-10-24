import { useRef, useEffect, forwardRef, useImperativeHandle } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

interface RightClickLookControlsProps {
  enabled: boolean;
  onLock: () => void;
  onUnlock: () => void;
  onMousePositionChange?: (x: number, y: number) => void;
  freeLookMode?: boolean; // Cmd/Ctrl held - permanent free look without right-click
}

export interface RightClickLookControlsRef {
  getObject: () => THREE.Camera;
  lock: () => void;
  unlock: () => void;
}

export const RightClickLookControls = forwardRef<RightClickLookControlsRef, RightClickLookControlsProps>(
  ({ enabled, onLock, onUnlock, onMousePositionChange, freeLookMode = false }, ref) => {
    const { camera, gl } = useThree();
    const isRightClickHeld = useRef(false);
    const euler = useRef(new THREE.Euler(0, 0, 0, "YXZ"));
    const hasStarted = useRef(false);
    const isPointerLocked = useRef(false);

    // Expose methods
    useImperativeHandle(
      ref,
      () => ({
        getObject: () => camera,
        lock: () => {
          hasStarted.current = true;
          onLock();
        },
        unlock: () => {
          isRightClickHeld.current = false;
          if (document.pointerLockElement === gl.domElement) document.exitPointerLock();
          onUnlock();
        },
      }),
      [camera, gl, onLock, onUnlock]
    );

    useEffect(() => {
      if (!enabled) return;

      const onMouseDown = (e: MouseEvent) => {
        // Start game on any click
        if (!hasStarted.current) {
          hasStarted.current = true;
          onLock();
        }

        // Right-click - request pointer lock for smooth camera control
        if (e.button === 2) {
          isRightClickHeld.current = true;
          gl.domElement.requestPointerLock();
          e.preventDefault();
        }
      };

      const onMouseUp = (e: MouseEvent) => {
        if (e.button === 2) {
          isRightClickHeld.current = false;
          // Only exit pointer lock if not in free look mode
          if (!freeLookMode && document.pointerLockElement === gl.domElement) {
            document.exitPointerLock();
          }
        }
      };

      const onMouseMove = (e: MouseEvent) => {
        // Report mouse position for cursor-aim mode when not in pointer lock
        if (onMousePositionChange && !isRightClickHeld.current && !freeLookMode) {
          onMousePositionChange(e.clientX, e.clientY);
        }

        // Rotate camera when right-click is held OR when in free look mode (Cmd/Ctrl)
        const shouldRotate = hasStarted.current && (isRightClickHeld.current || freeLookMode);
        if (!shouldRotate) return;

        const movementX = e.movementX || 0;
        const movementY = e.movementY || 0;

        euler.current.setFromQuaternion(camera.quaternion);
        euler.current.y -= movementX * 0.002;
        euler.current.x -= movementY * 0.002;

        // Clamp vertical rotation
        euler.current.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, euler.current.x));

        camera.quaternion.setFromEuler(euler.current);
      };

      const onPointerLockChange = () => {
        isPointerLocked.current = document.pointerLockElement === gl.domElement;
      };

      const onContextMenu = (e: MouseEvent) => {
        e.preventDefault();
      };

      const domElement = gl.domElement;
      domElement.addEventListener("mousedown", onMouseDown);
      window.addEventListener("mouseup", onMouseUp);
      window.addEventListener("mousemove", onMouseMove);
      document.addEventListener("pointerlockchange", onPointerLockChange);
      domElement.addEventListener("contextmenu", onContextMenu);

      return () => {
        domElement.removeEventListener("mousedown", onMouseDown);
        window.removeEventListener("mouseup", onMouseUp);
        window.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("pointerlockchange", onPointerLockChange);
        domElement.removeEventListener("contextmenu", onContextMenu);
      };
    }, [enabled, camera, gl, onLock, onMousePositionChange, freeLookMode]);

    // Handle free look mode changes - lock pointer for precise aiming
    useEffect(() => {
      if (!enabled) return;
      
      if (freeLookMode) {
        // Enter free look mode - lock pointer so cursor disappears and mouse is frozen
        gl.domElement.requestPointerLock();
      } else if (!isRightClickHeld.current) {
        // Exit free look - release pointer lock only if right-click isn't held
        if (document.pointerLockElement === gl.domElement) {
          document.exitPointerLock();
        }
      }
    }, [freeLookMode, enabled, gl]);

    return null;
  }
);
