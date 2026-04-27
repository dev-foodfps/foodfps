// Centralized quest event dispatcher.
// Game modes call these to report progress; QuestRuntime listens
// and batches them up to the server.

export type QuestEventType =
  | "bots_killed"
  | "damage_to_bots"
  | "headshots_on_bots"
  | "waves_survived"
  | "time_survived"
  | "no_damage_time"
  | "accuracy_percentage"
  | "kills_without_miss"
  | "speed_run_time"
  | "locations_visited"
  | "items_collected"
  | "secrets_found";

interface QuestEventDetail {
  type: QuestEventType;
  amount: number;
  /** If true, treat as "max value seen this session" instead of additive. */
  isMax?: boolean;
}

const EVENT_NAME = "foodfps-quest";

export function emitQuestEvent(type: QuestEventType, amount = 1, isMax = false) {
  if (typeof window === "undefined") return;
  if (!Number.isFinite(amount) || amount <= 0) return;
  const detail: QuestEventDetail = { type, amount, isMax };
  window.dispatchEvent(new CustomEvent<QuestEventDetail>(EVENT_NAME, { detail }));
}

export function onQuestEvent(handler: (detail: QuestEventDetail) => void) {
  if (typeof window === "undefined") return () => {};
  const wrapped = (e: Event) => {
    const ce = e as CustomEvent<QuestEventDetail>;
    if (ce.detail) handler(ce.detail);
  };
  window.addEventListener(EVENT_NAME, wrapped);
  return () => window.removeEventListener(EVENT_NAME, wrapped);
}
