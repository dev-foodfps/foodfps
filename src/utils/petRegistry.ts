// Pet Registry — single source of truth for pet stats and ownership.
//
// Loads all pets from the `pets` table once and caches them, then keeps
// the cache in sync via realtime. Game code (PetRuntime overlay) reads
// synchronously from getPet(petKey) / getEquippedPet().

import { supabase } from "@/integrations/supabase/client";

export type PetRarity = "common" | "rare" | "epic" | "legendary" | "dragon";

export interface DragonMove {
  slot: number;
  key: string;
  name: string;
  cooldown: number;
  description: string;
  color: string;
  damage?: number;
  radius?: number;
  knockback?: number;
  stun_seconds?: number;
  heal_to_full?: boolean;
}

export interface PetMoveData {
  // shoot
  projectile?: string;
  color?: string;
  // bleed
  bleed_dps?: number;
  bleed_seconds?: number;
  // pierce
  pierce_count?: number;
  // slow
  slow_factor?: number;
  slow_seconds?: number;
  // multishot
  shots?: number;
  spread?: number;
  // stun
  stun_seconds?: number;
  // explode
  explode_radius?: number;
  explode_damage?: number;
  // lifesteal
  heal_per_hit?: number;
  // chain
  chain_count?: number;
  chain_radius?: number;
  // aoe_stun
  aoe_radius?: number;
  // tri_laser
  beams?: number;
  // dragon
  moves?: DragonMove[];
}

export interface Pet {
  id: string;
  pet_key: string;
  name: string;
  rarity: PetRarity;
  description: string | null;
  color: string;
  emoji: string;
  damage: number;
  fire_rate: number;
  attack_range: number;
  move_speed: number;
  move_type: string;
  move_data: PetMoveData;
}

export const RARITY_COLORS: Record<PetRarity, string> = {
  common: "#9CA3AF",
  rare: "#3B82F6",
  epic: "#A855F7",
  legendary: "#F59E0B",
  dragon: "#DC2626",
};

export const RARITY_LABELS: Record<PetRarity, string> = {
  common: "Common",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
  dragon: "Dragon",
};

export const EGG_TIERS = [
  { name: "Wood", cost: 100, dragonChance: 0.01 },
  { name: "Bronze", cost: 500, dragonChance: 0.02 },
  { name: "Silver", cost: 2500, dragonChance: 0.04 },
  { name: "Gold", cost: 10000, dragonChance: 0.07 },
  { name: "Diamond", cost: 50000, dragonChance: 0.09 },
];

export const MAX_DRAGON_CAP = 5;

const cache = new Map<string, Pet>();
const cacheById = new Map<string, Pet>();
const listeners = new Set<() => void>();
let initPromise: Promise<void> | null = null;

const notify = () => {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch (e) {
      console.error("petRegistry listener error", e);
    }
  });
};

const populate = (rows: any[]) => {
  cache.clear();
  cacheById.clear();
  for (const row of rows) {
    const pet: Pet = {
      id: row.id,
      pet_key: row.pet_key,
      name: row.name,
      rarity: row.rarity,
      description: row.description,
      color: row.color,
      emoji: row.emoji,
      damage: row.damage,
      fire_rate: row.fire_rate,
      attack_range: row.attack_range,
      move_speed: row.move_speed,
      move_type: row.move_type,
      move_data: (row.move_data || {}) as PetMoveData,
    };
    cache.set(pet.pet_key, pet);
    cacheById.set(pet.id, pet);
  }
};

export const initPetRegistry = (): Promise<void> => {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
      const { data, error } = await supabase
        .from("pets" as any)
        .select("*")
        .eq("is_active", true);
      if (error) {
        console.warn("petRegistry load error", error);
        return;
      }
      if (data) {
        populate(data as any[]);
        notify();
      }
      supabase
        .channel("pets_registry")
        .on("postgres_changes", { event: "*", schema: "public", table: "pets" }, async () => {
          const { data: fresh } = await supabase
            .from("pets" as any)
            .select("*")
            .eq("is_active", true);
          if (fresh) {
            populate(fresh as any[]);
            notify();
          }
        })
        .subscribe();
    } catch (e) {
      console.warn("petRegistry init error", e);
    }
  })();
  return initPromise;
};

export const getPetByKey = (key: string): Pet | undefined => cache.get(key);
export const getPetById = (id: string): Pet | undefined => cacheById.get(id);
export const getAllPets = (): Pet[] => Array.from(cache.values());

export const subscribePetRegistry = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
