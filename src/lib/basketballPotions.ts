export const basketballThrowSpeed = (strength: boolean) => strength ? 1.5 : 1;
export function basketballStamina(stamina: number, dt: number, sprinting: boolean, regeneration: boolean) {
  const seconds = Math.max(0, Math.min(dt, 0.05));
  return Math.max(0, Math.min(100, stamina + (sprinting ? -25 : 10) * seconds + (regeneration ? 25 * seconds : 0)));
}