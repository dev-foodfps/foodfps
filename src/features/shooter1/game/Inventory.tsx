import { Package, Zap, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface InventoryItem {
  id: string;
  item_id: string;
  item_name: string;
  item_type: string;
  quantity: number;
  icon?: string;
}

interface InventoryProps {
  items: InventoryItem[];
  selectedSlot: number;
  onUseItem: (item: InventoryItem, slotIndex: number) => void;
}

const ITEM_ICONS: Record<string, string> = {
  // Consumables
  health_pack: '❤️‍🩹',
  speed_boost: '⚡',
  shield: '🛡️',
  double_coins: '💰',
  minion: '🤖',
  ak47: '🔫',
  // Abilities
  power_strike: '🔥',
  thunder_bolt: '⚡',
  berserker_rage: '😡',
  nova_blast: '💥',
  iron_fortress: '🛡️',
  death_wind: '🌪️',
  ice_storm: '❄️',
  meteor_strike: '☄️',
  gravity_well: '🌀',
};

const ABILITY_COLORS: Record<string, string> = {
  power_strike: 'from-orange-500 to-red-600',
  thunder_bolt: 'from-yellow-400 to-amber-500',
  berserker_rage: 'from-red-600 to-rose-700',
  nova_blast: 'from-purple-500 to-fuchsia-600',
  iron_fortress: 'from-slate-400 to-zinc-500',
  death_wind: 'from-gray-500 to-slate-600',
  ice_storm: 'from-cyan-400 to-blue-500',
  meteor_strike: 'from-orange-600 to-red-700',
  gravity_well: 'from-violet-500 to-purple-600',
};

export const Inventory = ({ items, selectedSlot, onUseItem }: InventoryProps) => {
  // Filter items - abilities and consumables
  const inventoryItems = items.filter(item => 
    item.item_type === 'ability' || 
    item.item_type === 'consumable' ||
    item.item_id === 'health_pack' ||
    item.item_id === 'speed_boost' ||
    item.item_id === 'shield' ||
    item.item_id === 'double_coins' ||
    item.item_id === 'minion'
  );

  if (inventoryItems.length === 0) {
    return (
      <div className="p-6 text-center">
        <Package className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
        <p className="text-muted-foreground text-sm">No items in inventory</p>
        <p className="text-xs text-muted-foreground/70 mt-1">
          Buy abilities and items from the shops in the main menu!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Abilities Section */}
      {inventoryItems.filter(i => i.item_type === 'ability').length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-primary mb-2 flex items-center gap-1">
            <Zap className="w-3 h-3" /> ABILITIES
          </h4>
          <div className="grid gap-2">
            {inventoryItems.filter(i => i.item_type === 'ability').map((item, idx) => {
              const gradientClass = ABILITY_COLORS[item.item_id] || 'from-primary to-primary/80';
              return (
                <div
                  key={item.id || `ability-${idx}`}
                  className={`relative p-3 rounded-lg border-2 transition-all bg-gradient-to-r ${gradientClass} border-white/20 hover:border-white/50 hover:scale-[1.02] cursor-pointer group`}
                  onClick={() => onUseItem(item, idx + 1)}
                >
                  <div className="flex items-center gap-3">
                    {/* Icon */}
                    <div className="w-10 h-10 rounded-lg bg-black/30 flex items-center justify-center">
                      <span className="text-2xl">{ITEM_ICONS[item.item_id] || '⚡'}</span>
                    </div>
                    
                    {/* Info */}
                    <div className="flex-1">
                      <p className="font-bold text-white text-sm">{item.item_name}</p>
                      <p className="text-xs text-white/70">x{item.quantity} available</p>
                    </div>
                    
                    {/* Use button */}
                    <Button 
                      size="sm" 
                      variant="secondary"
                      className="bg-white/20 hover:bg-white/40 text-white border-0 text-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUseItem(item, idx + 1);
                      }}
                    >
                      <Sparkles className="w-3 h-3 mr-1" />
                      Use
                    </Button>
                  </div>
                  
                  {/* Glow effect on hover */}
                  <div className="absolute inset-0 rounded-lg bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Consumables Section */}
      {inventoryItems.filter(i => i.item_type === 'consumable' || ['health_pack', 'speed_boost', 'shield', 'double_coins', 'minion'].includes(i.item_id)).length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-accent-foreground mb-2 flex items-center gap-1">
            <Package className="w-3 h-3" /> CONSUMABLES
          </h4>
          <div className="grid gap-2">
            {inventoryItems.filter(i => i.item_type === 'consumable' || ['health_pack', 'speed_boost', 'shield', 'double_coins', 'minion'].includes(i.item_id)).map((item, idx) => (
              <div
                key={item.id || `consumable-${idx}`}
                className="relative p-3 rounded-lg border-2 transition-all bg-accent/20 border-accent/30 hover:border-accent hover:scale-[1.02] cursor-pointer group"
                onClick={() => onUseItem(item, idx + 1)}
              >
                <div className="flex items-center gap-3">
                  {/* Icon */}
                  <div className="w-10 h-10 rounded-lg bg-accent/30 flex items-center justify-center">
                    <span className="text-2xl">{ITEM_ICONS[item.item_id] || '📦'}</span>
                  </div>
                  
                  {/* Info */}
                  <div className="flex-1">
                    <p className="font-bold text-foreground text-sm">{item.item_name}</p>
                    <p className="text-xs text-muted-foreground">x{item.quantity} available</p>
                  </div>
                  
                  {/* Use button */}
                  <Button 
                    size="sm" 
                    variant="outline"
                    className="border-accent/50 text-accent-foreground hover:bg-accent/20 text-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUseItem(item, idx + 1);
                    }}
                  >
                    Use
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      
      {/* Help text */}
      <div className="pt-2 border-t border-border">
        <p className="text-[10px] text-muted-foreground text-center">
          Click on an item or press "Use" to activate it
        </p>
      </div>
    </div>
  );
};
