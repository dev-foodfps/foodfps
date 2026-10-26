// Cron'd weekly. Manages tournament lifecycle:
// - Ensures there's always an upcoming "open" weekly tournament (Sunday 18:00 UTC).
// - Only trusted server-verified kills are eligible to choose a winner,
//   marks tournament finished, sets winner fields. Wish DM is sent when the
//   user submits via the wish modal (handled client-side -> messages table).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Returns next Sunday 18:00 UTC strictly after `from`.
function nextWeeklyStart(from: Date): Date {
  const d = new Date(from);
  d.setUTCHours(18, 0, 0, 0);
  const day = d.getUTCDay(); // 0 = Sunday
  let add = (7 - day) % 7;
  if (add === 0 && d.getTime() <= from.getTime()) add = 7;
  d.setUTCDate(d.getUTCDate() + add);
  return d;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return new Response("Configuration unavailable", { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${serviceKey}`) {
    const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
    if (!token) return new Response("Unauthorized", { status: 401 });
    const authClient = createClient(url, serviceKey, { global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data: { user }, error } = await authClient.auth.getUser(token);
    if (error || !user) return new Response("Unauthorized", { status: 401 });
    const { data: owner } = await authClient.rpc("has_role", { _user_id: user.id, _role: "owner" });
    if (!owner) return new Response("Forbidden", { status: 403 });
  }
  const admin = createClient(url, serviceKey);

  try {
    const now = new Date();

    // 1) Finalize any tournaments whose ends_at has passed and are not finished
    const { data: due } = await admin.from("tournaments")
      .select("id").lte("ends_at", now.toISOString()).neq("status", "finished");
    for (const t of due || []) {
      const { data: parts } = await admin.from("tournament_participants")
        .select("user_id, username, verified_kills").eq("tournament_id", t.id).gt("verified_kills", 0)
        .order("verified_kills", { ascending: false }).order("joined_at", { ascending: true }).limit(1);
      const winner = parts?.[0];
      await admin.from("tournaments").update({
        status: "finished",
        winner_user_id: winner?.user_id ?? null,
        winner_username: winner?.username ?? null,
      }).eq("id", t.id);
    }

    // 2) Ensure there is an "open" upcoming tournament
    const { data: openOnes } = await admin.from("tournaments")
      .select("id, ends_at").eq("status", "open").gte("ends_at", now.toISOString());
    if (!openOnes || openOnes.length === 0) {
      const starts = nextWeeklyStart(now);
      const ends = new Date(starts.getTime() + 60 * 60 * 1000); // 1 hour window
      await admin.from("tournaments").insert({
        name: `Weekly Tournament — ${starts.toUTCString().slice(0, 16)}`,
        status: "open",
        starts_at: starts.toISOString(),
        ends_at: ends.toISOString(),
        max_players: 50,
      });
    }

    return new Response(JSON.stringify({ ok: true, finalized: (due || []).length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("tournament-runner err", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
