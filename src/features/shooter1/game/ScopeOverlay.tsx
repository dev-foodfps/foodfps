import { GunDefinition } from "./GunPickups";

interface ScopeOverlayProps {
  isZoomed: boolean;
  weaponType: 'sniper' | 'shotgun' | 'smg' | 'rifle' | 'pistol' | 'lmg';
  equippedGun: GunDefinition | null;
  shootingCooldown: number;
  maxCooldown: number;
}

export const ScopeOverlay = ({ 
  isZoomed, 
  weaponType, 
  equippedGun,
  shootingCooldown,
  maxCooldown 
}: ScopeOverlayProps) => {
  if (!isZoomed) return null;

  // Get scope style based on weapon type
  const getScopeStyle = () => {
    switch (weaponType) {
      case 'sniper':
        return {
          name: 'Sniper Scope',
          zoom: '12x',
          color: 'hsl(var(--primary))',
          crosshairType: 'sniper'
        };
      case 'rifle':
        return {
          name: 'ACOG Scope',
          zoom: '4x',
          color: 'hsl(var(--accent))',
          crosshairType: 'acog'
        };
      case 'smg':
        return {
          name: 'Red Dot',
          zoom: '2x',
          color: 'hsl(var(--destructive))',
          crosshairType: 'reddot'
        };
      case 'shotgun':
        return {
          name: 'Iron Sights',
          zoom: '1.5x',
          color: 'hsl(var(--muted-foreground))',
          crosshairType: 'iron'
        };
      case 'lmg':
        return {
          name: 'Holographic',
          zoom: '2x',
          color: 'hsl(var(--chart-4))',
          crosshairType: 'holo'
        };
      case 'pistol':
      default:
        return {
          name: 'Iron Sights',
          zoom: '1.2x',
          color: 'hsl(var(--muted-foreground))',
          crosshairType: 'iron'
        };
    }
  };

  const scope = getScopeStyle();
  const cooldownPercent = maxCooldown > 0 ? (shootingCooldown / maxCooldown) * 100 : 0;

  return (
    <div className="fixed inset-0 z-40 pointer-events-none">
      {/* Scope vignette/tunnel effect */}
      <div 
        className="absolute inset-0"
        style={{
          background: weaponType === 'sniper' 
            ? 'radial-gradient(circle at center, transparent 20%, rgba(0,0,0,0.7) 45%, rgba(0,0,0,0.95) 55%)'
            : 'radial-gradient(circle at center, transparent 40%, rgba(0,0,0,0.5) 70%, rgba(0,0,0,0.8) 100%)'
        }}
      />

      {/* Crosshair based on weapon type */}
      <div className="absolute inset-0 flex items-center justify-center">
        {scope.crosshairType === 'sniper' && (
          <div className="relative w-full h-full">
            {/* Sniper cross lines */}
            <div className="absolute top-0 left-1/2 w-0.5 h-full -translate-x-1/2 bg-primary/80" />
            <div className="absolute top-1/2 left-0 w-full h-0.5 -translate-y-1/2 bg-primary/80" />
            
            {/* Distance markers */}
            {[100, 200, 300, 400].map((_, i) => (
              <div 
                key={i}
                className="absolute left-1/2 -translate-x-1/2 w-8 h-0.5 bg-primary/60"
                style={{ top: `calc(50% + ${(i + 1) * 40}px)` }}
              />
            ))}
            
            {/* Center dot */}
            <div className="absolute top-1/2 left-1/2 w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-destructive" />
          </div>
        )}

        {scope.crosshairType === 'acog' && (
          <div className="relative">
            {/* Chevron reticle */}
            <div className="w-32 h-32 relative">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <line x1="50" y1="0" x2="50" y2="40" stroke="hsl(var(--primary))" strokeWidth="1" />
                <line x1="50" y1="60" x2="50" y2="100" stroke="hsl(var(--primary))" strokeWidth="1" />
                <line x1="0" y1="50" x2="40" y2="50" stroke="hsl(var(--primary))" strokeWidth="1" />
                <line x1="60" y1="50" x2="100" y2="50" stroke="hsl(var(--primary))" strokeWidth="1" />
                {/* Chevron */}
                <polyline 
                  points="40,45 50,50 60,45" 
                  fill="none" 
                  stroke="hsl(var(--destructive))" 
                  strokeWidth="2"
                />
              </svg>
            </div>
          </div>
        )}

        {scope.crosshairType === 'reddot' && (
          <div className="relative">
            <div className="w-3 h-3 rounded-full bg-destructive shadow-lg shadow-destructive/50" />
            <div className="absolute top-1/2 left-1/2 w-8 h-8 -translate-x-1/2 -translate-y-1/2 border border-muted-foreground/30 rounded-full" />
          </div>
        )}

        {scope.crosshairType === 'holo' && (
          <div className="relative">
            <svg viewBox="0 0 100 100" className="w-24 h-24">
              {/* Outer circle */}
              <circle cx="50" cy="50" r="40" fill="none" stroke="hsl(var(--chart-4))" strokeWidth="1" opacity="0.6" />
              {/* Inner circle */}
              <circle cx="50" cy="50" r="15" fill="none" stroke="hsl(var(--chart-4))" strokeWidth="1" />
              {/* Center dot */}
              <circle cx="50" cy="50" r="3" fill="hsl(var(--chart-4))" />
              {/* Cardinal lines */}
              <line x1="50" y1="10" x2="50" y2="35" stroke="hsl(var(--chart-4))" strokeWidth="1" />
              <line x1="50" y1="65" x2="50" y2="90" stroke="hsl(var(--chart-4))" strokeWidth="1" />
              <line x1="10" y1="50" x2="35" y2="50" stroke="hsl(var(--chart-4))" strokeWidth="1" />
              <line x1="65" y1="50" x2="90" y2="50" stroke="hsl(var(--chart-4))" strokeWidth="1" />
            </svg>
          </div>
        )}

        {scope.crosshairType === 'iron' && (
          <div className="relative">
            {/* Simple iron sight posts */}
            <div className="w-0.5 h-8 bg-muted-foreground/80 absolute bottom-full left-1/2 -translate-x-1/2" />
            <div className="w-4 h-0.5 bg-muted-foreground/80" />
            <div className="w-1 h-1 bg-foreground rounded-full absolute -top-1 left-1/2 -translate-x-1/2" />
          </div>
        )}
      </div>

      {/* Scope Info HUD */}
      <div className="absolute bottom-20 left-1/2 -translate-x-1/2 text-center">
        <div className="bg-background/60 backdrop-blur-sm px-4 py-2 rounded-lg border border-border">
          <div className="text-xs text-muted-foreground">{scope.name}</div>
          <div className="text-sm font-bold text-foreground">
            {scope.zoom} ZOOM
            {equippedGun && <span className="ml-2 text-destructive">({equippedGun.damage} DMG)</span>}
          </div>
        </div>
      </div>

      {/* Cooldown indicator when zoomed */}
      {cooldownPercent > 0 && (
        <div className="absolute top-1/2 left-1/2 translate-x-12 -translate-y-1/2">
          <div className="w-2 h-24 bg-muted/50 rounded-full overflow-hidden">
            <div 
              className="w-full bg-destructive transition-all duration-100"
              style={{ height: `${cooldownPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Zoom indicator */}
      <div className="absolute top-4 right-4 bg-background/60 backdrop-blur-sm px-3 py-1 rounded border border-border">
        <span className="text-sm font-mono text-foreground">🔍 ZOOMED (Caps Lock)</span>
      </div>
    </div>
  );
};