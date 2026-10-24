/** Debug Panel toggles. Kept in memory (and sessionStorage) so game loops can read them every frame. */
export type DebugFlagKey =
  | "enemyHealth" | "enemyPaths" | "gunStats" | "speed" | "fps" | "coords"
  | "hitboxes" | "bulletPaths" | "entityCounts" | "aimLine" | "pickupTimers" | "enemyInfo" | "playerHealth";

export const DEBUG_FLAG_LIST: { key: DebugFlagKey; label: string; description: string }[] = [
  { key: "enemyHealth", label: "Enemy health", description: "Exact HP number above every enemy" },
  { key: "enemyPaths", label: "Enemy paths", description: "Red = heading, blue = predicted chase path" },
  { key: "enemyInfo", label: "Enemy speed & distance", description: "Speed and distance to you under each enemy" },
  { key: "playerHealth", label: "Your health", description: "Exact HP above your player" },
  { key: "gunStats", label: "Gun stats", description: "Damage, fire rate, ammo, spread of your gun" },
  { key: "speed", label: "Your speed", description: "Live movement speed in px/s" },
  { key: "fps", label: "FPS & frame time", description: "Frames per second and ms per frame" },
  { key: "coords", label: "Coordinates", description: "Your exact X/Y position and aim angle" },
  { key: "hitboxes", label: "Hitboxes", description: "Collision circles of players, enemies and bullets" },
  { key: "bulletPaths", label: "Bullet paths", description: "Where every bullet is heading" },
  { key: "aimLine", label: "Aim line", description: "Line from you in the aim direction" },
  { key: "entityCounts", label: "Entity counts", description: "Enemies, bullets, pickups on screen" },
  { key: "pickupTimers", label: "Pickup timers", description: "Seconds left before each pickup disappears" },
];

const STORAGE_KEY = "foodfps_debug_flags";
let flags: Partial<Record<DebugFlagKey, boolean>> = {};
try { flags = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}"); } catch { flags = {}; }
const listeners = new Set<() => void>();

export const getDebugFlags = () => flags;
export const anyDebugFlag = () => Object.values(flags).some(Boolean);
export const setDebugFlag = (key: DebugFlagKey, value: boolean) => {
  flags = { ...flags, [key]: value };
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(flags)); } catch { /* ignore */ }
  listeners.forEach(l => l());
};
export const clearDebugFlags = () => {
  flags = {};
  try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  listeners.forEach(l => l());
};
export const subscribeDebugFlags = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Ranks allowed to open the Debug Panel. Owner opens it directly; the rest need the password. */
export const debugAccess = (role: string): "open" | "password" | "none" =>
  role === "owner" ? "open" : ["beta_tester", "moderator", "teacher", "admin"].includes(role) ? "password" : "none";
