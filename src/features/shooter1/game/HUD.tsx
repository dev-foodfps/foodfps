import { Home, ShoppingBag, MousePointer, Zap, Settings, Crosshair, Lock, RotateCcw } from "lucide-react";
import { GunDefinition } from "./GunPickups";

interface HUDProps {
  ammo: number;
  score: number;
  dashCooldown: number;
  playerHealth: number;
  shooting: boolean;
  perspective: 1 | 2 | 3;
  currentWeapon: 'rifle' | 'pistol' | 'ak47';
  weaponCollected: boolean;
  coins: number;
  onOpenShop: () => void;
  hasAK47: boolean;
  maxAmmo: number;
  onBackToMenu?: (() => void) | undefined;
  cursorMode?: boolean | undefined;
  shadowStepCooldown?: number | undefined;
  isShadowStepping?: boolean | undefined;
  loadoutWeapons?: {
    rifle: GunDefinition | null;
    pistol: GunDefinition | null;
    ak47: GunDefinition | null;
  } | undefined;
  onOpenControls?: (() => void) | undefined;
  shootingCooldown?: number | undefined;
  isZoomed?: boolean | undefined;
  freeLookMode?: boolean | undefined;
  isReloading?: boolean | undefined;
  reloadProgress?: number | undefined;
}

export const HUD = ({ 
  ammo, 
  score, 
  dashCooldown, 
  playerHealth, 
  shooting, 
  perspective, 
  currentWeapon, 
  weaponCollected, 
  coins, 
  onOpenShop, 
  hasAK47, 
  maxAmmo, 
  onBackToMenu, 
  cursorMode = false,
  shadowStepCooldown = 0,
  isShadowStepping = false,
  loadoutWeapons,
  onOpenControls,
  shootingCooldown = 0,
  isZoomed = false,
  freeLookMode = false,
  isReloading = false,
  reloadProgress = 0
}: HUDProps) => {
  const perspectiveNames = {
    1: 'First Person',
    2: 'Third Person',
    3: 'Third Person Side'
  };

  // Get weapon display names
  const getWeaponName = (slot: 'rifle' | 'pistol' | 'ak47') => {
    if (loadoutWeapons?.[slot]) {
      return loadoutWeapons[slot]?.name;
    }
    // Default names
    switch (slot) {
      case 'rifle': return 'Rifle';
      case 'pistol': return 'Pistol';
      case 'ak47': return 'AK-47';
    }
  };

  // Get rarity color for custom weapons
  const getRarityColor = (slot: 'rifle' | 'pistol' | 'ak47') => {
    const gun = loadoutWeapons?.[slot];
    if (!gun) return '';
    switch (gun.rarity) {
      case 'legendary': return 'border-orange-500 shadow-orange-500/30 shadow-lg';
      case 'epic': return 'border-purple-500 shadow-purple-500/30 shadow-lg';
      case 'rare': return 'border-blue-500 shadow-blue-500/30 shadow-lg';
      case 'uncommon': return 'border-green-500 shadow-green-500/30 shadow-lg';
      default: return '';
    }
  };

  return (
    <>
      {/* Top Bar with Home, Shop, Controls, and Cursor Mode Indicator */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 flex gap-4">
        {onBackToMenu && (
          <button
            data-shop-button
            onClick={onBackToMenu}
            className="px-5 py-3 bg-primary text-primary-foreground rounded-lg border-2 border-primary-foreground/20 hover:bg-primary/90 transition-all shadow-lg shadow-primary/30 flex items-center gap-2 font-bold"
          >
            <Home className="w-5 h-5" />
            <span className="text-base">Home (H)</span>
          </button>
        )}
        <button
          data-shop-button
          onClick={onOpenShop}
          className="px-4 py-2 bg-background/80 backdrop-blur-sm rounded-lg border border-border hover:bg-background/90 transition-colors flex items-center gap-2"
        >
          <ShoppingBag className="w-4 h-4" />
          <span className="text-sm font-medium">Shop (V)</span>
        </button>
        {onOpenControls && (
          <button
            data-shop-button
            onClick={onOpenControls}
            className="px-4 py-2 bg-background/80 backdrop-blur-sm rounded-lg border border-border hover:bg-background/90 transition-colors flex items-center gap-2"
          >
            <Settings className="w-4 h-4" />
            <span className="text-sm font-medium">Controls (Tab)</span>
          </button>
        )}
      </div>

      {/* Cursor Mode Indicator */}
      {cursorMode && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 px-4 py-2 bg-primary/90 text-primary-foreground rounded-lg flex items-center gap-2 animate-pulse">
          <MousePointer className="w-4 h-4" />
          <span className="text-sm font-bold">CURSOR MODE (Press Q to exit)</span>
        </div>
      )}

      {/* Free Look Mode Indicator (Cursor locked at center) */}
      {freeLookMode && (
        <div className="absolute top-32 left-1/2 -translate-x-1/2 px-4 py-2 bg-orange-600/90 text-white rounded-lg flex items-center gap-2 animate-pulse">
          <Crosshair className="w-4 h-4" />
          <span className="text-sm font-bold">FREE LOOK (Ctrl/Cmd to exit)</span>
        </div>
      )}

      {/* Shadow Step Active Indicator */}
      {isShadowStepping && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative">
            <div className="absolute inset-0 bg-purple-500/30 blur-3xl animate-pulse rounded-full w-64 h-64 -translate-x-1/2 -translate-y-1/2" />
            <div className="text-purple-400 text-2xl font-bold animate-pulse text-center">
              ⚡ SHADOW STEP ⚡
            </div>
          </div>
        </div>
      )}

      {/* Coins Counter */}
      <div className="absolute top-8 right-8 bg-game-hud backdrop-blur-sm border border-border rounded p-4">
        <div className="game-hud text-right">
          <div className="text-xs text-muted-foreground mb-1">COINS</div>
          <div className="text-2xl font-bold text-game-warning flex items-center justify-end gap-2">
            <span>🪙</span>
            {coins}
          </div>
          <div className="mt-2 border-t border-border pt-2">
            <div className="text-xs text-muted-foreground">SCORE</div>
            <div className="text-xl font-bold tabular-nums text-primary">{score}</div>
          </div>
        </div>
      </div>

      {/* Health Bar */}
      <div className="absolute top-24 right-8 bg-game-hud backdrop-blur-sm border border-border rounded p-4 min-w-[200px]">
        <div className="game-hud">
          <div className="text-xs text-muted-foreground mb-2 text-right">HEALTH</div>
          <div className="relative h-3 w-full bg-secondary rounded-full overflow-hidden">
            <div 
              className={`h-full transition-all duration-300 ${playerHealth <= 20 ? 'bg-game-danger' : playerHealth <= 50 ? 'bg-game-warning' : 'bg-green-500'}`}
              style={{ width: `${playerHealth}%` }}
            />
          </div>
        </div>
      </div>

      {/* Dash Cooldown */}
      <div className="absolute bottom-8 left-8 bg-game-hud backdrop-blur-sm border border-border rounded p-4 min-w-[200px]">
        <div className="game-hud">
          <div className="text-xs text-muted-foreground mb-2">DASH</div>
          <div className="relative h-2 w-full bg-secondary rounded-full overflow-hidden">
            <div 
              className={`h-full transition-all duration-100 ${dashCooldown > 0 ? 'bg-muted-foreground' : 'bg-green-500'}`}
              style={{ width: `${100 - dashCooldown}%` }}
            />
          </div>
          <div className="text-xs text-muted-foreground mt-1">{dashCooldown === 0 ? 'READY' : 'RECHARGING'}</div>
        </div>
      </div>

      {/* Shadow Step Cooldown */}
      <div className="absolute bottom-28 left-8 bg-game-hud backdrop-blur-sm border border-purple-500/50 rounded p-4 min-w-[200px]">
        <div className="game-hud">
          <div className="text-xs text-purple-400 mb-2 flex items-center gap-1">
            <Zap className="w-3 h-3" />
            SHADOW STEP (E)
          </div>
          <div className="relative h-2 w-full bg-secondary rounded-full overflow-hidden">
            <div 
              className={`h-full transition-all duration-100 ${
                isShadowStepping 
                  ? 'bg-purple-400 animate-pulse' 
                  : shadowStepCooldown > 0 
                    ? 'bg-purple-900' 
                    : 'bg-purple-500'
              }`}
              style={{ width: `${isShadowStepping ? 100 : 100 - (shadowStepCooldown / 12 * 100)}%` }}
            />
          </div>
          <div className="text-xs text-purple-400 mt-1">
            {isShadowStepping 
              ? '⚡ ACTIVE' 
              : shadowStepCooldown > 0 
                ? `${Math.ceil(shadowStepCooldown)}s` 
                : 'READY'
            }
          </div>
        </div>
      </div>

      {/* Ammo Counter */}
      <div className="absolute bottom-8 right-8 bg-game-hud backdrop-blur-sm border border-border rounded p-4">
        <div className="game-hud text-right">
          <div className="text-xs text-muted-foreground mb-1">AMMO</div>
          <div className={`text-3xl font-bold ${ammo <= 3 ? 'text-game-danger' : 'text-foreground'}`}>
            {ammo.toString().padStart(2, '0')}
          </div>
          <div className="text-xs text-muted-foreground mt-1">/ {maxAmmo}</div>
        </div>
      </div>

      {/* Perspective Indicator */}
      <div className="absolute top-24 left-8 bg-game-hud backdrop-blur-sm border border-border rounded px-4 py-2">
        <div className="game-hud text-left">
          <div className="text-xs text-muted-foreground mb-1">VIEW</div>
          <div className="text-sm font-bold text-foreground">{perspectiveNames[perspective]}</div>
        </div>
      </div>

      {/* Weapon Indicator - Enhanced with custom gun names */}
      <div className="absolute top-40 left-8 bg-game-hud backdrop-blur-sm border border-border rounded px-4 py-3">
        <div className="game-hud text-left">
          <div className="text-xs text-muted-foreground mb-2">WEAPON</div>
          <div className="flex flex-col gap-2">
            {/* Rifle Slot */}
            <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded border transition-all ${
              currentWeapon === 'rifle' 
                ? `bg-primary text-primary-foreground ${getRarityColor('rifle')}` 
                : 'bg-muted text-muted-foreground border-transparent'
            }`}>
              <span className="font-bold w-4">1:</span>
              <span className="truncate max-w-[120px]">{getWeaponName('rifle')}</span>
              {loadoutWeapons?.rifle && (
                <span className="text-[10px] opacity-70">({loadoutWeapons.rifle.damage} dmg)</span>
              )}
            </div>
            
            {/* Pistol Slot */}
            <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded border transition-all ${
              currentWeapon === 'pistol' 
                ? `bg-primary text-primary-foreground ${getRarityColor('pistol')}` 
                : weaponCollected 
                  ? 'bg-muted text-muted-foreground border-transparent' 
                  : 'bg-muted/50 text-muted-foreground/50 border-transparent'
            }`}>
              <span className="font-bold w-4">2:</span>
              <span className="truncate max-w-[120px]">{getWeaponName('pistol')}</span>
              {!weaponCollected && <span>🔒</span>}
              {loadoutWeapons?.pistol && (
                <span className="text-[10px] opacity-70">({loadoutWeapons.pistol.damage} dmg)</span>
              )}
            </div>
            
            {/* AK-47 Slot */}
            <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded border transition-all ${
              currentWeapon === 'ak47' 
                ? `bg-primary text-primary-foreground ${getRarityColor('ak47')}` 
                : hasAK47 
                  ? 'bg-muted text-muted-foreground border-transparent' 
                  : 'bg-muted/50 text-muted-foreground/50 border-transparent'
            }`}>
              <span className="font-bold w-4">3:</span>
              <span className="truncate max-w-[120px]">{getWeaponName('ak47')}</span>
              {!hasAK47 && <span>🔒</span>}
              {loadoutWeapons?.ak47 && (
                <span className="text-[10px] opacity-70">({loadoutWeapons.ak47.damage} dmg)</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reload Hint / Reload Progress */}
      {isReloading ? (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-game-hud backdrop-blur-sm border border-primary rounded px-6 py-4 min-w-[250px]">
          <div className="game-hud text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <RotateCcw className="w-5 h-5 text-primary animate-spin" />
              <span className="font-bold text-primary">RELOADING...</span>
            </div>
            <div className="relative h-3 w-full bg-secondary rounded-full overflow-hidden">
              <div 
                className="h-full bg-primary transition-all duration-100"
                style={{ width: `${reloadProgress * 100}%` }}
              />
            </div>
            <div className="text-xs text-muted-foreground mt-2">
              {Math.round(reloadProgress * 100)}%
            </div>
          </div>
        </div>
      ) : ammo === 0 ? (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-game-hud backdrop-blur-sm border border-game-danger rounded px-6 py-3 animate-pulse">
          <div className="game-hud text-center text-game-danger font-bold">
            PRESS R TO RELOAD
          </div>
        </div>
      ) : null}

      {/* Shooting Cooldown Indicator */}
      {shootingCooldown > 0 && (
        <div className="absolute bottom-24 right-8 bg-game-hud backdrop-blur-sm border border-border rounded p-3 min-w-[100px]">
          <div className="game-hud text-center">
            <Crosshair className="w-4 h-4 mx-auto mb-1 text-destructive animate-pulse" />
            <div className="text-xs text-muted-foreground">COOLDOWN</div>
            <div className="relative h-2 w-full bg-secondary rounded-full overflow-hidden mt-1">
              <div 
                className="h-full bg-destructive transition-all duration-100"
                style={{ width: `${Math.min(100, shootingCooldown * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Zoom Indicator */}
      {isZoomed && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-game-hud backdrop-blur-sm border border-primary rounded px-4 py-2">
          <div className="game-hud text-center flex items-center gap-2">
            <span className="text-primary">🔍</span>
            <span className="text-sm font-bold text-foreground">ZOOMED (Caps Lock to toggle)</span>
          </div>
        </div>
      )}

      {/* Shooting Flash */}
      {shooting && (
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-game-danger/20 rounded-full blur-3xl animate-pulse" />
        </div>
      )}
    </>
  );
};