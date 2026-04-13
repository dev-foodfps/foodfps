import { supabase } from "@/integrations/supabase/client";

// ─── Password gate ──────────────────────────────────────────────────

const CONSOLE_PASSWORD = import.meta.env.VITE_DEBUG_PANEL_PASSWORD || "";
let _unlocked = false;

const requirePassword = (): boolean => {
  if (_unlocked) return true;
  const input = prompt("Enter password to run command:");
  if (input === CONSOLE_PASSWORD) {
    _unlocked = true;
    return true;
  }
  console.error("❌ Wrong password.");
  return false;
};

const gated = <T extends (...args: any[]) => any>(fn: T): T => {
  return ((...args: any[]) => {
    if (!requirePassword()) return;
    return fn(...args);
  }) as T;
};

// ─── Helpers ────────────────────────────────────────────────────────

const requireAuth = async () => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    console.error("❌ You must be logged in first.");
    return null;
  }
  return token;
};

const requireAdminAuth = async () => {
  const token = await requireAuth();
  if (!token) return null;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: roles } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", data.user.id)
    .in("role", ["admin", "owner"]);
  if (!roles || roles.length === 0) {
    console.error("❌ You are not an admin or owner.");
    return null;
  }
  return token;
};

// ─── Core admin functions ───────────────────────────────────────────

const debuglogin = async (username: string) => {
  const trimmedUsername = username?.trim();
  if (!trimmedUsername) {
    console.error('Usage: admin.debuglogin("username")');
    return;
  }

  const accessToken = await requireAdminAuth();
  if (!accessToken) return;

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-impersonate`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ targetUsername: trimmedUsername }),
    }
  );

  const data = await response.json();
  if (!response.ok) {
    console.error(data.error || "Impersonation failed");
    return;
  }

  const { error: otpError } = await supabase.auth.verifyOtp({
    token_hash: data.token_hash,
    type: "magiclink",
  });

  if (otpError) {
    console.error("Failed to log in as user:", otpError.message);
    return;
  }

  localStorage.setItem("admin_impersonating", "true");
  localStorage.setItem("admin_impersonating_username", data.username);
  console.info(`✅ Logged in as ${data.username}`);
  window.location.href = "/";
};

// ─── Player lookup ──────────────────────────────────────────────────

const lookup = async (username: string) => {
  const trimmed = username?.trim();
  if (!trimmed) {
    console.error('Usage: admin.lookup("username")');
    return;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .ilike("username", trimmed)
    .maybeSingle();

  if (!profile) {
    console.error(`❌ Player "${trimmed}" not found`);
    return;
  }

  const { data: currencies } = await supabase
    .from("player_currencies")
    .select("coins, gems, gold")
    .eq("user_id", profile.user_id)
    .maybeSingle();

  const { data: roles } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", profile.user_id);

  const { data: bans } = await supabase
    .from("bans")
    .select("reason, expires_at, hours")
    .eq("user_id", profile.user_id)
    .gte("expires_at", new Date().toISOString());

  const { data: inventory } = await supabase
    .from("player_inventory")
    .select("item_type, item_id, quantity, is_equipped")
    .eq("user_id", profile.user_id);

  const { data: streaks } = await supabase
    .from("login_streaks")
    .select("current_streak, longest_streak, total_logins")
    .eq("user_id", profile.user_id)
    .maybeSingle();

  console.table({
    username: profile.username,
    user_id: profile.user_id,
    total_score: profile.total_score,
    boss_level: profile.boss_level,
    ranked_rank: profile.ranked_rank,
    ranked_tier: profile.ranked_tier,
    status: profile.status,
    created: profile.created_at,
    coins: currencies?.coins ?? 0,
    gems: currencies?.gems ?? 0,
    gold: currencies?.gold ?? 0,
    roles: (roles || []).map((r: any) => r.role).join(", ") || "user",
    active_bans: bans?.length ?? 0,
    inventory_items: inventory?.length ?? 0,
    current_streak: streaks?.current_streak ?? 0,
    longest_streak: streaks?.longest_streak ?? 0,
    total_logins: streaks?.total_logins ?? 0,
    bio: profile.bio || "—",
    tutorial_done: profile.tutorial_completed,
    terms_accepted: profile.terms_accepted,
  });

  if (inventory && inventory.length > 0) {
    console.log("📦 Inventory:");
    console.table(inventory);
  }
};

// ─── Give currency ──────────────────────────────────────────────────

const givecurrency = async (username: string, coins = 0, gems = 0, gold = 0) => {
  const trimmed = username?.trim();
  if (!trimmed) {
    console.error('Usage: admin.givecurrency("username", coins, gems, gold)');
    return;
  }

  await requireAdminAuth();

  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id")
    .ilike("username", trimmed)
    .maybeSingle();

  if (!profile) {
    console.error(`❌ Player "${trimmed}" not found`);
    return;
  }

  const { data: success } = await supabase.rpc("add_player_currency", {
    _user_id: profile.user_id,
    _coins: coins,
    _gems: gems,
    _gold: gold,
  });

  if (success) {
    console.info(`✅ Gave ${trimmed}: ${coins} coins, ${gems} gems, ${gold} gold`);
  } else {
    console.error("❌ Failed to give currency");
  }
};

// ─── Set score ──────────────────────────────────────────────────────

const setscore = async (username: string, score: number) => {
  const trimmed = username?.trim();
  if (!trimmed || typeof score !== "number") {
    console.error('Usage: admin.setscore("username", 5000)');
    return;
  }

  await requireAdminAuth();

  const { error } = await supabase
    .from("profiles")
    .update({ total_score: score })
    .ilike("username", trimmed);

  if (error) {
    console.error("❌", error.message);
  } else {
    console.info(`✅ Set ${trimmed}'s score to ${score}`);
  }
};

// ─── Set username ───────────────────────────────────────────────────

const setusername = async (oldUsername: string, newUsername: string) => {
  if (!oldUsername || !newUsername) {
    console.error('Usage: admin.setusername("oldName", "newName")');
    return;
  }
  await requireAdminAuth();
  const { error } = await supabase
    .from("profiles")
    .update({ username: newUsername.trim() })
    .ilike("username", oldUsername.trim());
  if (error) console.error("❌", error.message);
  else console.info(`✅ Renamed "${oldUsername}" → "${newUsername}"`);
};

// ─── Set bio ────────────────────────────────────────────────────────

const setbio = async (username: string, bio: string) => {
  if (!username) {
    console.error('Usage: admin.setbio("username", "new bio")');
    return;
  }
  await requireAdminAuth();
  const { error } = await supabase
    .from("profiles")
    .update({ bio })
    .ilike("username", username.trim());
  if (error) console.error("❌", error.message);
  else console.info(`✅ Updated ${username}'s bio`);
};

// ─── Set role ───────────────────────────────────────────────────────

const setrole = async (username: string, role: string) => {
  const validRoles = ["admin", "moderator", "user", "teacher", "owner"];
  if (!username || !validRoles.includes(role)) {
    console.error(`Usage: admin.setrole("username", "${validRoles.join("|")}")`);
    return;
  }
  await requireAdminAuth();
  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id")
    .ilike("username", username.trim())
    .maybeSingle();
  if (!profile) { console.error("❌ Player not found"); return; }

  await supabase.from("user_roles").delete().eq("user_id", profile.user_id);
  const { error } = await supabase.from("user_roles").insert({
    user_id: profile.user_id,
    role: role as any,
  });
  if (error) console.error("❌", error.message);
  else console.info(`✅ Set ${username}'s role to ${role}`);
};

// ─── Reset daily rewards ────────────────────────────────────────────

const resetdaily = async (username: string) => {
  if (!username) { console.error('Usage: admin.resetdaily("username")'); return; }
  await requireAdminAuth();
  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id")
    .ilike("username", username.trim())
    .maybeSingle();
  if (!profile) { console.error("❌ Player not found"); return; }

  const { error } = await supabase
    .from("daily_rewards")
    .delete()
    .eq("user_id", profile.user_id);
  if (error) console.error("❌", error.message);
  else console.info(`✅ Cleared daily rewards for ${username}`);
};

// ─── Reset streaks ──────────────────────────────────────────────────

const resetstreak = async (username: string) => {
  if (!username) { console.error('Usage: admin.resetstreak("username")'); return; }
  await requireAdminAuth();
  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id")
    .ilike("username", username.trim())
    .maybeSingle();
  if (!profile) { console.error("❌ Player not found"); return; }

  const { error } = await supabase
    .from("login_streaks")
    .update({ current_streak: 0 })
    .eq("user_id", profile.user_id);
  if (error) console.error("❌", error.message);
  else console.info(`✅ Reset login streak for ${username}`);
};

// ─── Wipe inventory ─────────────────────────────────────────────────

const wipeinventory = async (username: string) => {
  if (!username) { console.error('Usage: admin.wipeinventory("username")'); return; }
  await requireAdminAuth();
  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id")
    .ilike("username", username.trim())
    .maybeSingle();
  if (!profile) { console.error("❌ Player not found"); return; }

  await supabase.from("player_inventory").delete().eq("user_id", profile.user_id);
  await supabase.from("player_owned_skins").delete().eq("user_id", profile.user_id);
  await supabase.from("player_custom_skins").delete().eq("user_id", profile.user_id);
  console.info(`✅ Wiped all inventory & skins for ${username}`);
};

// ─── Give item ──────────────────────────────────────────────────────

const giveitem = async (username: string, itemType: string, itemId: string, qty = 1) => {
  if (!username || !itemType || !itemId) {
    console.error('Usage: admin.giveitem("username", "weapon", "laser_gun", 1)');
    return;
  }
  await requireAdminAuth();
  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id")
    .ilike("username", username.trim())
    .maybeSingle();
  if (!profile) { console.error("❌ Player not found"); return; }

  const { error } = await supabase.from("player_inventory").insert({
    user_id: profile.user_id,
    item_type: itemType,
    item_id: itemId,
    quantity: qty,
  });
  if (error) console.error("❌", error.message);
  else console.info(`✅ Gave ${username} ${qty}x ${itemId} (${itemType})`);
};

// ─── Trigger admin abuse ────────────────────────────────────────────

const triggerabuse = async (eventType: string, durationMin = 5) => {
  if (!eventType) {
    console.error('Usage: admin.triggerabuse("earthquake", 5)');
    return;
  }
  const token = await requireAdminAuth();
  if (!token) return;
  const { data: me } = await supabase.auth.getUser();
  const expiresAt = new Date(Date.now() + durationMin * 60 * 1000).toISOString();
  const { error } = await supabase.from("admin_abuse_events").insert({
    event_type: eventType,
    created_by: me.user?.id || "console",
    expires_at: expiresAt,
    is_active: true,
  });
  if (error) console.error("❌", error.message);
  else console.info(`✅ Triggered ${eventType} for ${durationMin} minutes`);
};

// ─── Kick (delete active player) ────────────────────────────────────

const kick = async (username: string) => {
  if (!username) { console.error('Usage: admin.kick("username")'); return; }
  await requireAdminAuth();
  const { error } = await supabase
    .from("active_players")
    .delete()
    .ilike("username", username.trim());
  if (error) console.error("❌", error.message);
  else console.info(`✅ Kicked ${username} from active players`);
};

// ─── Nuke (ban everyone online) ─────────────────────────────────────

const nuke = async (hours = 1, reason = "Console nuke") => {
  const token = await requireAdminAuth();
  if (!token) return;
  const { data: me } = await supabase.auth.getUser();
  const cutoff = new Date(Date.now() - 30 * 1000).toISOString();
  const { data: players } = await supabase
    .from("active_players")
    .select("user_id, username")
    .gte("last_seen", cutoff);
  if (!players || players.length === 0) {
    console.info("No online players to nuke");
    return;
  }
  const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  for (const p of players) {
    if (p.user_id) {
      await supabase.from("bans").insert({
        user_id: p.user_id,
        banned_by: me.user?.id || "console",
        hours, reason, expires_at: expiresAt,
      });
    }
  }
  console.info(`☢️ Nuked ${players.length} online players for ${hours}h`);
};

// ─── Chat ban ───────────────────────────────────────────────────────

const chatban = async (username: string) => {
  if (!username) { console.error('Usage: admin.chatban("username")'); return; }
  await requireAdminAuth();
  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id")
    .ilike("username", username.trim())
    .maybeSingle();
  if (!profile) { console.error("❌ Player not found"); return; }

  await supabase.from("chat_warnings").upsert({
    user_id: profile.user_id,
    is_chat_banned: true,
    warning_count: 3,
  }, { onConflict: "user_id" });
  console.info(`✅ Chat-banned ${username}`);
};

// ─── Ban / Unban ────────────────────────────────────────────────────

const ban = async (username: string, hours = 1, reason = "Console ban") => {
  const trimmed = username?.trim();
  if (!trimmed) {
    console.error('Usage: admin.ban("username", hours, "reason")');
    return;
  }
  const token = await requireAdminAuth();
  if (!token) return;
  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id")
    .ilike("username", trimmed)
    .maybeSingle();
  if (!profile) { console.error(`❌ Player "${trimmed}" not found`); return; }
  const { data: me } = await supabase.auth.getUser();
  const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  const { error } = await supabase.from("bans").insert({
    user_id: profile.user_id,
    banned_by: me.user?.id || "console",
    hours, reason, expires_at: expiresAt,
  });
  if (error) console.error("❌", error.message);
  else console.info(`✅ Banned ${trimmed} for ${hours}h — "${reason}"`);
};

const unban = async (username: string) => {
  const trimmed = username?.trim();
  if (!trimmed) { console.error('Usage: admin.unban("username")'); return; }
  await requireAdminAuth();
  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id")
    .ilike("username", trimmed)
    .maybeSingle();
  if (!profile) { console.error(`❌ Player "${trimmed}" not found`); return; }
  const { error } = await supabase.from("bans").delete().eq("user_id", profile.user_id);
  if (error) console.error("❌", error.message);
  else console.info(`✅ Unbanned ${trimmed}`);
};

// ─── Broadcast ──────────────────────────────────────────────────────

const broadcast = async (message: string, title?: string) => {
  if (!message) {
    console.error('Usage: admin.broadcast("message", "optional title")');
    return;
  }
  const token = await requireAdminAuth();
  if (!token) return;
  const { data: me } = await supabase.auth.getUser();
  const { error } = await supabase.from("broadcasts").insert({
    message, title: title || null,
    created_by: me.user?.id || "console",
    is_active: true,
  });
  if (error) console.error("❌", error.message);
  else console.info(`📢 Broadcast sent: "${message}"`);
};

// ─── Gameplay hacks (local overrides) ──────────────────────────────

const setOverride = (key: string, value: any, label: string) => {
  (window as any).__debugGameplayOverrides = {
    ...(window as any).__debugGameplayOverrides,
    [key]: value,
  };
  sessionStorage.setItem(
    "debug_gameplay_overrides",
    JSON.stringify((window as any).__debugGameplayOverrides)
  );
  console.info(label);
};

const godmode = (on = true) => setOverride("godMode", on, `🛡️ God Mode: ${on ? "ON" : "OFF"}`);
const setplayerhealth = (hp: number) => setOverride("playerHealth", hp, `❤️ Player health set to ${hp}`);
const setenemyhealth = (hp: number) => setOverride("enemyHealth", hp, `👾 Enemy health set to ${hp}`);
const setspeed = (mult: number) => setOverride("playerSpeed", mult, `⚡ Speed multiplier: ${mult}x`);
const infiniteammo = (on = true) => setOverride("infiniteAmmo", on, `🔫 Infinite Ammo: ${on ? "ON" : "OFF"}`);
const scoremult = (mult: number) => setOverride("scoreMultiplier", mult, `⭐ Score multiplier: ${mult}x`);
const noclip = (on = true) => setOverride("noClip", on, `👻 No-clip: ${on ? "ON" : "OFF"}`);
const oneshot = (on = true) => setOverride("oneShot", on, `💀 One-shot kill: ${on ? "ON" : "OFF"}`);
const invisibility = (on = true) => setOverride("invisible", on, `🫥 Invisibility: ${on ? "ON" : "OFF"}`);
const superjump = (mult = 3) => setOverride("jumpMultiplier", mult, `🦘 Jump multiplier: ${mult}x`);
const freezeenemies = (on = true) => setOverride("freezeEnemies", on, `🧊 Freeze enemies: ${on ? "ON" : "OFF"}`);
const setdamage = (mult: number) => setOverride("damageMult", mult, `💥 Damage multiplier: ${mult}x`);
const setenemyspeed = (mult: number) => setOverride("enemySpeed", mult, `🐌 Enemy speed: ${mult}x`);
const setgravity = (mult: number) => setOverride("gravity", mult, `🌍 Gravity: ${mult}x`);
const setfirerate = (mult: number) => setOverride("fireRate", mult, `🔥 Fire rate: ${mult}x`);
const setsizeplayer = (mult: number) => setOverride("playerSize", mult, `📏 Player size: ${mult}x`);
const setsizeenemy = (mult: number) => setOverride("enemySize", mult, `📐 Enemy size: ${mult}x`);
const xray = (on = true) => setOverride("xray", on, `🔍 X-Ray: ${on ? "ON" : "OFF"}`);
const autoaim = (on = true) => setOverride("autoAim", on, `🎯 Auto-aim: ${on ? "ON" : "OFF"}`);

const resetoverrides = () => {
  delete (window as any).__debugGameplayOverrides;
  sessionStorage.removeItem("debug_gameplay_overrides");
  console.info("🔄 All gameplay overrides cleared");
};

// ─── Server info ────────────────────────────────────────────────────

const onlineplayers = async () => {
  const cutoff = new Date(Date.now() - 30 * 1000).toISOString();
  const { data, error } = await supabase
    .from("active_players")
    .select("username, mode, last_seen")
    .gte("last_seen", cutoff)
    .order("last_seen", { ascending: false });
  if (error) { console.error("❌", error.message); return; }
  if (!data || data.length === 0) { console.info("No players online"); return; }
  console.table(data);
  console.info(`Total: ${data.length} player(s) online`);
};

const leaderboard = async (limit = 10) => {
  const { data, error } = await supabase
    .from("profiles")
    .select("username, total_score, boss_level")
    .order("total_score", { ascending: false })
    .limit(limit);
  if (error) { console.error("❌", error.message); return; }
  console.table(data);
};

const whoami = async () => {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) { console.info("Not logged in"); return; }
  const { data: profile } = await supabase
    .from("profiles")
    .select("username, total_score, boss_level, status")
    .eq("user_id", userData.user.id)
    .maybeSingle();
  const { data: roles } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userData.user.id);
  const { data: currencies } = await supabase
    .from("player_currencies")
    .select("coins, gems, gold")
    .eq("user_id", userData.user.id)
    .maybeSingle();
  console.table({
    username: profile?.username,
    user_id: userData.user.id,
    email: userData.user.email,
    score: profile?.total_score,
    boss_level: profile?.boss_level,
    roles: (roles || []).map((r: any) => r.role).join(", ") || "user",
    coins: currencies?.coins ?? 0,
    gems: currencies?.gems ?? 0,
    gold: currencies?.gold ?? 0,
    impersonating: localStorage.getItem("admin_impersonating") === "true"
      ? localStorage.getItem("admin_impersonating_username")
      : false,
  });
};

// ─── Fun/debug ──────────────────────────────────────────────────────

const fps = () => {
  let frames = 0;
  let last = performance.now();
  const tick = () => {
    frames++;
    const now = performance.now();
    if (now - last >= 1000) {
      console.info(`🎮 FPS: ${frames}`);
      frames = 0;
      last = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const ping = async () => {
  const start = performance.now();
  await supabase.from("profiles").select("id").limit(1);
  const elapsed = Math.round(performance.now() - start);
  console.info(`🏓 Backend ping: ${elapsed}ms`);
};

const serverstats = async () => {
  const cutoff = new Date(Date.now() - 30 * 1000).toISOString();
  const { count: online } = await supabase
    .from("active_players")
    .select("id", { count: "exact", head: true })
    .gte("last_seen", cutoff);
  const { count: totalPlayers } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true });
  const { count: activeBans } = await supabase
    .from("bans")
    .select("id", { count: "exact", head: true })
    .gte("expires_at", new Date().toISOString());
  console.table({
    online_now: online ?? 0,
    total_accounts: totalPlayers ?? 0,
    active_bans: activeBans ?? 0,
  });
};

// ─── Help ───────────────────────────────────────────────────────────

const help = () => {
  console.log(
    `%c🎮 FoodFPS Console Tools%c

%c━━━ Admin Commands ━━━%c
  admin.debuglogin("user")          — Log in as any player
  admin.login.username              — Same (no quotes needed)
  admin.lookup("user")              — Full player profile
  admin.givecurrency("u", c, g, d)  — Give coins/gems/gold
  admin.setscore("user", n)         — Set score
  admin.setusername("old", "new")   — Rename player
  admin.setbio("user", "bio")       — Set bio
  admin.setrole("user", "admin")    — Set role
  admin.ban("user", hrs, "reason")  — Ban
  admin.unban("user")               — Unban
  admin.chatban("user")             — Chat-ban
  admin.kick("user")                — Kick from server
  admin.nuke(hrs, "reason")         — Ban all online
  admin.broadcast("msg", "title")   — Broadcast
  admin.triggerabuse("type", mins)  — Trigger abuse event
  admin.giveitem("u","type","id",q) — Give inventory item
  admin.wipeinventory("user")       — Wipe inventory
  admin.resetdaily("user")          — Reset daily rewards
  admin.resetstreak("user")         — Reset login streak
  admin.inspectinternet()           — Log all network traffic

%c━━━ Gameplay Hacks ━━━%c
  hacks.godmode()                   — God mode on/off
  hacks.setplayerhealth(500)        — Player HP
  hacks.setenemyhealth(10)          — Enemy HP
  hacks.setspeed(3)                 — Speed multiplier
  hacks.infiniteammo()              — Infinite ammo
  hacks.scoremult(5)                — Score multiplier
  hacks.noclip()                    — Walk through walls
  hacks.oneshot()                   — One-shot kills
  hacks.invisibility()              — Invisible to enemies
  hacks.superjump(5)                — Jump height
  hacks.freezeenemies()             — Freeze all enemies
  hacks.setdamage(10)               — Damage multiplier
  hacks.setenemyspeed(0.5)          — Enemy speed
  hacks.setgravity(0.5)             — Gravity
  hacks.setfirerate(5)              — Fire rate
  hacks.setsizeplayer(2)            — Player size
  hacks.setsizeenemy(3)             — Enemy size
  hacks.xray()                      — See through walls
  hacks.autoaim()                   — Auto-aim
  hacks.reset()                     — Clear all

%c━━━ Info & Debug ━━━%c
  info.whoami()                     — Current user info
  info.online()                     — Online players
  info.leaderboard(10)              — Top players
  info.ping()                       — Backend latency
  info.fps()                        — FPS counter
  info.serverstats()                — Server statistics
`,
    "font-size:16px;font-weight:bold;color:#ff6b00;",
    "",
    "font-weight:bold;color:#00d4ff;",
    "color:inherit;",
    "font-weight:bold;color:#ff4444;",
    "color:inherit;",
    "font-weight:bold;color:#44ff44;",
    "color:inherit;"
  );
};

// ─── Install all tools on window ────────────────────────────────────

export function installConsoleTools() {
  let trafficInspectorEnabled = false;
  const originalFetch = window.fetch.bind(window);
  const originalXhrOpen = XMLHttpRequest.prototype.open;
  const originalXhrSend = XMLHttpRequest.prototype.send;

  // admin.login.chill_guy → Proxy that auto-calls debuglogin
  const loginProxy = new Proxy(
    {},
    {
      get(_target, prop: string) {
        if (!requirePassword()) return "❌ Access denied";
        debuglogin(prop);
        return `Logging in as ${prop}...`;
      },
    }
  );

  (window as any).admin = {
    debuglogin: gated(debuglogin),
    login: loginProxy,
    lookup: gated(lookup),
    givecurrency: gated(givecurrency),
    setscore: gated(setscore),
    setusername: gated(setusername),
    setbio: gated(setbio),
    setrole: gated(setrole),
    ban: gated(ban),
    unban: gated(unban),
    chatban: gated(chatban),
    kick: gated(kick),
    nuke: gated(nuke),
    broadcast: gated(broadcast),
    triggerabuse: gated(triggerabuse),
    giveitem: gated(giveitem),
    wipeinventory: gated(wipeinventory),
    resetdaily: gated(resetdaily),
    resetstreak: gated(resetstreak),
    inspectinternet: gated(() => {
      if (trafficInspectorEnabled) {
        console.info("inspectinternet is already enabled.");
        return;
      }
      trafficInspectorEnabled = true;

      window.fetch = async (...args: Parameters<typeof fetch>) => {
        const [input, init] = args;
        const method = (init?.method || "GET").toUpperCase();
        const url =
          typeof input === "string"
            ? input
            : input instanceof Request
            ? input.url
            : input.toString();
        const startedAt = performance.now();
        try {
          const response = await originalFetch(...args);
          const elapsed = Math.round(performance.now() - startedAt);
          console.log("[fetch]", { method, url, status: response.status, ok: response.ok, timeMs: elapsed });
          return response;
        } catch (error) {
          const elapsed = Math.round(performance.now() - startedAt);
          console.log("[fetch][error]", { method, url, timeMs: elapsed, error });
          throw error;
        }
      };

      XMLHttpRequest.prototype.open = function (method: string, url: string | URL, ...rest: any[]) {
        (this as any).__inspect = { method: String(method).toUpperCase(), url: String(url), startedAt: 0 };
        return originalXhrOpen.call(this, method, url as string, ...rest);
      };

      XMLHttpRequest.prototype.send = function (...args: any[]) {
        const meta = (this as any).__inspect || {};
        meta.startedAt = performance.now();
        this.addEventListener("loadend", function () {
          const elapsed = Math.round(performance.now() - (meta.startedAt || performance.now()));
          console.log("[xhr]", { method: meta.method || "GET", url: meta.url, status: this.status, timeMs: elapsed });
        });
        return originalXhrSend.apply(this, args);
      };

      console.info("Network traffic inspection enabled.");
    }),
    help: gated(help),
  };

  (window as any).hacks = {
    godmode: gated(godmode),
    setplayerhealth: gated(setplayerhealth),
    setenemyhealth: gated(setenemyhealth),
    setspeed: gated(setspeed),
    infiniteammo: gated(infiniteammo),
    scoremult: gated(scoremult),
    noclip: gated(noclip),
    oneshot: gated(oneshot),
    invisibility: gated(invisibility),
    superjump: gated(superjump),
    freezeenemies: gated(freezeenemies),
    setdamage: gated(setdamage),
    setenemyspeed: gated(setenemyspeed),
    setgravity: gated(setgravity),
    setfirerate: gated(setfirerate),
    setsizeplayer: gated(setsizeplayer),
    setsizeenemy: gated(setsizeenemy),
    xray: gated(xray),
    autoaim: gated(autoaim),
    reset: gated(resetoverrides),
  };

  (window as any).info = {
    whoami: gated(whoami),
    online: gated(onlineplayers),
    leaderboard: gated(leaderboard),
    ping: gated(ping),
    fps: gated(fps),
    serverstats: gated(serverstats),
  };

  (window as any).yunusishereadmin = {
    login: gated(async () => {
      const accessToken = await requireAdminAuth();
      if (!accessToken) return;
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-impersonate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ targetUsername: "ADMINYUNUS" }),
        }
      );
      const data = await response.json();
      if (!response.ok) { console.error(data.error || "Admin login failed"); return; }
      const { error: otpError } = await supabase.auth.verifyOtp({
        token_hash: data.token_hash,
        type: "magiclink",
      });
      if (otpError) { console.error("Admin login failed:", otpError.message); return; }
      localStorage.removeItem("admin_impersonating");
      localStorage.removeItem("admin_impersonating_username");
      console.info("Logged in as ADMINYUNUS");
      window.location.href = "/";
    }),
  };

  // No welcome message — console stays silent

  return () => {
    window.fetch = originalFetch;
    XMLHttpRequest.prototype.open = originalXhrOpen;
    XMLHttpRequest.prototype.send = originalXhrSend;
    delete (window as any).admin;
    delete (window as any).hacks;
    delete (window as any).info;
    delete (window as any).yunusishereadmin;
  };
}
