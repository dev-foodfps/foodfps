export const MATERIALS = [
  { id: "herb", name: "Moonleaf", icon: "🌿", coins: 40 },
  { id: "crystal", name: "Prism Crystal", icon: "💎", coins: 60 },
  { id: "ember", name: "Ember Dust", icon: "🔥", coins: 80 },
] as const;
export const POTIONS = [
  { id: "invisibility", name: "Invisibility", duration: 12, hotkey: "6", effect: "Untargetable · 12s", description: "Enemies stop tracking, shooting, and colliding with you.", recipe: { herb: 2, crystal: 1, ember: 0 }, className: "potions-invisibility", fillClassName: "potions-fill-invisibility" },
  { id: "strength", name: "Strength", duration: 15, hotkey: "7", effect: "3× damage · 15s", description: "Every newly fired shot deals triple damage.", recipe: { herb: 0, crystal: 1, ember: 2 }, className: "potions-strength", fillClassName: "potions-fill-strength" },
  { id: "regeneration", name: "Regeneration", duration: 20, hotkey: "8", effect: "+5 HP/s · 20s", description: "Restore health over time, up to your maximum health.", recipe: { herb: 3, crystal: 0, ember: 1 }, className: "potions-regeneration", fillClassName: "potions-fill-regeneration" },
] as const;
export type PotionId = typeof POTIONS[number]["id"];
export type MaterialId = typeof MATERIALS[number]["id"];
export type PotionStock = {
  materials: Record<MaterialId, number>;
  potions: Record<PotionId, number>;
  next_collect_at: string;
  next_material: MaterialId;
  server_now: string;
};
export type PotionTimers = Record<PotionId, number>;
export const emptyPotionTimers = (): PotionTimers => ({ invisibility: 0, strength: 0, regeneration: 0 });
export const potionActive = (timers: PotionTimers, id: PotionId, time: number) => timers[id] > time;
export const potionDamage = (damage: number, timers: PotionTimers, time: number) => damage * (potionActive(timers, "strength", time) ? 3 : 1);
export const potionHeal = (hp: number, maxHp: number, dt: number, timers: PotionTimers, time: number) =>
  hp > 0 && potionActive(timers, "regeneration", time) ? Math.min(maxHp, hp + 5 * Math.max(0, dt)) : hp;
export const canTryPotions = (roles: string[], beta: boolean) => beta || roles.some(role => ["moderator", "teacher", "admin", "owner"].includes(role));
export const canCraftPotion = (stock: Record<MaterialId, number>, id: PotionId) => {
  const potion = POTIONS.find(p => p.id === id);
  return !!potion && MATERIALS.every(m => stock[m.id] >= potion.recipe[m.id]);
};
export const potionIngredients = (stock: Record<MaterialId, number>, id: PotionId) => {
  const potion = POTIONS.find(p => p.id === id);
  if (!potion) return [];
  return MATERIALS.filter(m => potion.recipe[m.id] > 0).map(m => ({
    ...m,
    owned: stock[m.id],
    required: potion.recipe[m.id],
    missing: Math.max(0, potion.recipe[m.id] - stock[m.id]),
  }));
};
export const potionForHotkey = (key: string) => POTIONS.find(p => p.hotkey === key)?.id ?? null;