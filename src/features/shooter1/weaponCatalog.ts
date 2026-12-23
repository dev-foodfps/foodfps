// Gun rarity system with new owner tier
export type GunRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic' | 'exotic' | 'godly' | 'owner';

export interface GunDefinition {
  id: string;
  name: string;
  damage: number;
  fireRate: number; // shots per second
  ammoCapacity: number;
  reloadTime: number; // seconds
  color: string;
  rarity: GunRarity;
  icon: string;
  ownerOnly?: boolean | undefined; // Only owners can equip this
}

// Rarity color config
export const GUN_RARITY_CONFIG: Record<GunRarity, { color: string; glow: number; scale: number }> = {
  common: { color: '#888888', glow: 1, scale: 1.0 },
  uncommon: { color: '#22c55e', glow: 1.5, scale: 1.1 },
  rare: { color: '#3b82f6', glow: 2, scale: 1.2 },
  epic: { color: '#a855f7', glow: 3, scale: 1.4 },
  legendary: { color: '#f97316', glow: 5, scale: 1.6 },
  mythic: { color: '#ec4899', glow: 6, scale: 1.7 },
  exotic: { color: '#14b8a6', glow: 7, scale: 1.8 },
  godly: { color: '#fbbf24', glow: 10, scale: 2.0 },
  owner: { color: '#dc2626', glow: 15, scale: 2.2 },
};

// Rarity spawn weights (higher = more common)
// Common: 40, Uncommon: 25, Rare: 15, Epic: 10, Legendary: 5, Mythic: 3, Exotic: 1.5, Godly: 0.5
const RARITY_WEIGHTS: Record<GunRarity, number> = {
  common: 40,
  uncommon: 25,
  rare: 15,
  epic: 10,
  legendary: 5,
  mythic: 3,
  exotic: 1.5,
  godly: 0.5,
  owner: 0, // Never spawns naturally
};

export const GUNS: GunDefinition[] = [
  // Common - Gray
  { id: 'pistol_basic', name: 'Basic Pistol', damage: 12, fireRate: 2, ammoCapacity: 12, reloadTime: 2, color: '#888888', rarity: 'common', icon: '🔫' },
  { id: 'smg_starter', name: 'Starter SMG', damage: 6, fireRate: 12, ammoCapacity: 25, reloadTime: 2.5, color: '#888888', rarity: 'common', icon: '🔫' },
  { id: 'rifle_basic', name: 'Basic Rifle', damage: 18, fireRate: 1.5, ammoCapacity: 15, reloadTime: 3, color: '#888888', rarity: 'common', icon: '🔫' },
  { id: 'shotgun_basic', name: 'Basic Shotgun', damage: 50, fireRate: 0.8, ammoCapacity: 4, reloadTime: 3.5, color: '#888888', rarity: 'common', icon: '🔫' },
  { id: 'revolver_basic', name: 'Rusty Revolver', damage: 25, fireRate: 1, ammoCapacity: 6, reloadTime: 2.5, color: '#888888', rarity: 'common', icon: '🔫' },
  { id: 'carbine_basic', name: 'Field Carbine', damage: 15, fireRate: 2, ammoCapacity: 20, reloadTime: 2.8, color: '#888888', rarity: 'common', icon: '🔫' },
  { id: 'mp5_basic', name: 'MP5', damage: 10, fireRate: 10, ammoCapacity: 30, reloadTime: 2.2, color: '#888888', rarity: 'common', icon: '🔫' },
  
  // Uncommon - Green
  { id: 'pistol_tactical', name: 'Tactical Pistol', damage: 18, fireRate: 3, ammoCapacity: 16, reloadTime: 1.5, color: '#22c55e', rarity: 'uncommon', icon: '🔫' },
  { id: 'smg_rapid', name: 'Rapid SMG', damage: 8, fireRate: 16, ammoCapacity: 35, reloadTime: 2, color: '#22c55e', rarity: 'uncommon', icon: '🔫' },
  { id: 'rifle_marksman', name: 'Marksman Rifle', damage: 32, fireRate: 1, ammoCapacity: 10, reloadTime: 2.8, color: '#22c55e', rarity: 'uncommon', icon: '🔫' },
  { id: 'lmg_support', name: 'Support LMG', damage: 10, fireRate: 10, ammoCapacity: 80, reloadTime: 4.5, color: '#22c55e', rarity: 'uncommon', icon: '🔫' },
  { id: 'shotgun_pump', name: 'Pump Action', damage: 65, fireRate: 0.6, ammoCapacity: 6, reloadTime: 3, color: '#22c55e', rarity: 'uncommon', icon: '🔫' },
  { id: 'smg_compact', name: 'Compact PDW', damage: 9, fireRate: 14, ammoCapacity: 30, reloadTime: 1.8, color: '#22c55e', rarity: 'uncommon', icon: '🔫' },
  { id: 'uzi', name: 'Micro Uzi', damage: 7, fireRate: 18, ammoCapacity: 32, reloadTime: 1.5, color: '#22c55e', rarity: 'uncommon', icon: '🔫' },
  
  // Rare - Blue
  { id: 'pistol_deagle', name: 'Desert Eagle', damage: 45, fireRate: 1.5, ammoCapacity: 7, reloadTime: 2, color: '#3b82f6', rarity: 'rare', icon: '🔫' },
  { id: 'smg_vector', name: 'Vector SMG', damage: 14, fireRate: 20, ammoCapacity: 30, reloadTime: 1.8, color: '#3b82f6', rarity: 'rare', icon: '🔫' },
  { id: 'rifle_assault', name: 'Assault Rifle', damage: 28, fireRate: 5, ammoCapacity: 25, reloadTime: 2.2, color: '#3b82f6', rarity: 'rare', icon: '🔫' },
  { id: 'shotgun_auto', name: 'Auto Shotgun', damage: 38, fireRate: 2, ammoCapacity: 8, reloadTime: 3, color: '#3b82f6', rarity: 'rare', icon: '🔫' },
  { id: 'sniper_hunting', name: 'Hunting Rifle', damage: 85, fireRate: 0.5, ammoCapacity: 6, reloadTime: 3, color: '#3b82f6', rarity: 'rare', icon: '🎯' },
  { id: 'lmg_heavy', name: 'Heavy MG', damage: 14, fireRate: 12, ammoCapacity: 100, reloadTime: 4, color: '#3b82f6', rarity: 'rare', icon: '🔫' },
  { id: 'aug_tactical', name: 'AUG A3', damage: 26, fireRate: 6, ammoCapacity: 30, reloadTime: 2, color: '#3b82f6', rarity: 'rare', icon: '🎯' },
  { id: 'famas', name: 'FAMAS', damage: 24, fireRate: 7, ammoCapacity: 25, reloadTime: 2.1, color: '#3b82f6', rarity: 'rare', icon: '🎯' },
  
  // Epic - Purple
  { id: 'pistol_revolver', name: 'Golden Revolver', damage: 65, fireRate: 1, ammoCapacity: 6, reloadTime: 2.5, color: '#a855f7', rarity: 'epic', icon: '🔫' },
  { id: 'smg_elite', name: 'Elite SMG', damage: 18, fireRate: 22, ammoCapacity: 45, reloadTime: 1.5, color: '#a855f7', rarity: 'epic', icon: '🔫' },
  { id: 'rifle_scar', name: 'SCAR-H', damage: 38, fireRate: 4, ammoCapacity: 20, reloadTime: 2, color: '#a855f7', rarity: 'epic', icon: '🎯' },
  { id: 'sniper_bolt', name: 'Bolt Sniper', damage: 120, fireRate: 0.4, ammoCapacity: 5, reloadTime: 3.5, color: '#a855f7', rarity: 'epic', icon: '🎯' },
  { id: 'shotgun_double', name: 'Double Barrel', damage: 95, fireRate: 0.7, ammoCapacity: 2, reloadTime: 2, color: '#a855f7', rarity: 'epic', icon: '🔫' },
  { id: 'rifle_burst', name: 'Burst Rifle', damage: 30, fireRate: 3, ammoCapacity: 24, reloadTime: 2.2, color: '#a855f7', rarity: 'epic', icon: '🎯' },
  { id: 'groza', name: 'Groza', damage: 35, fireRate: 5, ammoCapacity: 30, reloadTime: 2.3, color: '#a855f7', rarity: 'epic', icon: '🎯' },
  { id: 'p90', name: 'P90 Viper', damage: 16, fireRate: 18, ammoCapacity: 50, reloadTime: 2, color: '#a855f7', rarity: 'epic', icon: '🔫' },
  
  // Legendary - Orange
  { id: 'pistol_plasma', name: 'Plasma Pistol', damage: 55, fireRate: 4, ammoCapacity: 18, reloadTime: 1.2, color: '#f97316', rarity: 'legendary', icon: '⚡' },
  { id: 'smg_thunder', name: 'Thunder SMG', damage: 22, fireRate: 28, ammoCapacity: 50, reloadTime: 1, color: '#f97316', rarity: 'legendary', icon: '⚡' },
  { id: 'rifle_laser', name: 'Laser Rifle', damage: 45, fireRate: 7, ammoCapacity: 35, reloadTime: 1.5, color: '#f97316', rarity: 'legendary', icon: '⚡' },
  { id: 'minigun', name: 'Minigun', damage: 10, fireRate: 35, ammoCapacity: 150, reloadTime: 5, color: '#f97316', rarity: 'legendary', icon: '💥' },
  { id: 'sniper_antimaterial', name: 'Anti-Material Rifle', damage: 200, fireRate: 0.25, ammoCapacity: 3, reloadTime: 5, color: '#f97316', rarity: 'legendary', icon: '💀' },
  { id: 'shotgun_dragon', name: 'Dragon\'s Breath', damage: 75, fireRate: 1.2, ammoCapacity: 6, reloadTime: 2.5, color: '#f97316', rarity: 'legendary', icon: '🔥' },
  { id: 'lmg_destroyer', name: 'Destroyer LMG', damage: 18, fireRate: 18, ammoCapacity: 200, reloadTime: 6, color: '#f97316', rarity: 'legendary', icon: '💥' },
  { id: 'rifle_rail', name: 'Railgun', damage: 150, fireRate: 0.3, ammoCapacity: 4, reloadTime: 4, color: '#f97316', rarity: 'legendary', icon: '⚡' },
  { id: 'kriss_vector_gold', name: 'Gold Vector', damage: 20, fireRate: 25, ammoCapacity: 40, reloadTime: 1.2, color: '#f97316', rarity: 'legendary', icon: '⚡' },
  
  // Mythic - Pink
  { id: 'smg_phantom', name: 'Phantom SMG', damage: 28, fireRate: 30, ammoCapacity: 60, reloadTime: 0.8, color: '#ec4899', rarity: 'mythic', icon: '👻' },
  { id: 'rifle_void', name: 'Void Rifle', damage: 60, fireRate: 6, ammoCapacity: 40, reloadTime: 1.2, color: '#ec4899', rarity: 'mythic', icon: '🌀' },
  { id: 'shotgun_inferno', name: 'Inferno Blaster', damage: 110, fireRate: 1.5, ammoCapacity: 8, reloadTime: 2, color: '#ec4899', rarity: 'mythic', icon: '🔥' },
  { id: 'cannon_dark', name: 'Dark Matter Cannon', damage: 180, fireRate: 0.5, ammoCapacity: 3, reloadTime: 3.5, color: '#ec4899', rarity: 'mythic', icon: '🌑' },
  
  // Exotic - Teal
  { id: 'sniper_eclipse', name: 'Eclipse Sniper', damage: 300, fireRate: 0.2, ammoCapacity: 5, reloadTime: 4, color: '#14b8a6', rarity: 'exotic', icon: '🌑' },
  { id: 'lmg_tempest', name: 'Tempest LMG', damage: 25, fireRate: 25, ammoCapacity: 300, reloadTime: 5, color: '#14b8a6', rarity: 'exotic', icon: '⛈️' },
  { id: 'blade_energy', name: 'Energy Blade Launcher', damage: 90, fireRate: 3, ammoCapacity: 12, reloadTime: 2, color: '#14b8a6', rarity: 'exotic', icon: '⚔️' },
  
  // Godly - Gold sparkle
  { id: 'rifle_divine', name: 'Divine Arbiter', damage: 100, fireRate: 8, ammoCapacity: 50, reloadTime: 1, color: '#fbbf24', rarity: 'godly', icon: '✨' },
  { id: 'pistol_celestial', name: 'Celestial Hand', damage: 150, fireRate: 5, ammoCapacity: 20, reloadTime: 0.8, color: '#fbbf24', rarity: 'godly', icon: '🌟' },
  { id: 'hammer_zeus', name: 'Zeus Hammer', damage: 250, fireRate: 0.4, ammoCapacity: 6, reloadTime: 3, color: '#fbbf24', rarity: 'godly', icon: '⚡' },
  
  // OWNER EXCLUSIVE
  { 
    id: 'glock_owner', 
    name: 'OWNER\'S Glock', 
    damage: 500, 
    fireRate: 10, 
    ammoCapacity: 100, 
    reloadTime: 0.5, 
    color: '#dc2626', 
    rarity: 'owner', 
    icon: '👑',
    ownerOnly: true
  },
];

