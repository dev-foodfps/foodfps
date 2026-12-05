import type { getDebugFlags as flags } from '@/lib/debugFlags';
import type { liveEffects as originalEffects } from '@/lib/liveEvents';
const noop = (..._args: unknown[]) => undefined;
export const useAdminGunUnlock = noop;
export const emitQuestEvent = noop;
export const tickMatchPotions = noop;
export const matchPotionActive = (..._args: unknown[]) => false;
export const matchPotionDamage = (damage: number) => damage;
export const wanderEnemy = noop;
export const anyDebugFlag = () => false;
export const getDebugFlags = (): ReturnType<typeof flags> => ({});
export const subscribeLiveEvents = (..._args: unknown[]) => noop;
export function liveEffects(): ReturnType<typeof originalEffects> {
  return { godmode: false, allWeapons: false, confetti: false, sugarRush: false, wackySizes: false,
    giantEnemies: false, tinyEnemies: false, doubleScore: false, tripleScore: false,
    infiniteAmmo: false, healthRegen: false, slowEnemies: false, extraPickups: false,
    thanksgiving: false, shooterCoinMult: 1, banners: [] };
}
export function useMultiplayer(..._args: unknown[]) {
  return { players: [] as any[], updatePlayerPosition: noop, broadcastBullet: noop,
    otherPlayersBullets: new Map<string, any[]>(), isHost: false, sharedEnemies: [] as any[],
    broadcastEnemyUpdate: noop, broadcastEnemyKilled: noop, coopMode: false };
}