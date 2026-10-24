// FoodFPS anniversary event. On/off and start/end times now live in the live_events table
// (row id "anniversary"), controlled from the Owner Panel "Live Events" tab. The server
// function shooter1_can_use_gun reads the same row.
import { isLiveEventActive, LIVE_EVENTS } from "./liveEvents";

export const ANNIVERSARY_BANNER = LIVE_EVENTS.find(e => e.id === "anniversary")!.banner!;
export const isAnniversaryActive = (now: number = Date.now()) => isLiveEventActive("anniversary", now);
