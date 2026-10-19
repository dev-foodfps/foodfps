// Local persistence for the imported Shooter1 modes.
// Replaces the original site's database-backed wallet/quest/inventory
// services with a localStorage-backed store so the modes run standalone.

import type { CustomSkinColors, InventoryItem, Quest } from "./types";

const WALLET_KEY = "shooter1_wallet_coins";
const QUESTS_KEY = "shooter1_quests";
const INVENTORY_KEY = "shooter1_inventory";
const SKIN_KEY = "shooter1_skin_colors";
const GUNS_KEY = "shooter1_collected_guns";

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full/blocked — ignore, gameplay continues in-memory
  }
};

// ---- Wallet ----
export const getWalletCoins = (): number => read<number>(WALLET_KEY, 0);
export const setWalletCoins = (coins: number) => write(WALLET_KEY, coins);
export const addWalletCoins = (amount: number) => {
  const next = getWalletCoins() + amount;
  setWalletCoins(next);
  return next;
};

// ---- Quests ----
const DEFAULT_QUESTS: Quest[] = [
  {
    id: "q_kills_10",
    title: "Target Practice",
    description: "Eliminate 10 targets",
    objective_type: "kills",
    objective_target: 10,
    objective_current: 0,
    coin_reward: 150,
    status: "active",
  },
  {
    id: "q_survive_120",
    title: "Survivor",
    description: "Survive for 2 minutes",
    objective_type: "survive_time",
    objective_target: 120,
    objective_current: 0,
    coin_reward: 200,
    status: "active",
  },
  {
    id: "q_coins_25",
    title: "Coin Collector",
    description: "Collect 25 coins",
    objective_type: "collect_coins",
    objective_target: 25,
    objective_current: 0,
    coin_reward: 100,
    status: "active",
  },
];

export const getQuests = (): Quest[] => {
  const quests = read<Quest[]>(QUESTS_KEY, []);
  if (quests.length === 0) {
    write(QUESTS_KEY, DEFAULT_QUESTS);
    return [...DEFAULT_QUESTS];
  }
  return quests;
};

export const advanceQuest = (objectiveType: string, amount: number): Quest[] => {
  const quests = getQuests().map((q) => {
    if (q.status !== "active" || q.objective_type !== objectiveType) return q;
    const current = q.objective_current + amount;
    const done = current >= q.objective_target;
    return {
      ...q,
      objective_current: Math.min(current, q.objective_target),
      status: done ? "completed" : "active",
    };
  });
  write(QUESTS_KEY, quests);
  return quests;
};

export const claimQuest = (questId: number | string): { coins: number; quests: Quest[] } => {
  let reward = 0;
  const quests = getQuests().map((q) => {
    if (q.id === questId && q.status === "completed") {
      reward = q.coin_reward;
      return { ...q, status: "claimed" };
    }
    return q;
  });
  write(QUESTS_KEY, quests);
  const coins = reward > 0 ? addWalletCoins(reward) : getWalletCoins();
  return { coins, quests };
};

// ---- Inventory ----
export const getInventory = (): InventoryItem[] => read<InventoryItem[]>(INVENTORY_KEY, []);
export const addInventoryItem = (item: InventoryItem) => {
  const items = getInventory();
  const existing = items.find((i) => i.item_id === item.item_id);
  if (existing) {
    existing.quantity += item.quantity;
  } else {
    items.push(item);
  }
  write(INVENTORY_KEY, items);
  return items;
};

// ---- Collected guns ----
export const getCollectedGuns = (): string[] => read<string[]>(GUNS_KEY, []);
export const addCollectedGun = (gunId: string) => {
  const guns = getCollectedGuns();
  if (!guns.includes(gunId)) {
    guns.push(gunId);
    write(GUNS_KEY, guns);
  }
  return guns;
};

// ---- Custom skin colors ----
export const getSkinColors = (): CustomSkinColors | null => read<CustomSkinColors | null>(SKIN_KEY, null);
export const setSkinColors = (colors: CustomSkinColors) => write(SKIN_KEY, colors);
