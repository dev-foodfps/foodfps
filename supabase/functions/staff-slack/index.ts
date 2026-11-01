import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
// Staff Talk may only read and post in #general.
const SLACK_CHANNEL = "C0B3UERF4CX";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/slack/api";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const lovableKey = Deno.env.get("LOVABLE_API_KEY");
    const slackKey = Deno.env.get("SLACK_API_KEY");
    if (!lovableKey || !slackKey) return json({ error: "slack_not_configured" }, 503);

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "unauthorized" }, 401);
    const { data: u, error: ue } = await supabase.auth.getUser(token);
    if (ue || !u?.user) return json({ error: "unauthorized" }, 401);
    const { data: isStaff } = await supabase.rpc("has_any_role", {
      _user_id: u.user.id, _roles: ["moderator", "teacher", "admin", "owner"],
    });
    if (isStaff !== true) return json({ error: "forbidden" }, 403);

    const slack = async (method: string, body: Record<string, unknown>) => {
      const res = await fetch(`${GATEWAY_URL}/${method}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": slackKey, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const text = await res.text();
      let data: any = {};
      try { data = JSON.parse(text); } catch { /* non-JSON */ }
      if (!res.ok || !data.ok) throw new Error(`${method} [${res.status}]: ${data.error ?? text.slice(0, 200)}`);
      return data;
    };

    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    if (action === "list") {
      const hist = await slack("conversations.history", { channel: SLACK_CHANNEL, limit: 50 });
      const names: Record<string, string> = {};
      const ids = [...new Set((hist.messages || []).map((m: any) => m.user).filter(Boolean))] as string[];
      await Promise.all(ids.map(async (id) => {
        try {
          const info = await slack("users.info", { user: id });
          const p = info.user;
          names[id] = p?.profile?.display_name || p?.real_name || p?.name || id;
        } catch { names[id] = `unknown user (${id})`; }
      }));
      const messages = (hist.messages || [])
        .filter((m: any) => !m.subtype || m.subtype === "bot_message")
        .map((m: any) => ({
          ts: m.ts,
          author: m.user ? names[m.user] : (m.username || m.bot_profile?.name || "Bot"),
          text: String(m.text || "").replace(/<@([A-Z0-9]+)>/g, (_: string, id: string) => `@${names[id] ?? id}`)
            .replace(/<#[A-Z0-9]+\|([^>]+)>/g, (_: string, n: string) => `#${n}`),
        }))
        .reverse();
      return json({ ok: true, channel: "general", messages });
    }

    if (action === "send") {
      const msg = String(body?.message ?? "").trim().slice(0, 1000);
      if (!msg) return json({ error: "empty_message" }, 400);
      const { data: prof } = await supabase.from("profiles").select("username").eq("user_id", u.user.id).maybeSingle();
      const username = String(prof?.username || "Staff").slice(0, 40);
      await slack("chat.postMessage", { channel: SLACK_CHANNEL, text: `${msg}\n— sent by ${username}` });
      return json({ ok: true });
    }

    return json({ error: "invalid_action" }, 400);
  } catch (err) {
    console.error("staff-slack error:", err);
    return json({ error: String(err instanceof Error ? err.message : err) }, 502);
  }
});
