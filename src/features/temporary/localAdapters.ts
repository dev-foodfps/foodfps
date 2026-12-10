import { useCallback, useRef, useState } from 'react';
import type { getDebugFlags as flags } from '@/lib/debugFlags';
import type { liveEffects as originalEffects } from '@/lib/liveEvents';
import { MATERIALS, POTIONS, type MaterialId, type PotionId, type PotionStock } from '@/lib/potions';

const noop = (..._args: unknown[]) => undefined;
export const useAdminGunUnlock = noop;
export const emitQuestEvent = noop;
export const anyDebugFlag = () => false;
export const getDebugFlags = (): ReturnType<typeof flags> => ({});
export const subscribeLiveEvents = (..._args: unknown[]) => noop;
export const useMaterialSpotTracker = noop;
export const enemyScale = (..._args: unknown[]) => 1;
export const saveModeScore = async (_userId: string, _points: number) => 0;
export { tickMatchPotions, matchPotionActive, matchPotionDamage, wanderEnemy } from '@/lib/matchPotions';

export function liveEffects(): ReturnType<typeof originalEffects> {
  return { godmode: false, allWeapons: true, confetti: false, sugarRush: false, wackySizes: false,
    giantEnemies: false, tinyEnemies: false, doubleScore: false, tripleScore: false,
    infiniteAmmo: false, healthRegen: false, slowEnemies: false, extraPickups: false,
    thanksgiving: false, shooterCoinMult: 1, banners: [] };
}

export function useMultiplayer(..._args: unknown[]) {
  return { players: [] as any[], updatePlayerPosition: noop, broadcastBullet: noop,
    otherPlayersBullets: new Map<string, any[]>(), isHost: false, sharedEnemies: [] as any[],
    broadcastEnemyUpdate: noop, broadcastEnemyKilled: noop, coopMode: false };
}

export function usePartySync(..._args: unknown[]) {
  return { updateLocalState: noop, broadcastBullets: noop, broadcastMelee: noop,
    drawRemotePlayers: noop, checkRemoteBulletCollisions: () => false, isActive: false };
}

const initialStock = (): PotionStock => ({
  materials: Object.fromEntries(MATERIALS.map(material => [material.id, 0])) as Record<MaterialId, number>,
  potions: Object.fromEntries(POTIONS.map(potion => [potion.id, 3])) as Record<PotionId, number>,
  next_collect_at: new Date().toISOString(),
  next_material: 'herb',
  server_now: new Date().toISOString(),
});

/** Device-local potion belt for outage play; no account stock or currency is read or changed. */
export function usePotions() {
  const [stock, setStock] = useState<PotionStock>(initialStock);
  const [busy, setBusy] = useState(false);
  const stockRef = useRef(stock);
  stockRef.current = stock;
  const run = useCallback(async (kind: string, item?: string, quantity = 1) => {
    setBusy(true);
    try {
      const current = stockRef.current;
      if (kind === 'consume' && POTIONS.some(potion => potion.id === item)) {
        const id = item as PotionId;
        if (current.potions[id] < 1) return null;
        const next = { ...current, potions: { ...current.potions, [id]: current.potions[id] - 1 } };
        stockRef.current = next;
        setStock(next);
        return next;
      }
      if (kind === 'collect') {
        const id = current.next_material;
        const next = { ...current, materials: { ...current.materials, [id]: current.materials[id] + Math.max(1, quantity) } };
        stockRef.current = next;
        setStock(next);
        return next;
      }
      return current;
    } finally {
      setBusy(false);
    }
  }, []);
  return { stock, busy, error: '', run, refresh: async () => undefined };
}
