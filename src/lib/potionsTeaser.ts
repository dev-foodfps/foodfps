export const POTIONS_UPDATE_ID = "potions-2026-10-27";

// Set to the uploaded video's asset URL only after the generated clip is reviewed.
export const POTIONS_TEASER_URL: string | null = null;

export function potionsSeenKey(videoUrl: string | null) {
  return `foodfps_update_${POTIONS_UPDATE_ID}_${videoUrl ? "ready" : "preview"}`;
}

export function shouldShowPotionsAnnouncement(seen: string | null) {
  return seen !== POTIONS_UPDATE_ID;
}