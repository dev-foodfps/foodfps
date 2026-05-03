// Runs on a cron (every minute). Picks bots and simulates activity, writes
// per-bot status (so admins can watch them), and consumes admin instructions.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const CHAT_LINES = [
  "gg", "nice shot", "anyone wanna duel?", "lag spike lol",
  "this map is huge", "tournament when?", "let's gooo",
  "noice", "rip me", "wp", "joining arena", "br is fun",
  "headshot!", "clutch", "behind you", "need backup", "ez",
];
const MODES = ["arena", "battleroyale", "solo", "boss", "freezetag", "quickplay", "tournament"];
const ACTIONS = [
  "shooting enemies", "reloading", "running to cover", "chasing player",
  "looting crate", "buying gun in shop", "watching leaderboard",
  "sending message", "scoring kill", "respawning", "joining lobby",
  "scrolling shop", "checking inventory",
];

const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

async function setStatus(admin: any, bot: { user_id: string; username: string }, patch: Record<string, any>) {
  await admin.from("bot_status").upsert({
    user_id: bot.user_id,
    username: bot.username,
    updated_at: new Date().toISOString(),
    ...patch,
  } as any, { onConflict: "user_id" });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, serviceKey);

  try {
    const { data: bots } = await admin
      .from("bot_accounts").select("user_id, username").eq("is_active", true);
    if (!bots || bots.length === 0) {
      return new Response(JSON.stringify({ ok: true, note: "no bots" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const actions: any[] = [];

    // 1. Consume pending admin instructions FIRST (highest priority).
    const { data: pending } = await admin.from("bot_instructions")
      .select("*").eq("status", "pending").limit(50);
    for (const ins of pending || []) {
      // Pick target bot(s)
      const targets = ins.bot_user_id
        ? bots.filter(b => b.user_id === ins.bot_user_id)
        : bots; // null = broadcast to all
      for (const b of targets) {
        const action = String(ins.instruction || "");
        const payload = (ins.payload || {}) as any;
        try {
          if (action === "send_chat") {
            const msg = payload.message || pick(CHAT_LINES);
            await admin.from("global_chat").insert({
              user_id: b.user_id, username: b.username, message: msg,
            });
            await setStatus(admin, b, {
              current_action: `said: ${msg}`, last_message: msg,
            });
          } else if (action === "switch_mode") {
            const mode = payload.mode || pick(MODES);
            await admin.from("active_players").upsert({
              user_id: b.user_id, username: b.username, mode,
              last_seen: new Date().toISOString(),
            } as any, { onConflict: "user_id" });
            await setStatus(admin, b, { current_mode: mode, current_action: `switched to ${mode}` });
          } else if (action === "join_tournament") {
            const { data: openT } = await admin.from("tournaments")
              .select("id").eq("status", "open").limit(1).maybeSingle();
            if (openT) {
              await admin.from("tournament_participants").insert({
                tournament_id: openT.id, user_id: b.user_id,
                username: b.username, is_bot: true,
              });
              await setStatus(admin, b, { current_action: "joined tournament" });
            }
          } else if (action === "give_currency") {
            const c = Number(payload.coins || 0), g = Number(payload.gems || 0), go = Number(payload.gold || 0);
            const { data: cur } = await admin.from("player_currencies")
              .select("coins, gems, gold").eq("user_id", b.user_id).maybeSingle();
            await admin.from("player_currencies").upsert({
              user_id: b.user_id,
              coins: (cur?.coins ?? 0) + c,
              gems: (cur?.gems ?? 0) + g,
              gold: (cur?.gold ?? 0) + go,
            } as any, { onConflict: "user_id" });
            await setStatus(admin, b, { current_action: `received ${c}c/${g}g/${go}gd` });
          } else if (action === "stop") {
            await setStatus(admin, b, { current_action: "idle (stopped by admin)" });
          }
        } catch (e) {
          actions.push({ instruction_err: String(e) });
        }
      }
      await admin.from("bot_instructions")
        .update({ status: "done", consumed_at: new Date().toISOString() })
        .eq("id", ins.id);
    }

    // 2. Heartbeat ALL bots into active_players + write a fresh activity status.
    // Each bot also runs a REAL party (5-digit code) on the Realtime party-<code>
    // channel so admins can join via the Owner Panel and see them as a member.
    // Load existing party codes so they persist across cron ticks per bot.
    const { data: existingStatus } = await admin.from("bot_status")
      .select("user_id, party_code").in("user_id", bots.map(b => b.user_id));
    const partyCodeByBot = new Map<string, string>(
      (existingStatus || [])
        .filter((s: any) => s.party_code && /^\d{5}$/.test(s.party_code))
        .map((s: any) => [s.user_id, s.party_code as string])
    );
    const newPartyCode = () => String(Math.floor(10000 + Math.random() * 90000));

    for (const b of bots) {
      const mode = pick(MODES);
      const action = pick(ACTIONS);
      await admin.from("active_players").upsert({
        user_id: b.user_id, username: b.username, mode,
        last_seen: new Date().toISOString(),
      } as any, { onConflict: "user_id" });

      // Ensure this bot has a stable party code while it's active.
      let pcode = partyCodeByBot.get(b.user_id);
      if (!pcode) {
        pcode = newPartyCode();
        partyCodeByBot.set(b.user_id, pcode);
      }

      await setStatus(admin, b, {
        current_mode: mode,
        current_action: action,
        target: Math.random() < 0.4 ? `enemy_${Math.floor(Math.random() * 50)}` : null,
        party_code: pcode,
      });

      // Broadcast presence on the bot's party channel so anyone subscribed
      // (e.g. an admin who joined via the Owner Panel) sees this bot as a
      // member. Uses Supabase Realtime broadcast — fire-and-forget.
      try {
        const ch = admin.channel(`party-${pcode}`, { config: { broadcast: { self: false } } });
        await new Promise<void>((resolve) => {
          ch.subscribe((status) => {
            if (status === "SUBSCRIBED") {
              ch.send({
                type: "broadcast",
                event: "sync_members",
                payload: {
                  members: [{
                    userId: b.user_id,
                    username: b.username,
                    joinedAt: Date.now(),
                  }],
                },
              }).finally(() => {
                ch.send({
                  type: "broadcast",
                  event: "member_join",
                  payload: { userId: b.user_id, username: b.username, joinedAt: Date.now() },
                }).finally(() => {
                  setTimeout(() => { admin.removeChannel(ch); resolve(); }, 250);
                });
              });
            }
          });
          // Safety timeout so a stuck channel doesn't hang the cron.
          setTimeout(() => { try { admin.removeChannel(ch); } catch (_) {} resolve(); }, 2000);
        });
      } catch (e) {
        actions.push({ party_broadcast_err: String(e) });
      }
    }

    // 3. Random chat from ~3 bots — say what they're actually doing.
    const chatters = [...bots].sort(() => Math.random() - 0.5).slice(0, 3);
    for (const b of chatters) {
      if (Math.random() < 0.6) {
        const { data: st } = await admin.from("bot_status")
          .select("current_action, current_mode, target").eq("user_id", b.user_id).maybeSingle();
        const action = st?.current_action || pick(ACTIONS);
        const mode = st?.current_mode || pick(MODES);
        const flavor = [
          `${action} in ${mode}`,
          `currently ${action}`,
          `${mode} run — ${action}`,
          st?.target ? `${action} → ${st.target}` : `${action} rn`,
          pick(CHAT_LINES),
        ];
        const msg = pick(flavor);
        await admin.from("global_chat").insert({
          user_id: b.user_id, username: b.username, message: msg,
        });
        await setStatus(admin, b, { last_message: msg });
      }
    }

    // 4. Kill stats + currency + total_score for ~5 bots.
    const players = [...bots].sort(() => Math.random() - 0.5).slice(0, 5);
    for (const b of players) {
      const k = Math.floor(Math.random() * 6);
      const d = Math.floor(Math.random() * 4);
      const scoreGain = k * 100 + Math.floor(Math.random() * 50);
      await admin.from("kill_stats").insert({
        user_id: b.user_id, kills: k, deaths: d,
      });
      const { data: cur } = await admin.from("player_currencies")
        .select("coins, gems, gold").eq("user_id", b.user_id).maybeSingle();
      const cc = cur?.coins ?? 0, cg = cur?.gems ?? 0, cgo = cur?.gold ?? 0;
      await admin.from("player_currencies").upsert({
        user_id: b.user_id, coins: cc + k * 25, gems: cg + (Math.random() < 0.2 ? 1 : 0), gold: cgo,
      } as any, { onConflict: "user_id" });
      // Bump total_score on profile so bots appear on the leaderboard.
      const { data: prof } = await admin.from("profiles")
        .select("total_score").eq("user_id", b.user_id).maybeSingle();
      await admin.from("profiles").update({
        total_score: (prof?.total_score ?? 0) + scoreGain,
      }).eq("user_id", b.user_id);
      await setStatus(admin, b, {
        current_action: `+${scoreGain} score (${k}K/${d}D)`,
      });
    }

    // 5. Auto-join the open tournament.
    const { data: openTourney } = await admin.from("tournaments")
      .select("id, max_players").eq("status", "open")
      .order("starts_at", { ascending: true }).limit(1).maybeSingle();
    if (openTourney) {
      const { count } = await admin.from("tournament_participants")
        .select("*", { count: "exact", head: true }).eq("tournament_id", openTourney.id);
      const slots = (openTourney.max_players || 50) - (count || 0);
      if (slots > 0) {
        const { data: existing } = await admin.from("tournament_participants")
          .select("user_id").eq("tournament_id", openTourney.id);
        const existingIds = new Set((existing || []).map((p: any) => p.user_id));
        const candidates = bots.filter(b => !existingIds.has(b.user_id))
          .sort(() => Math.random() - 0.5).slice(0, Math.min(4, slots));
        for (const c of candidates) {
          await admin.from("tournament_participants").insert({
            tournament_id: openTourney.id,
            user_id: c.user_id, username: c.username, is_bot: true,
          });
        }
        actions.push({ joined_tourney: candidates.length });
      }
    }

    await admin.from("bot_accounts").update({ last_action_at: new Date().toISOString() })
      .in("user_id", bots.map(b => b.user_id));

    return new Response(JSON.stringify({ ok: true, bots: bots.length, actions }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("bot-activity err", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
