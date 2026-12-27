// Runtime checks for the Admin AI tools. The model's arguments are untrusted: every table,
// column, filter operator and database function must be on these lists before the
// service-role client is used.
import {
  ADMIN_ALLOWED_FILTER_OPERATORS,
  ADMIN_ALLOWED_RPC_FUNCTIONS,
  ADMIN_ALLOWED_TABLES,
  isSafeFilterValue,
} from "../../../src/lib/admin-ai-security.ts";

/** Columns of each table the assistant may touch; mirrors the generated database types. */
export const TABLE_COLUMNS: Record<string, readonly string[]> = {
  profiles: ["avatar_url", "bio", "boss_level", "created_at", "forgot_password_disabled", "id", "last_score_update_at", "ranked_rank", "ranked_tier", "status", "terms_accepted", "terms_accepted_at", "total_score", "tutorial_completed", "updated_at", "user_id", "username", "voice_terms_accepted", "voice_terms_accepted_at"],
  bans: ["banned_at", "banned_by", "expires_at", "hours", "id", "reason", "user_id"],
  user_roles: ["id", "role", "user_id"],
  player_currencies: ["coins", "created_at", "gems", "gold", "id", "updated_at", "user_id"],
  player_progress: ["created_at", "id", "unlocked_weapons", "updated_at", "user_id"],
  game_settings: ["beta_preview_url", "boss_disabled", "created_at", "disabled_message", "event_theme", "id", "leaderboard_public", "lobby_background", "multiplayer_disabled", "normal_disabled", "normal_disabled_message", "ranked_disabled", "school_disabled", "school_disabled_message", "solo_disabled", "updated_at", "website_enabled"],
  game_updates: ["created_at", "created_by", "description", "id", "is_beta", "is_released", "is_seasonal", "name", "released_at", "season", "summary"],
  game_rooms: ["code", "created_at", "ended_at", "host_id", "id", "max_players", "started_at"],
  room_players: ["health", "id", "is_alive", "joined_at", "last_update", "position_x", "position_y", "room_id", "score", "user_id", "username", "weapon"],
  active_players: ["created_at", "id", "ip_address", "last_seen", "mode", "room_code", "user_id", "username"],
  broadcasts: ["created_at", "created_by", "expires_at", "id", "is_active", "message", "show_on_first_login", "target_user_id", "target_username", "title"],
  global_chat: ["created_at", "id", "message", "user_id", "username"],
  messages: ["content", "created_at", "from_user_id", "from_username", "id", "is_appeal", "is_feedback", "is_read", "subject", "to_user_id", "to_username"],
  feedback_messages: ["content", "created_at", "feedback_type", "from_user_id", "from_username", "id", "is_processed"],
  social_posts: ["approved_at", "approved_by", "content", "created_at", "id", "image_url", "is_approved", "is_pending", "user_id", "username"],
  beta_testers: ["granted_at", "granted_by", "id", "user_id"],
  beta_tasks: ["assigned_by", "completed_at", "created_at", "description", "feedback", "id", "status", "tester_user_id", "title"],
  chat_permissions: ["can_use_commands", "granted_at", "granted_by", "id", "user_id"],
  chat_warnings: ["created_at", "id", "is_chat_banned", "last_warning_at", "user_id", "warning_count"],
  admin_abuse_events: ["created_at", "created_by", "event_type", "expires_at", "id", "is_active", "metadata"],
  admin_abuse_schedule: ["created_at", "created_by", "description", "duration_minutes", "event_type", "id", "is_activated", "scheduled_date", "scheduled_time"],
  abuse_requests: ["created_at", "duration_minutes", "event_type", "id", "reason", "requested_date", "requested_time", "reviewed_at", "reviewed_by", "status", "user_id", "username"],
  redeem_codes: ["code", "created_at", "created_by", "current_uses", "expires_at", "id", "is_active", "max_uses", "reward_type", "reward_value", "skin_id"],
  redeemed_codes: ["code_id", "id", "redeemed_at", "user_id"],
  custom_gamemodes: ["allowed_weapons", "ammo_infinite", "auto_heal", "auto_heal_rate", "bg_color_bottom", "bg_color_top", "created_at", "creator_id", "creator_notes", "creator_username", "damage_mult", "description", "difficulty_ramp", "enemies_per_wave", "enemy_color", "enemy_health", "enemy_size_mult", "enemy_speed_mult", "fog_density", "fog_enabled", "friendly_fire", "gravity_mult", "id", "is_public", "lives", "map_background", "max_enemies", "minimap_enabled", "name", "pickup_chance", "player_health", "player_size_mult", "player_speed_mult", "reviewed_at", "reviewed_by", "score_multiplier", "shield_duration", "shield_on_spawn", "show_health_gui", "show_score", "slug", "spawn_interval", "status", "time_limit", "updated_at", "wave_mode"],
  custom_skins: ["created_at", "created_by", "id", "image_data", "is_active", "name", "price_coins", "price_gems", "price_gold", "special_power"],
  player_skins: ["color", "created_at", "id", "is_seasonal", "name", "price_coins", "price_gems", "price_gold", "season"],
  player_owned_skins: ["id", "purchased_at", "skin_id", "user_id"],
  player_custom_skins: ["id", "purchased_at", "skin_id", "user_id"],
  player_inventory: ["id", "is_equipped", "item_id", "item_type", "purchased_at", "quantity", "user_id"],
  equipped_loadout: ["equipped_power", "id", "slot_1", "slot_2", "slot_3", "slot_4", "slot_5", "updated_at", "user_id"],
  shop_items: ["created_at", "description", "id", "is_active", "item_id", "item_type", "name", "price_coins", "price_gems", "price_gold"],
  food_pass_tiers: ["created_at", "id", "power_unlock", "reward_type", "reward_value", "score_required", "skin_id", "tier"],
  food_pass_progress: ["claimed_tiers", "current_tier", "daily_reward_date", "daily_reward_day", "daily_reward_upgraded", "id", "updated_at", "user_id"],
  daily_rewards: ["claimed_at", "id", "reward_type", "reward_value", "user_id"],
  login_streaks: ["created_at", "current_streak", "id", "last_login_date", "longest_streak", "total_logins", "updated_at", "user_id"],
  kill_stats: ["created_at", "deaths", "id", "kills", "room_id", "user_id"],
  game_recordings: ["clip_start_seconds", "created_at", "duration_seconds", "file_size", "file_url", "id", "is_clip", "kills", "mode", "score", "user_id", "username"],
  ads: ["created_at", "created_by", "description", "expires_at", "id", "image_url", "is_active", "target_url", "title"],
  ad_signups: ["ad_id", "created_at", "id", "reviewed_at", "reviewed_by", "status", "user_id", "username"],
  ad_exemptions: ["granted_at", "granted_by", "id", "user_id"],
  class_codes: ["code", "created_at", "created_by", "description", "expires_at", "id", "is_active", "max_students", "name"],
  class_members: ["class_code_id", "id", "ip_address", "is_ip_blocked", "joined_at", "session_ends_at", "user_id", "username"],
  class_math_problems: ["answer", "class_code_id", "created_at", "created_by", "id", "question"],
  ip_bans: ["banned_at", "banned_by", "expires_at", "id", "ip_address", "reason"],
  rate_limit_log: ["action_type", "created_at", "id", "user_id"],
  ai_conversations: ["admin_id", "created_at", "id", "messages", "updated_at"],
};

export const DB_TABLES = ADMIN_ALLOWED_TABLES;

export const FILTER_OPERATORS = ADMIN_ALLOWED_FILTER_OPERATORS;

/** Database functions the assistant may call, with the only argument names each accepts. */
export const RPC_FUNCTIONS: Record<string, readonly string[]> = {
  get_ban_info: ["_user_id"],
  is_user_banned: ["_user_id"],
  has_role: ["_user_id", "_role"],
  add_player_currency: ["_user_id", "_coins", "_gems", "_gold"],
  gift_currency: ["_target_username", "_coins", "_gems", "_gold"],
  get_class_info: ["_user_id"],
};

export interface ToolFilter { column: string; operator: (typeof FILTER_OPERATORS)[number]; value: string }
export type GuardResult<T> = { ok: true; args: T } | { ok: false; error: string };

const MAX_FILTERS = 20;
const MAX_ROWS = 100;
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
const columnsOf = (table: unknown): readonly string[] | null =>
  typeof table === "string" && Object.prototype.hasOwnProperty.call(TABLE_COLUMNS, table) ? TABLE_COLUMNS[table] : null;

function splitTopLevel(text: string): string[] | null {
  const parts: string[] = [];
  let depth = 0, current = "";
  for (const char of text) {
    if (char === "(") depth++;
    if (char === ")") { depth--; if (depth < 0) return null; }
    if (char === "," && depth === 0) { parts.push(current); current = ""; } else current += char;
  }
  if (depth !== 0) return null;
  parts.push(current);
  return parts.map(part => part.trim());
}

/** Accepts "*", listed columns, and one level of listed-table embeds such as profiles!inner(username). */
export function checkSelect(table: string, select: unknown): string | null {
  const columns = columnsOf(table);
  if (!columns) return null;
  if (select === undefined || select === null || select === "") return "*";
  if (typeof select !== "string" || select.length > 500) return null;
  const parts = splitTopLevel(select);
  if (!parts || parts.length === 0) return null;
  for (const part of parts) {
    if (part === "*" || columns.includes(part)) continue;
    const embed = /^([a-z_][a-z0-9_]*)(!inner)?\(([^()]*)\)$/.exec(part);
    if (!embed) return null;
    const embedColumns = columnsOf(embed[1]);
    if (!embedColumns) return null;
    const inner = embed[3].split(",").map(name => name.trim());
    if (inner.length === 0 || inner.some(name => name !== "*" && !embedColumns.includes(name))) return null;
  }
  return parts.join(", ");
}

function checkFilters(columns: readonly string[], filters: unknown, required: boolean): GuardResult<ToolFilter[]> {
  if (filters === undefined || filters === null) return required ? fail("At least one filter is required") : { ok: true, args: [] };
  if (!Array.isArray(filters) || filters.length > MAX_FILTERS) return fail("Invalid filters");
  if (required && filters.length === 0) return fail("At least one filter is required");
  const checked: ToolFilter[] = [];
  for (const filter of filters) {
    if (!isPlainObject(filter)) return fail("Invalid filter");
    const { column, operator, value } = filter;
    if (typeof column !== "string" || !columns.includes(column)) return fail("Filter column is not allowed");
    if (typeof operator !== "string" || !(FILTER_OPERATORS as readonly string[]).includes(operator)) return fail("Filter operator is not allowed");
    if (typeof value !== "string") return fail("Filter values must be strings");
    if (!isSafeFilterValue(value)) return fail("Filter value is too long or contains a prohibited pattern");
    checked.push({ column, operator: operator as ToolFilter["operator"], value });
  }
  return { ok: true, args: checked };
}

function checkFields(table: string, columns: readonly string[], record: unknown, callerIsOwner: boolean): string | null {
  if (!isPlainObject(record)) return "Rows must be objects";
  const keys = Object.keys(record);
  if (keys.length === 0) return "Rows must include at least one field";
  if (keys.some(key => !columns.includes(key))) return "A field is not allowed for this table";
  // Only an owner may hand out the owner rank, even through the assistant.
  if (table === "user_roles" && !callerIsOwner && String(record.role ?? "").trim().toLowerCase() === "owner") return "Only an owner can grant the owner role";
  return null;
}

export function guardRead(args: unknown): GuardResult<{ table: string; select: string; filters: ToolFilter[]; order_by?: string; ascending: boolean; limit: number; single: boolean }> {
  if (!isPlainObject(args)) return fail("Invalid arguments");
  const columns = columnsOf(args.table);
  if (!columns) return fail("Table is not allowed");
  const table = args.table as string;
  const select = checkSelect(table, args.select);
  if (!select) return fail("Selected columns are not allowed");
  const filters = checkFilters(columns, args.filters, false);
  if (!filters.ok) return filters;
  if (args.order_by !== undefined && args.order_by !== null && (typeof args.order_by !== "string" || !columns.includes(args.order_by))) return fail("Order column is not allowed");
  const requested = typeof args.limit === "number" && Number.isInteger(args.limit) && args.limit > 0 ? args.limit : 50;
  return { ok: true, args: { table, select, filters: filters.args, order_by: (args.order_by as string | undefined) ?? undefined, ascending: args.ascending !== false, limit: Math.min(requested, 200), single: args.single === true } };
}

export function guardInsert(args: unknown, callerIsOwner: boolean): GuardResult<{ table: string; rows: Record<string, unknown>[] }> {
  if (!isPlainObject(args)) return fail("Invalid arguments");
  const columns = columnsOf(args.table);
  if (!columns) return fail("Table is not allowed");
  const table = args.table as string;
  if (!Array.isArray(args.rows) || args.rows.length === 0 || args.rows.length > MAX_ROWS) return fail("Invalid rows");
  for (const row of args.rows) {
    const error = checkFields(table, columns, row, callerIsOwner);
    if (error) return fail(error);
  }
  return { ok: true, args: { table, rows: args.rows as Record<string, unknown>[] } };
}

export function guardUpdate(args: unknown, callerIsOwner: boolean): GuardResult<{ table: string; values: Record<string, unknown>; filters: ToolFilter[] }> {
  if (!isPlainObject(args)) return fail("Invalid arguments");
  const columns = columnsOf(args.table);
  if (!columns) return fail("Table is not allowed");
  const table = args.table as string;
  const error = checkFields(table, columns, args.values, callerIsOwner);
  if (error) return fail(error);
  const filters = checkFilters(columns, args.filters, true);
  if (!filters.ok) return filters;
  return { ok: true, args: { table, values: args.values as Record<string, unknown>, filters: filters.args } };
}

export function guardDelete(args: unknown): GuardResult<{ table: string; filters: ToolFilter[] }> {
  if (!isPlainObject(args)) return fail("Invalid arguments");
  const columns = columnsOf(args.table);
  if (!columns) return fail("Table is not allowed");
  const filters = checkFilters(columns, args.filters, true);
  if (!filters.ok) return filters;
  return { ok: true, args: { table: args.table as string, filters: filters.args } };
}

export function guardRpc(args: unknown): GuardResult<{ function_name: string; args: Record<string, unknown> }> {
  if (!isPlainObject(args) || typeof args.function_name !== "string" ||
    !(ADMIN_ALLOWED_RPC_FUNCTIONS as readonly string[]).includes(args.function_name) ||
    !Object.prototype.hasOwnProperty.call(RPC_FUNCTIONS, args.function_name)) return fail("Function is not allowed");
  const allowed = RPC_FUNCTIONS[args.function_name];
  const rpcArgs = args.args === undefined || args.args === null ? {} : args.args;
  if (!isPlainObject(rpcArgs) || Object.keys(rpcArgs).some(key => !allowed.includes(key))) return fail("Function arguments are not allowed");
  return { ok: true, args: { function_name: args.function_name, args: rpcArgs } };
}

/** Converts a checked filter value the same way for every tool. */
export function filterValue(filter: ToolFilter): unknown {
  if (filter.operator === "is") return filter.value === "null" ? null : filter.value === "true" ? true : filter.value === "false" ? false : filter.value;
  if (filter.operator === "in") return filter.value.split(",").map(value => value.trim());
  return filter.value;
}
