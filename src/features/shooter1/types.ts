// Local types for the imported Shooter1 gameplay subtree.
// These replace the original website's backend-coupled types so the
// Shooter1 modes run fully standalone inside FoodFPS.

export interface CustomSkinColors {
  head: string;
  body: string;
  vest: string;
  belt: string;
  legs: string;
  boots: string;
}

export interface InventoryItem {
  id: string;
  item_id: string;
  item_name: string;
  item_type: string;
  quantity: number;
  icon?: string;
}

export type QuestObjective =
  | "kills"
  | "collect_coins"
  | "damage"
  | "survive_time";

export interface Quest {
  id: string;
  title: string;
  description: string;
  objective_type: string;
  objective_target: number;
  objective_current: number;
  coin_reward: number;
  status: string; // 'active' | 'completed' | 'claimed'
}
