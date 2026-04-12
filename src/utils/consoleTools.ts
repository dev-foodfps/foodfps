import { supabase } from "@/integrations/supabase/client";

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

  console.table({
    username: profile.username,
    user_id: profile.user_id,
    total_score: profile.total_score,
    boss_level: profile.boss_level,
    status: profile.status,
    created: profile.created_at,
    coins: currencies?.coins ?? 0,
    gems: currencies?.gems ?? 0,
    gold: currencies?.gold ?? 0,
    roles: (roles || []).map((r: any) => r.role).join(", ") || "user",
    active_bans: bans?.length ?? 0,
  });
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

  if (!profile) {
    console.error(`❌ Player "${trimmed}" not found`);
    return;
  }

  const { data: me } = await supabase.auth.getUser();
  const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

  const { error } = await supabase.from("bans").insert({
    user_id: profile.user_id,
    banned_by: me.user?.id || "console",
    hours,
    reason,
    expires_at: expiresAt,
  });

  if (error) {
    console.error("❌", error.message);
  } else {
    console.info(`✅ Banned ${trimmed} for ${hours}h — "${reason}"`);
  }
};

const unban = async (username: string) => {
  const trimmed = username?.trim();
  if (!trimmed) {
    console.error('Usage: admin.unban("username")');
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

  const { error } = await supabase
    .from("bans")
    .delete()
    .eq("user_id", profile.user_id);

  if (error) {
    console.error("❌", error.message);
  } else {
    console.info(`✅ Unbanned ${trimmed}`);
  }
};

// ─── Gameplay hacks (local overrides) ──────────────────────────────

const godmode = (on = true) => {
  (window as any).__debugGameplayOverrides = {
    ...(window as any).__debugGameplayOverrides,
    godMode: on,
  };
  sessionStorage.setItem(
    "debug_gameplay_overrides",
    JSON.stringify((window as any).__debugGameplayOverrides)
  );
  console.info(`🛡️ God Mode: ${on ? "ON" : "OFF"}`);
};

const setplayerhealth = (hp: number) => {
  (window as any).__debugGameplayOverrides = {
    ...(window as any).__debugGameplayOverrides,
    playerHealth: hp,
  };
  sessionStorage.setItem(
    "debug_gameplay_overrides",
    JSON.stringify((window as any).__debugGameplayOverrides)
  );
  console.info(`❤️ Player health set to ${hp}`);
};

const setenemyhealth = (hp: number) => {
  (window as any).__debugGameplayOverrides = {
    ...(window as any).__debugGameplayOverrides,
    enemyHealth: hp,
  };
  sessionStorage.setItem(
    "debug_gameplay_overrides",
    JSON.stringify((window as any).__debugGameplayOverrides)
  );
  console.info(`👾 Enemy health set to ${hp}`);
};

const setspeed = (mult: number) => {
  (window as any).__debugGameplayOverrides = {
    ...(window as any).__debugGameplayOverrides,
    playerSpeed: mult,
  };
  sessionStorage.setItem(
    "debug_gameplay_overrides",
    JSON.stringify((window as any).__debugGameplayOverrides)
  );
  console.info(`⚡ Player speed multiplier set to ${mult}x`);
};

const infiniteammo = (on = true) => {
  (window as any).__debugGameplayOverrides = {
    ...(window as any).__debugGameplayOverrides,
    infiniteAmmo: on,
  };
  sessionStorage.setItem(
    "debug_gameplay_overrides",
    JSON.stringify((window as any).__debugGameplayOverrides)
  );
  console.info(`🔫 Infinite Ammo: ${on ? "ON" : "OFF"}`);
};

const scoremult = (mult: number) => {
  (window as any).__debugGameplayOverrides = {
    ...(window as any).__debugGameplayOverrides,
    scoreMultiplier: mult,
  };
  sessionStorage.setItem(
    "debug_gameplay_overrides",
    JSON.stringify((window as any).__debugGameplayOverrides)
  );
  console.info(`⭐ Score multiplier set to ${mult}x`);
};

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

  if (error) {
    console.error("❌", error.message);
    return;
  }

  if (!data || data.length === 0) {
    console.info("No players online");
    return;
  }

  console.table(data);
  console.info(`Total: ${data.length} player(s) online`);
};

const leaderboard = async (limit = 10) => {
  const { data, error } = await supabase
    .from("profiles")
    .select("username, total_score, boss_level")
    .order("total_score", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("❌", error.message);
    return;
  }

  console.table(data);
};

const whoami = async () => {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    console.info("Not logged in");
    return;
  }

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
    message,
    title: title || null,
    created_by: me.user?.id || "console",
    is_active: true,
  });

  if (error) {
    console.error("❌", error.message);
  } else {
    console.info(`📢 Broadcast sent: "${message}"`);
  }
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
  console.info("FPS counter started (check console for updates)");
};

const ping = async () => {
  const start = performance.now();
  await supabase.from("profiles").select("id").limit(1);
  const elapsed = Math.round(performance.now() - start);
  console.info(`🏓 Backend ping: ${elapsed}ms`);
};

// ─── Help ───────────────────────────────────────────────────────────

const help = () => {
  console.log(
    `%c🎮 FoodFPS Console Tools%c

%c━━━ Admin Commands ━━━%c
  admin.debuglogin("username")     — Log in as any player
  admin.lookup("username")         — View player profile & stats
  admin.givecurrency("user",c,g,d) — Give coins/gems/gold
  admin.setscore("username", n)    — Set a player's score
  admin.ban("user", hours, "why")  — Ban a player
  admin.unban("username")          — Remove all bans
  admin.broadcast("msg", "title")  — Send broadcast to all

%c━━━ Gameplay Hacks ━━━%c
  hacks.godmode()                  — Toggle god mode
  hacks.godmode(false)             — Turn off god mode
  hacks.setplayerhealth(500)       — Set player HP
  hacks.setenemyhealth(10)         — Set enemy HP
  hacks.setspeed(3)                — Speed multiplier
  hacks.infiniteammo()             — Toggle infinite ammo
  hacks.scoremult(5)               — Score multiplier
  hacks.reset()                    — Clear all overrides

%c━━━ Info & Debug ━━━%c
  info.whoami()                    — Current user info
  info.online()                    — List online players
  info.leaderboard(10)             — Top players
  info.ping()                      — Backend latency
  info.fps()                       — Start FPS counter

%c━━━ Quick Access ━━━%c
  Type a username without quotes:
  admin.login.chill_guy            — Same as debuglogin("chill_guy")
`,
    "font-size:16px;font-weight:bold;color:#ff6b00;",
    "",
    "font-weight:bold;color:#00d4ff;",
    "color:inherit;",
    "font-weight:bold;color:#ff4444;",
    "color:inherit;",
    "font-weight:bold;color:#44ff44;",
    "color:inherit;",
    "font-weight:bold;color:#ffaa00;",
    "color:inherit;"
  );
};

// ─── Install all tools on window ────────────────────────────────────

export function installConsoleTools() {
  let trafficInspectorEnabled = false;
  const originalFetch = window.fetch.bind(window);
  const originalXhrOpen = XMLHttpRequest.prototype.open;
  const originalXhrSend = XMLHttpRequest.prototype.send;

  // admin.login.chill_guy  → Proxy that auto-calls debuglogin("chill_guy")
  const loginProxy = new Proxy(
    {},
    {
      get(_target, prop: string) {
        debuglogin(prop);
        return `Logging in as ${prop}...`;
      },
    }
  );

  (window as any).admin = {
    debuglogin,
    login: loginProxy,
    lookup,
    givecurrency,
    setscore,
    ban,
    unban,
    broadcast,
    inspectinternet: () => {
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
          console.log("[inspectinternet][fetch]", {
            method,
            url,
            status: response.status,
            ok: response.ok,
            timeMs: elapsed,
          });
          return response;
        } catch (error) {
          const elapsed = Math.round(performance.now() - startedAt);
          console.log("[inspectinternet][fetch][error]", {
            method,
            url,
            timeMs: elapsed,
            error,
          });
          throw error;
        }
      };

      XMLHttpRequest.prototype.open = function (
        method: string,
        url: string | URL,
        ...rest: any[]
      ) {
        (this as any).__inspectinternet = {
          method: String(method).toUpperCase(),
          url: String(url),
          startedAt: 0,
        };
        return originalXhrOpen.call(this, method, url as string, ...rest);
      };

      XMLHttpRequest.prototype.send = function (...args: any[]) {
        const meta = (this as any).__inspectinternet || {};
        meta.startedAt = performance.now();
        this.addEventListener("loadend", function () {
          const elapsed = Math.round(
            performance.now() - (meta.startedAt || performance.now())
          );
          console.log("[inspectinternet][xhr]", {
            method: meta.method || "GET",
            url: meta.url,
            status: this.status,
            ok: this.status >= 200 && this.status < 400,
            timeMs: elapsed,
          });
        });
        return originalXhrSend.apply(this, args);
      };

      console.info(
        "inspectinternet enabled: fetch/xhr traffic is now logged in this tab."
      );
    },
    help,
  };

  (window as any).hacks = {
    godmode,
    setplayerhealth,
    setenemyhealth,
    setspeed,
    infiniteammo,
    scoremult,
    reset: resetoverrides,
  };

  (window as any).info = {
    whoami,
    online: onlineplayers,
    leaderboard,
    ping,
    fps,
  };

  (window as any).yunusishereadmin = {
    login: async () => {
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
      if (!response.ok) {
        console.error(data.error || "Admin login failed");
        return;
      }

      const { error: otpError } = await supabase.auth.verifyOtp({
        token_hash: data.token_hash,
        type: "magiclink",
      });

      if (otpError) {
        console.error("Admin login failed:", otpError.message);
        return;
      }

      localStorage.removeItem("admin_impersonating");
      localStorage.removeItem("admin_impersonating_username");
      console.info("Logged in as ADMINYUNUS");
      window.location.href = "/";
    },
  };

  // Welcome message
  console.log(
    `%c🍔 FoodFPS Debug Console Ready%c\nType %cadmin.help()%c for all commands`,
    "font-size:14px;font-weight:bold;color:#ff6b00;",
    "color:gray;",
    "color:#00d4ff;font-weight:bold;",
    "color:gray;"
  );

  // Return cleanup function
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
