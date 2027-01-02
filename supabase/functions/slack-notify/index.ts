import { notificationMessage, sendDiscordNotification } from '../_shared/discordNotifications.ts';
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const THROTTLE_MS = 10 * 60 * 1000; // one post per user per 10 minutes

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const lovableKey = Deno.env.get("LOVABLE_API_KEY");
    const discordKey = Deno.env.get("DISCORD_API_KEY");
    if (!lovableKey || !discordKey) {
      // Discord not linked yet — succeed silently so gameplay is never affected.
      return new Response(JSON.stringify({ ok: true, skipped: "discord_not_configured" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify the caller is a real signed-in user.
    const authHeader = req.headers.get("authorization") || "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    // Preserve the existing per-user notification frequency.
    const { data: last, error: lastError } = await supabase
      .from("slack_join_log")
      .select("last_sent_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (lastError) throw new Error("Notification history unavailable");
    if (last?.last_sent_at && Date.now() - new Date(last.last_sent_at).getTime() < THROTTLE_MS) {
      return new Response(JSON.stringify({ ok: true, skipped: "throttled" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { count, error: countError } = await supabase.from("active_players")
      .select("user_id", { count: "exact", head: true })
      .gte("last_seen", new Date(Date.now() - 5 * 60 * 1000).toISOString());
    if (countError || count === null) throw new Error("Active player count unavailable");
    await sendDiscordNotification(notificationMessage('active-players', count), { lovableKey, discordKey });
    const { error: logError } = await supabase.from("slack_join_log")
      .upsert({ user_id: userId, last_sent_at: new Date().toISOString() });
    if (logError) throw new Error("Could not save Discord delivery status");

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("slack-notify error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
