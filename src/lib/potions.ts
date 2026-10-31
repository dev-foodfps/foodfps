export const MATERIALS = [
  { id: "herb", name: "Moonleaf", icon: "🌿", coins: 40 },
  { id: "crystal", name: "Prism Crystal", icon: "💎", coins: 60 },
  { id: "ember", name: "Ember Dust", icon: "🔥", coins: 80 },
] as const;
export const POTIONS = [
  { id: "invisibility", name: "Invisibility", duration: 12, effect: "Untargetable · 12s", recipe: { herb: 2, crystal: 1, ember: 0 }, className: "text-primary" },
  { id: "strength", name: "Strength", duration: 15, effect: "3× damage · 15s", recipe: { herb: 0, crystal: 1, ember: 2 }, className: "text-destructive" },
  { id: "regeneration", name: "Regeneration", duration: 20, effect: "+5 HP/s · 20s", recipe: { herb: 3, crystal: 0, ember: 1 }, className: "text-accent-foreground" },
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