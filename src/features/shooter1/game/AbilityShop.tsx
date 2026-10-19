import { X, Zap, Flame, Shield, Crosshair, Bomb, Wind } from "lucide-react";

export interface Ability {
  id: string;
  name: string;
  description: string;
  price: number;
  icon: React.ReactNode;
  damage: number;
  cooldown: number;
  duration?: number;
  type: 'instant' | 'buff' | 'aoe';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

const ABILITIES: Ability[] = [
  {
    id: 'power_strike',
    name: 'Power Strike',
    description: 'Your next shot deals 3x damage with a fiery explosion effect',
    price: 100,
    icon: <Flame className="w-6 h-6 text-orange-500" />,
    damage: 30,
    cooldown: 15,
    type: 'instant',
    rarity: 'common',
  },
  {
    id: 'thunder_bolt',
    name: 'Thunder Bolt',
    description: 'Strike nearby enemies with lightning for 50 damage',
    price: 250,
    icon: <Zap className="w-6 h-6 text-yellow-400" />,
    damage: 50,
    cooldown: 20,
    type: 'aoe',
    rarity: 'rare',
  },
  {
    id: 'berserker_rage',
    name: 'Berserker Rage',
    description: 'Double all weapon damage for 10 seconds',
    price: 400,
    icon: <Crosshair className="w-6 h-6 text-red-500" />,
    damage: 0,
    cooldown: 30,
    duration: 10,
    type: 'buff',
    rarity: 'epic',
  },
  {
    id: 'nova_blast',
    name: 'Nova Blast',
    description: 'Explosive shockwave dealing 75 damage to all nearby enemies',
    price: 600,
    icon: <Bomb className="w-6 h-6 text-purple-500" />,
    damage: 75,
    cooldown: 45,
    type: 'aoe',
    rarity: 'epic',
  },
  {
    id: 'iron_fortress',
    name: 'Iron Fortress',
    description: 'Gain 50 shield and 25% damage reduction for 15 seconds',
    price: 350,
    icon: <Shield className="w-6 h-6 text-blue-400" />,
    damage: 0,
    cooldown: 40,
    duration: 15,
    type: 'buff',
    rarity: 'rare',
  },
  {
    id: 'death_wind',
    name: 'Death Wind',
    description: 'Summon a deadly tornado dealing 100 damage over 5 seconds',
    price: 800,
    icon: <Wind className="w-6 h-6 text-emerald-400" />,
    damage: 100,
    cooldown: 60,
    duration: 5,
    type: 'aoe',
    rarity: 'legendary',
  },
];

const RARITY_COLORS: Record<string, string> = {
  common: 'border-gray-400 bg-gray-900/50',
  rare: 'border-blue-400 bg-blue-900/30',
  epic: 'border-purple-400 bg-purple-900/30',
  legendary: 'border-yellow-400 bg-yellow-900/30 animate-pulse',
};

const RARITY_LABELS: Record<string, string> = {
  common: 'text-gray-400',
  rare: 'text-blue-400',
  epic: 'text-purple-400',
  legendary: 'text-yellow-400',
};

interface AbilityShopProps {
  coins: number;
  onClose: () => void;
  onBuyAbility: (ability: Ability) => void;
  ownedAbilities: string[];
}

export const AbilityShop = ({ coins, onClose, onBuyAbility, ownedAbilities }: AbilityShopProps) => {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-lg p-6 min-w-[600px] max-w-[800px] max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-foreground">⚡ ABILITY SHOP</h2>
            <p className="text-sm text-muted-foreground">Purchase powerful combat abilities</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-lg transition-colors">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        <div className="flex items-center justify-center gap-2 mb-6 bg-muted/50 rounded-lg p-3">
          <span className="text-2xl">💰</span>
          <span className="text-xl font-bold text-game-warning">{coins} Coins</span>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {ABILITIES.map((ability) => {
            const isOwned = ownedAbilities.includes(ability.id);
            const canBuy = coins >= ability.price && !isOwned;
            
            return (
              <div
                key={ability.id}
                className={`relative p-4 rounded-lg border-2 ${RARITY_COLORS[ability.rarity]} transition-all hover:scale-[1.02]`}
              >
                {/* Rarity badge */}
                <span className={`absolute top-2 right-2 text-xs font-bold uppercase ${RARITY_LABELS[ability.rarity]}`}>
                  {ability.rarity}
                </span>
                
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-background/50">
                    {ability.icon}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground">{ability.name}</h3>
                    <p className="text-xs text-muted-foreground mb-2">{ability.description}</p>
                    
                    <div className="flex gap-3 text-xs text-muted-foreground mb-3">
                      {ability.damage > 0 && (
                        <span className="text-red-400">⚔️ {ability.damage} DMG</span>
                      )}
                      <span className="text-blue-400">⏱️ {ability.cooldown}s CD</span>
                      {ability.duration && (
                        <span className="text-green-400">⌛ {ability.duration}s</span>
                      )}
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-game-warning font-bold">{ability.price} 🪙</span>
                      <button
                        onClick={() => canBuy && onBuyAbility(ability)}
                        disabled={!canBuy}
                        className={`px-3 py-1.5 rounded-lg font-semibold text-sm transition-colors ${
                          isOwned
                            ? "bg-green-500/20 text-green-400 cursor-default"
                            : canBuy
                            ? "bg-primary text-primary-foreground hover:bg-primary/90"
                            : "bg-muted text-muted-foreground cursor-not-allowed"
                        }`}
                      >
                        {isOwned ? "✓ Owned" : "Buy"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground text-center mt-6">
          Abilities are added to your inventory. Press ` or ~ to use them in-game!
        </p>
      </div>
    </div>
  );
};

export { ABILITIES };
