export const ADMIN_ALLOWED_TABLES = [
  "profiles",
  "bans",
  "user_roles",
  "player_currencies",
  "player_progress",
  "game_settings",
  "game_updates",
  "game_rooms",
  "room_players",
  "active_players",
  "broadcasts",
  "global_chat",
  "messages",
  "feedback_messages",
  "social_posts",
  "beta_testers",
  "beta_tasks",
  "chat_permissions",
  "chat_warnings",
  "admin_abuse_events",
  "admin_abuse_schedule",
  "abuse_requests",
  "redeem_codes",
  "redeemed_codes",
  "custom_gamemodes",
  "custom_skins",
  "player_skins",
  "player_owned_skins",
  "player_custom_skins",
  "player_inventory",
  "equipped_loadout",
  "shop_items",
  "food_pass_tiers",
  "food_pass_progress",
  "daily_rewards",
  "login_streaks",
  "kill_stats",
  "game_recordings",
  "ads",
  "ad_signups",
  "ad_exemptions",
  "class_codes",
  "class_members",
  "class_math_problems",
  "ip_bans",
  "rate_limit_log",
  "ai_conversations",
] as const;

export const ADMIN_ALLOWED_RPC_FUNCTIONS = [
  "get_ban_info",
  "is_user_banned",
  "has_role",
  "add_player_currency",
  "gift_currency",
  "get_class_info",
] as const;

export const ADMIN_ALLOWED_FILTER_OPERATORS = [
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "like",
  "ilike",
  "is",
  "in",
] as const;

export const ADMIN_ALLOWED_COLUMNS: Record<
  (typeof ADMIN_ALLOWED_TABLES)[number],
  readonly string[]
> = {
  profiles: [
    "avatar_url",
    "bio",
    "boss_level",
    "created_at",
    "forgot_password_disabled",
    "id",
    "last_score_update_at",
    "ranked_rank",
    "ranked_tier",
    "status",
    "terms_accepted",
    "terms_accepted_at",
    "total_score",
    "tutorial_completed",
    "updated_at",
    "user_id",
    "username",
    "voice_terms_accepted",
    "voice_terms_accepted_at",
  ],
  bans: [
    "banned_at",
    "banned_by",
    "expires_at",
    "hours",
    "id",
    "reason",
    "user_id",
  ],
  user_roles: ["id", "role", "user_id"],
  player_currencies: [
    "coins",
    "created_at",
    "gems",
    "gold",
    "id",
    "updated_at",
    "user_id",
  ],
  player_progress: [
    "created_at",
    "id",
    "unlocked_weapons",
    "updated_at",
    "user_id",
  ],
  game_settings: [
    "beta_preview_url",
    "boss_disabled",
    "created_at",
    "disabled_message",
    "event_theme",
    "id",
    "leaderboard_public",
    "lobby_background",
    "multiplayer_disabled",
    "normal_disabled",
    "normal_disabled_message",
    "ranked_disabled",
    "school_disabled",
    "school_disabled_message",
    "solo_disabled",
    "updated_at",
    "website_enabled",
  ],
  game_updates: [
    "created_at",
    "created_by",
    "description",
    "id",
    "is_beta",
    "is_released",
    "is_seasonal",
    "name",
    "released_at",
    "season",
    "summary",
  ],
  game_rooms: [
    "code",
    "created_at",
    "ended_at",
    "host_id",
    "id",
    "max_players",
    "started_at",
  ],
  room_players: [
    "health",
    "id",
    "is_alive",
    "joined_at",
    "last_update",
    "position_x",
    "position_y",
    "room_id",
    "score",
    "user_id",
    "username",
    "weapon",
  ],
  active_players: [
    "created_at",
    "id",
    "ip_address",
    "last_seen",
    "mode",
    "room_code",
    "user_id",
    "username",
  ],
  broadcasts: [
    "created_at",
    "created_by",
    "expires_at",
    "id",
    "is_active",
    "message",
    "show_on_first_login",
    "target_user_id",
    "target_username",
    "title",
  ],
  global_chat: ["created_at", "id", "message", "user_id", "username"],
  messages: [
    "content",
    "created_at",
    "from_user_id",
    "from_username",
    "id",
    "is_appeal",
    "is_feedback",
    "is_read",
    "subject",
    "to_user_id",
    "to_username",
  ],
  feedback_messages: [
    "content",
    "created_at",
    "feedback_type",
    "from_user_id",
    "from_username",
    "id",
    "is_processed",
  ],
  social_posts: [
    "approved_at",
    "approved_by",
    "content",
    "created_at",
    "id",
    "image_url",
    "is_approved",
    "is_pending",
    "user_id",
    "username",
  ],
  beta_testers: ["granted_at", "granted_by", "id", "user_id"],
  beta_tasks: [
    "assigned_by",
    "completed_at",
    "created_at",
    "description",
    "feedback",
    "id",
    "status",
    "tester_user_id",
    "title",
  ],
  chat_permissions: [
    "can_use_commands",
    "granted_at",
    "granted_by",
    "id",
    "user_id",
  ],
  chat_warnings: [
    "created_at",
    "id",
    "is_chat_banned",
    "last_warning_at",
    "user_id",
    "warning_count",
  ],
  admin_abuse_events: [
    "created_at",
    "created_by",
    "event_type",
    "expires_at",
    "id",
    "is_active",
    "metadata",
  ],
  admin_abuse_schedule: [
    "created_at",
    "created_by",
    "description",
    "duration_minutes",
    "event_type",
    "id",
    "is_activated",
    "scheduled_date",
    "scheduled_time",
  ],
  abuse_requests: [
    "created_at",
    "duration_minutes",
    "event_type",
    "id",
    "reason",
    "requested_date",
    "requested_time",
    "reviewed_at",
    "reviewed_by",
    "status",
    "user_id",
    "username",
  ],
  redeem_codes: [
    "code",
    "created_at",
    "created_by",
    "current_uses",
    "expires_at",
    "id",
    "is_active",
    "max_uses",
    "reward_type",
    "reward_value",
    "skin_id",
  ],
  redeemed_codes: ["code_id", "id", "redeemed_at", "user_id"],
  custom_gamemodes: [
    "allowed_weapons",
    "ammo_infinite",
    "auto_heal",
    "auto_heal_rate",
    "bg_color_bottom",
    "bg_color_top",
    "created_at",
    "creator_id",
    "creator_notes",
    "creator_username",
    "damage_mult",
    "description",
    "difficulty_ramp",
    "enemies_per_wave",
    "enemy_color",
    "enemy_health",
    "enemy_size_mult",
    "enemy_speed_mult",
    "fog_density",
    "fog_enabled",
    "friendly_fire",
    "gravity_mult",
    "id",
    "is_public",
    "lives",
    "map_background",
    "max_enemies",
    "minimap_enabled",
    "name",
    "pickup_chance",
    "player_health",
    "player_size_mult",
    "player_speed_mult",
    "reviewed_at",
    "reviewed_by",
    "score_multiplier",
    "shield_duration",
    "shield_on_spawn",
    "show_health_gui",
    "show_score",
    "slug",
    "spawn_interval",
    "status",
    "time_limit",
    "updated_at",
    "wave_mode",
  ],
  custom_skins: [
    "created_at",
    "created_by",
    "id",
    "image_data",
    "is_active",
    "name",
    "price_coins",
    "price_gems",
    "price_gold",
    "special_power",
  ],
  player_skins: [
    "color",
    "created_at",
    "id",
    "is_seasonal",
    "name",
    "price_coins",
    "price_gems",
    "price_gold",
    "season",
  ],
  player_owned_skins: ["id", "purchased_at", "skin_id", "user_id"],
  player_custom_skins: ["id", "purchased_at", "skin_id", "user_id"],
  player_inventory: [
    "id",
    "is_equipped",
    "item_id",
    "item_type",
    "purchased_at",
    "quantity",
    "user_id",
  ],
  equipped_loadout: [
    "equipped_power",
    "id",
    "slot_1",
    "slot_2",
    "slot_3",
    "slot_4",
    "slot_5",
    "updated_at",
    "user_id",
  ],
  shop_items: [
    "created_at",
    "description",
    "id",
    "is_active",
    "item_id",
    "item_type",
    "name",
    "price_coins",
    "price_gems",
    "price_gold",
  ],
  food_pass_tiers: [
    "created_at",
    "id",
    "power_unlock",
    "reward_type",
    "reward_value",
    "score_required",
    "skin_id",
    "tier",
  ],
  food_pass_progress: [
    "claimed_tiers",
    "current_tier",
    "daily_reward_date",
    "daily_reward_day",
    "daily_reward_upgraded",
    "id",
    "updated_at",
    "user_id",
  ],
  daily_rewards: ["claimed_at", "id", "reward_type", "reward_value", "user_id"],
  login_streaks: [
    "created_at",
    "current_streak",
    "id",
    "last_login_date",
    "longest_streak",
    "total_logins",
    "updated_at",
    "user_id",
  ],
  kill_stats: ["created_at", "deaths", "id", "kills", "room_id", "user_id"],
  game_recordings: [
    "clip_start_seconds",
    "created_at",
    "duration_seconds",
    "file_size",
    "file_url",
    "id",
    "is_clip",
    "kills",
    "mode",
    "score",
    "user_id",
    "username",
  ],
  ads: [
    "created_at",
    "created_by",
    "description",
    "expires_at",
    "id",
    "image_url",
    "is_active",
    "target_url",
    "title",
  ],
  ad_signups: [
    "ad_id",
    "created_at",
    "id",
    "reviewed_at",
    "reviewed_by",
    "status",
    "user_id",
    "username",
  ],
  ad_exemptions: ["granted_at", "granted_by", "id", "user_id"],
  class_codes: [
    "code",
    "created_at",
    "created_by",
    "description",
    "expires_at",
    "id",
    "is_active",
    "max_students",
    "name",
  ],
  class_members: [
    "class_code_id",
    "id",
    "ip_address",
    "is_ip_blocked",
    "joined_at",
    "session_ends_at",
    "user_id",
    "username",
  ],
  class_math_problems: [
    "answer",
    "class_code_id",
    "created_at",
    "created_by",
    "id",
    "question",
  ],
  ip_bans: [
    "banned_at",
    "banned_by",
    "expires_at",
    "id",
    "ip_address",
    "reason",
  ],
  rate_limit_log: ["action_type", "created_at", "id", "user_id"],
  ai_conversations: ["admin_id", "created_at", "id", "messages", "updated_at"],
};

const RPC_ARGUMENTS: Record<
  (typeof ADMIN_ALLOWED_RPC_FUNCTIONS)[number],
  readonly string[]
> = {
  get_ban_info: ["_user_id"],
  is_user_banned: ["_user_id"],
  has_role: ["_user_id", "_role"],
  add_player_currency: ["_user_id", "_coins", "_gems", "_gold"],
  gift_currency: ["_target_username", "_coins", "_gems", "_gold"],
  get_class_info: ["_user_id"],
};

const MAX_FILTER_VALUE_LENGTH = 500;
const MAX_FILTER_COUNT = 20;
const MAX_ROW_COUNT = 100;
const UNSAFE_FILTER_VALUE =
  /\b(?:union|select|insert|update|delete|drop)\b|--|\/\*|\*\//i;
const SAFE_IDENTIFIER = /^[a-z_][a-z0-9_]*$/;
const TABLE_SET = new Set<string>(ADMIN_ALLOWED_TABLES);
const RPC_SET = new Set<string>(ADMIN_ALLOWED_RPC_FUNCTIONS);
const OPERATOR_SET = new Set<string>(ADMIN_ALLOWED_FILTER_OPERATORS);

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype;

function containsControlCharacters(value: string): boolean {
  return Array.from(value).some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint <= 0x1f || (codePoint >= 0x7f && codePoint <= 0x9f);
  });
}

function stripControlCharacters(value: string): string {
  return Array.from(value)
    .filter((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      return codePoint > 0x1f && (codePoint < 0x7f || codePoint > 0x9f);
    })
    .join("");
}

export function isSafeFilterValue(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= MAX_FILTER_VALUE_LENGTH &&
    !UNSAFE_FILTER_VALUE.test(value) &&
    !containsControlCharacters(value)
  );
}

export function sanitizeFilterValue(value: string): string {
  if (typeof value !== "string")
    throw new TypeError("Filter values must be strings");
  const sanitized = stripControlCharacters(value).trim();
  if (!isSafeFilterValue(sanitized))
    throw new TypeError(
      "Filter value is too long or contains a prohibited pattern",
    );
  return sanitized;
}

function validFilters(
  value: unknown,
  required: boolean,
  table: unknown,
): boolean {
  if (value === undefined || value === null) return !required;
  if (
    !validTable(table) ||
    !Array.isArray(value) ||
    value.length > MAX_FILTER_COUNT ||
    (required && value.length === 0)
  )
    return false;
  return value.every(
    (filter) =>
      isPlainObject(filter) &&
      Object.keys(filter).every((key) =>
        ["column", "operator", "value"].includes(key),
      ) &&
      typeof filter["column"] === "string" &&
      ADMIN_ALLOWED_COLUMNS[table].includes(filter["column"]) &&
      typeof filter["operator"] === "string" &&
      OPERATOR_SET.has(filter["operator"]) &&
      isSafeFilterValue(filter["value"]),
  );
}

function validRows(value: unknown): value is Record<string, unknown>[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= MAX_ROW_COUNT &&
    value.every((row) => isPlainObject(row) && Object.keys(row).length > 0)
  );
}

function validTable(
  value: unknown,
): value is (typeof ADMIN_ALLOWED_TABLES)[number] {
  return typeof value === "string" && TABLE_SET.has(value);
}

function validTableColumns(table: unknown, columns: string[]): boolean {
  return (
    validTable(table) &&
    columns.every((column) => ADMIN_ALLOWED_COLUMNS[table].includes(column))
  );
}

function validSelect(table: unknown, select: unknown): boolean {
  if (!validTable(table)) return false;
  if (select === undefined || select === null || select === "") return true;
  if (typeof select !== "string" || select.length > 500) return false;
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of select) {
    if (char === "(") depth++;
    if (char === ")") {
      depth--;
      if (depth < 0) return false;
    }
    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  if (depth !== 0) return false;
  parts.push(current.trim());
  return parts.every((part) => {
    if (part === "*") return true;
    if (ADMIN_ALLOWED_COLUMNS[table].includes(part)) return true;
    const embed = /^([a-z_][a-z0-9_]*)(!inner)?\(([^()]*)\)$/.exec(part);
    if (!embed) return false;
    const embedTable = embed[1]!;
    if (!validTable(embedTable)) return false;
    return embed[3]!
      .split(",")
      .map((column) => column.trim())
      .every(
        (column) =>
          column === "*" || ADMIN_ALLOWED_COLUMNS[embedTable].includes(column),
      );
  });
}

export function validateDbReadArgs(args: unknown): boolean {
  if (
    !isPlainObject(args) ||
    !validTable(args["table"]) ||
    !validFilters(args["filters"], false, args["table"])
  )
    return false;
  if (!validSelect(args["table"], args["select"])) return false;
  if (
    args["order_by"] !== undefined &&
    (typeof args["order_by"] !== "string" ||
      !validTableColumns(args["table"], [args["order_by"]]))
  )
    return false;
  if (
    args["limit"] !== undefined &&
    (typeof args["limit"] !== "number" ||
      !Number.isInteger(args["limit"]) ||
      args["limit"] < 1 ||
      args["limit"] > 200)
  )
    return false;
  if (args["ascending"] !== undefined && typeof args["ascending"] !== "boolean")
    return false;
  return args["single"] === undefined || typeof args["single"] === "boolean";
}

export function validateDbInsertArgs(args: unknown): boolean {
  return (
    isPlainObject(args) &&
    validTable(args["table"]) &&
    validRows(args["rows"]) &&
    args["rows"].every((row) => validTableColumns(args["table"], Object.keys(row)))
  );
}

export function validateDbUpdateArgs(args: unknown): boolean {
  return (
    isPlainObject(args) &&
    validTable(args["table"]) &&
    isPlainObject(args["values"]) &&
    Object.keys(args["values"]).length > 0 &&
    validTableColumns(args["table"], Object.keys(args["values"])) &&
    validFilters(args["filters"], true, args["table"])
  );
}

export function validateDbDeleteArgs(args: unknown): boolean {
  return (
    isPlainObject(args) &&
    validTable(args["table"]) &&
    validFilters(args["filters"], true, args["table"])
  );
}

export function validateRpcArgs(args: unknown): boolean {
  if (
    !isPlainObject(args) ||
    typeof args["function_name"] !== "string" ||
    !RPC_SET.has(args["function_name"])
  )
    return false;
  const rpcArgs =
    args["args"] === undefined || args["args"] === null ? {} : args["args"];
  if (!isPlainObject(rpcArgs)) return false;
  const allowed =
    RPC_ARGUMENTS[args["function_name"] as keyof typeof RPC_ARGUMENTS];
  return Object.keys(rpcArgs).every((key) => allowed.includes(key));
}
