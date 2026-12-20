import { useRef, useEffect, useCallback, useState } from "react";
import { Move, Crosshair, ArrowUp, RotateCcw, ShoppingBag, Home, Zap } from "lucide-react";

interface TouchControlsProps {
  onMoveChange: (forward: boolean, backward: boolean, left: boolean, right: boolean) => void;
  onJump: () => void;
  onDash: () => void;
  onShoot: () => void;
  onReload: () => void;
  onShadowStep: () => void;
  onOpenShop: () => void;
  onBackToMenu?: () => void;
  onWeaponSwitch: (weapon: 'rifle' | 'pistol' | 'ak47') => void;
  onLookChange: (deltaX: number, deltaY: number) => void;
  currentWeapon: 'rifle' | 'pistol' | 'ak47';
  weaponCollected: boolean;
  hasAK47: boolean;
  dashCooldown: number;
  ammo: number;
  isReloading: boolean;
}

export const TouchControls = ({
  onMoveChange,
  onJump,
  onDash,
  onShoot,
  onReload,
  onShadowStep,
  onOpenShop,
  onBackToMenu,
  onWeaponSwitch,
  onLookChange,
  currentWeapon,
  weaponCollected,
  hasAK47,
  dashCooldown,
  ammo,
  isReloading,
}: TouchControlsProps) => {
  // Joystick state
  const joystickRef = useRef<HTMLDivElement>(null);
  const joystickKnobRef = useRef<HTMLDivElement>(null);
  const joystickTouchIdRef = useRef<number | null>(null);
  const joystickCenterRef = useRef({ x: 0, y: 0 });
  const [joystickPos, setJoystickPos] = useState({ x: 0, y: 0 });

  // Look touch state (right side of screen)
  const lookTouchIdRef = useRef<number | null>(null);
  const lastLookPosRef = useRef({ x: 0, y: 0 });

  const JOYSTICK_RADIUS = 50;
  const DEAD_ZONE = 10;

  const handleJoystickStart = useCallback((e: React.TouchEvent) => {
    if (joystickTouchIdRef.current !== null) return;
    const touch = e.changedTouches[0]!;
    joystickTouchIdRef.current = touch.identifier;
    const rect = joystickRef.current?.getBoundingClientRect();
    if (rect) {
      joystickCenterRef.current = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
  }, []);

  const handleJoystickMove = useCallback((e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i]!;
      if (touch.identifier === joystickTouchIdRef.current) {
        const dx = touch.clientX - joystickCenterRef.current.x;
        const dy = touch.clientY - joystickCenterRef.current.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const clampedDist = Math.min(dist, JOYSTICK_RADIUS);
        const angle = Math.atan2(dy, dx);
        const nx = Math.cos(angle) * clampedDist;
        const ny = Math.sin(angle) * clampedDist;

        setJoystickPos({ x: nx, y: ny });

        if (dist > DEAD_ZONE) {
          // Convert joystick direction to WASD
          const normX = nx / JOYSTICK_RADIUS;
          const normY = ny / JOYSTICK_RADIUS;
          onMoveChange(
            normY < -0.3, // forward (up)
            normY > 0.3,  // backward (down)
            normX < -0.3, // left
            normX > 0.3,  // right
          );
        } else {
          onMoveChange(false, false, false, false);
        }
      }
    }
  }, [onMoveChange]);

  const handleJoystickEnd = useCallback((e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i]!.identifier === joystickTouchIdRef.current) {
        joystickTouchIdRef.current = null;
        setJoystickPos({ x: 0, y: 0 });
        onMoveChange(false, false, false, false);
      }
    }
  }, [onMoveChange]);

  // Right side of screen = look around
  useEffect(() => {
    const handleTouchStart = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i]!;
        // Only use touches on the right half for looking
        if (touch.clientX > window.innerWidth / 2 && lookTouchIdRef.current === null) {
          // Check it's not on a button
          const target = touch.target as HTMLElement;
          if (target.closest('[data-touch-button]') || target.closest('[data-touch-joystick]')) continue;
          lookTouchIdRef.current = touch.identifier;
          lastLookPosRef.current = { x: touch.clientX, y: touch.clientY };
        }
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i]!;
        if (touch.identifier === lookTouchIdRef.current) {
          const dx = touch.clientX - lastLookPosRef.current.x;
          const dy = touch.clientY - lastLookPosRef.current.y;
          lastLookPosRef.current = { x: touch.clientX, y: touch.clientY };
          onLookChange(dx * 0.5, dy * 0.5);
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i]!.identifier === lookTouchIdRef.current) {
          lookTouchIdRef.current = null;
        }
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: false });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd);

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [onLookChange]);

  const btnBase = "select-none active:scale-95 transition-transform flex items-center justify-center rounded-full border-2 backdrop-blur-md";

  return (
    <div className="fixed inset-0 z-40 pointer-events-none touch-none" style={{ WebkitUserSelect: 'none', userSelect: 'none' }}>
      {/* Virtual Joystick - Bottom Left */}
      <div
        ref={joystickRef}
        data-touch-joystick
        className="pointer-events-auto absolute bottom-24 left-8 w-36 h-36 rounded-full border-2 border-primary/40 bg-background/20 backdrop-blur-sm"
        onTouchStart={handleJoystickStart}
        onTouchMove={handleJoystickMove}
        onTouchEnd={handleJoystickEnd}
        style={{ touchAction: 'none' }}
      >
        <div
          ref={joystickKnobRef}
          className="absolute w-14 h-14 rounded-full bg-primary/60 border-2 border-primary shadow-lg shadow-primary/30"
          style={{
            left: `calc(50% - 28px + ${joystickPos.x}px)`,
            top: `calc(50% - 28px + ${joystickPos.y}px)`,
            transition: joystickTouchIdRef.current !== null ? 'none' : 'all 0.15s ease-out',
          }}
        >
          <Move className="w-6 h-6 text-primary-foreground absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
        </div>
      </div>

      {/* Shoot Button - Bottom Right (large) */}
      <button
        data-touch-button
        className={`pointer-events-auto absolute bottom-28 right-8 w-20 h-20 ${btnBase} ${
          isReloading 
            ? 'bg-muted/60 border-muted-foreground/40' 
            : ammo <= 0 
              ? 'bg-destructive/40 border-destructive/60' 
              : 'bg-destructive/60 border-destructive active:bg-destructive/80'
        }`}
        onTouchStart={(e) => { e.preventDefault(); if (!isReloading && ammo > 0) onShoot(); }}
        style={{ touchAction: 'none' }}
      >
        <Crosshair className="w-8 h-8 text-white" />
      </button>

      {/* Jump Button */}
      <button
        data-touch-button
        className={`pointer-events-auto absolute bottom-28 right-32 w-14 h-14 ${btnBase} bg-accent/50 border-accent active:bg-accent/70`}
        onTouchStart={(e) => { e.preventDefault(); onJump(); }}
        style={{ touchAction: 'none' }}
      >
        <ArrowUp className="w-6 h-6 text-accent-foreground" />
      </button>

      {/* Dash Button */}
      <button
        data-touch-button
        className={`pointer-events-auto absolute bottom-10 right-32 w-14 h-14 ${btnBase} ${
          dashCooldown > 0 ? 'bg-muted/40 border-muted-foreground/30' : 'bg-primary/50 border-primary active:bg-primary/70'
        }`}
        onTouchStart={(e) => { e.preventDefault(); if (dashCooldown === 0) onDash(); }}
        style={{ touchAction: 'none' }}
      >
        <Zap className="w-5 h-5 text-primary-foreground" />
        <span className="absolute -bottom-4 text-[10px] text-muted-foreground font-bold">DASH</span>
      </button>

      {/* Reload Button */}
      <button
        data-touch-button
        className={`pointer-events-auto absolute bottom-10 right-8 w-14 h-14 ${btnBase} ${
          isReloading ? 'bg-primary/40 border-primary/60 animate-pulse' : 'bg-secondary/50 border-secondary active:bg-secondary/70'
        }`}
        onTouchStart={(e) => { e.preventDefault(); onReload(); }}
        style={{ touchAction: 'none' }}
      >
        <RotateCcw className={`w-5 h-5 text-secondary-foreground ${isReloading ? 'animate-spin' : ''}`} />
        <span className="absolute -bottom-4 text-[10px] text-muted-foreground font-bold">
          {isReloading ? 'LOADING' : 'RELOAD'}
        </span>
      </button>

      {/* Shadow Step */}
      <button
        data-touch-button
        className={`pointer-events-auto absolute bottom-52 right-8 w-12 h-12 ${btnBase} bg-purple-500/50 border-purple-400 active:bg-purple-500/70`}
        onTouchStart={(e) => { e.preventDefault(); onShadowStep(); }}
        style={{ touchAction: 'none' }}
      >
        <span className="text-white text-lg">⚡</span>
      </button>

      {/* Weapon Switch Buttons - Top Right */}
      <div className="pointer-events-auto absolute top-20 right-4 flex flex-col gap-2" data-touch-button>
        <button
          className={`px-3 py-2 rounded-lg text-xs font-bold border ${
            currentWeapon === 'rifle' ? 'bg-primary text-primary-foreground border-primary' : 'bg-background/60 text-foreground border-border'
          }`}
          onTouchStart={(e) => { e.preventDefault(); onWeaponSwitch('rifle'); }}
          style={{ touchAction: 'none' }}
        >
          1: Rifle
        </button>
        {weaponCollected && (
          <button
            className={`px-3 py-2 rounded-lg text-xs font-bold border ${
              currentWeapon === 'pistol' ? 'bg-primary text-primary-foreground border-primary' : 'bg-background/60 text-foreground border-border'
            }`}
            onTouchStart={(e) => { e.preventDefault(); onWeaponSwitch('pistol'); }}
            style={{ touchAction: 'none' }}
          >
            2: Pistol
          </button>
        )}
        {hasAK47 && (
          <button
            className={`px-3 py-2 rounded-lg text-xs font-bold border ${
              currentWeapon === 'ak47' ? 'bg-primary text-primary-foreground border-primary' : 'bg-background/60 text-foreground border-border'
            }`}
            onTouchStart={(e) => { e.preventDefault(); onWeaponSwitch('ak47'); }}
            style={{ touchAction: 'none' }}
          >
            3: AK-47
          </button>
        )}
      </div>

      {/* Top Left - Home & Shop */}
      <div className="pointer-events-auto absolute top-20 left-4 flex gap-2" data-touch-button>
        {onBackToMenu && (
          <button
            className="px-3 py-2 rounded-lg bg-primary/80 text-primary-foreground text-xs font-bold border border-primary-foreground/20 flex items-center gap-1"
            onTouchStart={(e) => { e.preventDefault(); onBackToMenu(); }}
            style={{ touchAction: 'none' }}
          >
            <Home className="w-4 h-4" /> Home
          </button>
        )}
        <button
          className="px-3 py-2 rounded-lg bg-background/80 text-foreground text-xs font-bold border border-border flex items-center gap-1"
          onTouchStart={(e) => { e.preventDefault(); onOpenShop(); }}
          style={{ touchAction: 'none' }}
        >
          <ShoppingBag className="w-4 h-4" /> Shop
        </button>
      </div>
    </div>
  );
};
