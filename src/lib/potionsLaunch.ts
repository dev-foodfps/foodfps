export const POTIONS_LAUNCH_ID = "potions-launch-2026-11-26";
export const POTIONS_LAUNCH_KEY = `foodfps_update_${POTIONS_LAUNCH_ID}`;
export const OPEN_POTIONS_EVENT = "foodfps:open-potions";
export const shouldShowPotionsLaunch = (seen: string | null) => seen !== POTIONS_LAUNCH_ID;
