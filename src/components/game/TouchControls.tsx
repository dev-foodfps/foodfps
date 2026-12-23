import { useRef, useCallback } from "react";

interface TouchControlsProps {
  onMove: (dx: number, dy: number) => void;
  onAim: (x: number, y: number) => void;
  onShoot: (shooting: boolean) => void;
  onReload: () => void;
  canvasWidth: number;
  canvasHeight: number;
}

export const TouchControls = ({ onMove, onAim, onShoot, onReload, canvasWidth, canvasHeight }: TouchControlsProps) => {
  const joystickTouchIdRef = useRef<number | null>(null);
  const joystickStartRef = useRef({ x: 0, y: 0 });
  const joystickKnobRef = useRef<HTMLDivElement>(null);

  const aimTouchIdRef = useRef<number | null>(null);

  const findTouch = (touches: React.TouchList, id: number): React.Touch | null => {
    for (let i = 0; i < touches.length; i++) {
      if (touches[i]!.identifier === id) return touches[i]!;
    }
    return null;
  };

  // ---- Joystick (movement) ----
  const handleJoystickStart = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    if (joystickTouchIdRef.current !== null) return; // already tracking
    const touch = e.changedTouches[0]!;
    joystickTouchIdRef.current = touch.identifier;
    joystickStartRef.current = { x: touch.clientX, y: touch.clientY };
  }, []);

  const handleJoystickMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    if (joystickTouchIdRef.current === null) return;
    const touch = findTouch(e.touches, joystickTouchIdRef.current);
    if (!touch) return;

    const dx = touch.clientX - joystickStartRef.current.x;
    const dy = touch.clientY - joystickStartRef.current.y;
    const maxDist = 40;
    const dist = Math.min(maxDist, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);
    const clampedX = Math.cos(angle) * dist;
    const clampedY = Math.sin(angle) * dist;

    if (joystickKnobRef.current) {
      joystickKnobRef.current.style.transform = `translate(${clampedX}px, ${clampedY}px)`;
    }

    onMove(clampedX / maxDist, clampedY / maxDist);
  }, [onMove]);

  const handleJoystickEnd = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    if (joystickTouchIdRef.current === null) return;
    // Check if our tracked touch ended
    const touch = findTouch(e.changedTouches, joystickTouchIdRef.current);
    if (!touch) return;

    joystickTouchIdRef.current = null;
    if (joystickKnobRef.current) {
      joystickKnobRef.current.style.transform = "translate(0px, 0px)";
    }
    onMove(0, 0);
  }, [onMove]);

  // ---- Aim / Shoot ----
  const handleAimStart = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    if (aimTouchIdRef.current !== null) return;
    const touch = e.changedTouches[0]!;
    aimTouchIdRef.current = touch.identifier;

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = ((touch.clientX - rect.left) / rect.width) * canvasWidth;
    const y = ((touch.clientY - rect.top) / rect.height) * canvasHeight;
    onAim(x, y);
    onShoot(true);
  }, [canvasWidth, canvasHeight, onAim, onShoot]);

  const handleAimMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    if (aimTouchIdRef.current === null) return;
    const touch = findTouch(e.touches, aimTouchIdRef.current);
    if (!touch) return;

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = ((touch.clientX - rect.left) / rect.width) * canvasWidth;
    const y = ((touch.clientY - rect.top) / rect.height) * canvasHeight;
    onAim(x, y);
  }, [canvasWidth, canvasHeight, onAim]);

  const handleAimEnd = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    if (aimTouchIdRef.current === null) return;
    const touch = findTouch(e.changedTouches, aimTouchIdRef.current);
    if (!touch) return;

    aimTouchIdRef.current = null;
    onShoot(false);
  }, [onShoot]);

  return (
    <>
      {/* Left side - Movement joystick */}
      <div
        className="fixed left-4 bottom-24 w-40 h-40 touch-none"
        onTouchStart={handleJoystickStart}
        onTouchMove={handleJoystickMove}
        onTouchEnd={handleJoystickEnd}
        onTouchCancel={handleJoystickEnd}
      >
        {/* Joystick base */}
        <div className="absolute inset-0 rounded-full bg-secondary/50 border-2 border-border" />

        {/* Joystick knob */}
        <div
          ref={joystickKnobRef}
          className="absolute w-16 h-16 rounded-full bg-primary/80 border-2 border-primary shadow-lg"
          style={{
            left: "calc(50% - 32px)",
            top: "calc(50% - 32px)",
          }}
        />
      </div>

      {/* Right side - Shoot area */}
      <div
        className="fixed right-4 bottom-24 w-32 h-32 rounded-full bg-red-500/30 border-4 border-red-500/50 flex items-center justify-center touch-none"
        onTouchStart={handleAimStart}
        onTouchMove={handleAimMove}
        onTouchEnd={handleAimEnd}
        onTouchCancel={handleAimEnd}
      >
        <span className="text-white font-bold text-lg pointer-events-none">FIRE</span>
      </div>

      {/* Reload button */}
      <button
        className="fixed right-40 bottom-24 w-16 h-16 rounded-full bg-blue-500/50 border-2 border-blue-500 flex items-center justify-center touch-none"
        onTouchStart={(e) => {
          e.preventDefault();
          onReload();
        }}
      >
        <span className="text-white font-bold text-sm">Reload</span>
      </button>
    </>
  );
};
