// Runs on a cron (every minute). Picks a few bots and simulates activity:
// - global_chat message (rare)
// - active_players heartbeat
// - kill_stats increment
// - currency increment
// - join open tournament
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const CHAT_LINES = [
  "gg", "nice shot", "anyone wanna duel?", "lag spike lol",
  "this map is huge", "tournament when?", "let's gooo",
  "noice", "rip me", "wp", "joining arena", "br is fun",
];
const MODES = ["arena", "battleroyale", "solo", "boss", "freezetag", "quickplay"];

const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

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

    // Heartbeat ALL bots into active_players (so they appear online 24/7).
    for (const b of bots) {
      const { error } = await admin.from("active_players").upsert({
        user_id: b.user_id, username: b.username,
        mode: pick(MODES), last_seen: new Date().toISOString(),
      } as any, { onConflict: "user_id" });
      if (error) actions.push({ heartbeat_err: error.message });
    }

    // Pick ~3 random bots for chat
    const chatters = [...bots].sort(() => Math.random() - 0.5).slice(0, 3);
    for (const b of chatters) {
      if (Math.random() < 0.4) {
        await admin.from("global_chat").insert({
          user_id: b.user_id, username: b.username, message: pick(CHAT_LINES),
        });
      }
    }

    // Pick ~5 random bots for kill_stats + currency increment
    const players = [...bots].sort(() => Math.random() - 0.5).slice(0, 5);
    for (const b of players) {
      const k = Math.floor(Math.random() * 6);
      const d = Math.floor(Math.random() * 4);
      await admin.from("kill_stats").insert({
        user_id: b.user_id, kills: k, deaths: d,
      });
      // Currency
      const { data: cur } = await admin.from("player_currencies")
        .select("coins, gems, gold").eq("user_id", b.user_id).maybeSingle();
      const cc = cur?.coins ?? 0, cg = cur?.gems ?? 0, cgo = cur?.gold ?? 0;
      await admin.from("player_currencies").upsert({
        user_id: b.user_id, coins: cc + k * 25, gems: cg + (Math.random() < 0.2 ? 1 : 0), gold: cgo,
      } as any, { onConflict: "user_id" });
    }

    // Auto-join the open tournament
    const { data: openTourney } = await admin.from("tournaments")
      .select("id, max_players").eq("status", "open")
      .order("starts_at", { ascending: true }).limit(1).maybeSingle();
    if (openTourney) {
      const { count } = await admin.from("tournament_participants")
        .select("*", { count: "exact", head: true }).eq("tournament_id", openTourney.id);
      const slots = (openTourney.max_players || 50) - (count || 0);
      if (slots > 0) {
        // Pick up to 4 not-yet-joined bots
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

    // Update last_action_at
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
