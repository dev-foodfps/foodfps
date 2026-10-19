import { X } from "lucide-react";
import ak47Icon from "../assets/ak47-icon.png";

interface ShopProps {
  coins: number;
  onClose: () => void;
  onBuyMinion: () => void;
  onBuyAK47: () => void;
  hasAK47: boolean;
  minionCount: number;
}

export const Shop = ({ coins, onClose, onBuyMinion, onBuyAK47, hasAK47, minionCount }: ShopProps) => {
  const items = [
    {
      name: "Minion",
      description: "Spawns a friendly helper that fights alongside you for the session",
      price: 50,
      onBuy: onBuyMinion,
      canBuy: coins >= 50,
      owned: false,
      ownedCount: minionCount,
      icon: "🤖",
      image: null,
    },
    {
      name: "AK-47",
      description: "Unlocks a powerful automatic rifle with 50 ammo capacity and rapid fire",
      price: 500,
      onBuy: onBuyAK47,
      canBuy: coins >= 500 && !hasAK47,
      owned: hasAK47,
      ownedCount: hasAK47 ? 1 : 0,
      icon: null,
      image: ak47Icon,
    },
  ];

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-lg p-6 min-w-[400px] max-w-[500px]">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-foreground">SHOP</h2>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-lg transition-colors">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        <div className="flex items-center justify-center gap-2 mb-6 bg-muted/50 rounded-lg p-3">
          <span className="text-2xl">💰</span>
          <span className="text-xl font-bold text-game-warning">{coins} Coins</span>
        </div>

        <div className="space-y-4">
          {items.map((item) => (
            <div
              key={item.name}
              className="flex items-center justify-between bg-muted/30 border border-border rounded-lg p-4"
            >
              {/* Item Icon/Image */}
              <div className="w-16 h-16 flex items-center justify-center bg-background/50 rounded-lg mr-4 overflow-hidden">
                {item.image ? (
                  <img src={item.image} alt={item.name} className="w-14 h-14 object-contain" />
                ) : (
                  <span className="text-3xl">{item.icon}</span>
                )}
              </div>

              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-foreground">{item.name}</h3>
                  {item.owned && (
                    <span className="text-xs bg-green-500/20 text-green-500 px-2 py-0.5 rounded">OWNED</span>
                  )}
                  {item.ownedCount > 0 && !item.owned && (
                    <span className="text-xs bg-primary/20 text-primary px-2 py-0.5 rounded">x{item.ownedCount}</span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">{item.description}</p>
              </div>
              <div className="flex items-center gap-3 ml-4">
                <span className="text-game-warning font-bold">{item.price} 🪙</span>
                <button
                  onClick={item.onBuy}
                  disabled={!item.canBuy}
                  className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
                    item.canBuy
                      ? "bg-primary text-primary-foreground hover:bg-primary/90"
                      : "bg-muted text-muted-foreground cursor-not-allowed"
                  }`}
                >
                  {item.owned ? "Owned" : "Buy"}
                </button>
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs text-muted-foreground text-center mt-6">Press ESC or click X to close</p>
      </div>
    </div>
  );
};
