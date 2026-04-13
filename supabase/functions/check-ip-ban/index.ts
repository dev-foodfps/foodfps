import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get the client's IP from headers
    const forwarded = req.headers.get("x-forwarded-for");
    const clientIP = forwarded ? forwarded.split(",")[0].trim() : req.headers.get("cf-connecting-ip") || "unknown";

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Record every incoming IP for owner review/ban workflows
    const userAgent = req.headers.get("user-agent") || null;
    const now = new Date().toISOString();
    const { data: existingLog } = await supabase
      .from("ip_access_logs")
      .select("id, request_count")
      .eq("ip_address", clientIP)
      .maybeSingle();

    if (existingLog?.id) {
      await supabase
        .from("ip_access_logs")
        .update({
          last_seen: now,
          last_user_agent: userAgent,
          request_count: (existingLog.request_count || 0) + 1,
        })
        .eq("id", existingLog.id);
    } else {
      await supabase
        .from("ip_access_logs")
        .insert({
          ip_address: clientIP,
          first_seen: now,
          last_seen: now,
          request_count: 1,
          last_user_agent: userAgent,
        });
    }

    // Check if this IP is banned
    const { data: ipBan } = await supabase
      .from("ip_bans")
      .select("*")
      .eq("ip_address", clientIP)
      .maybeSingle();

    if (ipBan) {
      // Check if it has an expiry and if it's still active
      if (ipBan.expires_at && new Date(ipBan.expires_at) < new Date()) {
        // Ban expired
        return new Response(
          JSON.stringify({ banned: false, ip: clientIP }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({ banned: true, reason: ipBan.reason || "Your IP has been banned.", ip: clientIP }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ banned: false, ip: clientIP }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("IP ban check error:", error);
    return new Response(
      JSON.stringify({ banned: false, error: "Check failed" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
