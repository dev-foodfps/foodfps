import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SLACK_CHANNEL = "C0B3UERF4CX"; // #general
const THROTTLE_MS = 10 * 60 * 1000; // one post per user per 10 minutes

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const lovableKey = Deno.env.get("LOVABLE_API_KEY");
    const slackKey = Deno.env.get("SLACK_API_KEY");
    if (!lovableKey || !slackKey) {
      // Slack not linked yet — succeed silently so gameplay is never affected.
      return new Response(JSON.stringify({ ok: true, skipped: "slack_not_configured" }), {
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

    const body = await req.json().catch(() => ({}));
    const username = String(body?.username || userData.user.user_metadata?.username || "Someone").slice(0, 40);

    // Throttle: one Slack post per user per 10 minutes.
    const { data: last } = await supabase
      .from("slack_join_log")
      .select("last_sent_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (last?.last_sent_at && Date.now() - new Date(last.last_sent_at).getTime() < THROTTLE_MS) {
      return new Response(JSON.stringify({ ok: true, skipped: "throttled" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    await supabase
      .from("slack_join_log")
      .upsert({ user_id: userId, last_sent_at: new Date().toISOString() });

    // Post to Slack #general via the connector gateway.
    const res = await fetch("https://connector-gateway.lovable.dev/slack/api/chat.postMessage", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": slackKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        channel: SLACK_CHANNEL,
        text: `${username} joined the game`,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      console.error(`Slack post failed [${res.status}]: ${JSON.stringify(data)}`);
      return new Response(JSON.stringify({ error: "slack_post_failed", status: res.status, details: data }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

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
