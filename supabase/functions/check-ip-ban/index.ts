import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const isIPv4 = (value: string) => {
  const parts = value.split(".");
  return parts.length === 4 && parts.every(part => /^\d{1,3}$/.test(part) && Number(part) <= 255);
};

const isIP = (value: string) => {
  if (isIPv4(value)) return true;
  try {
    return new URL(`http://[${value}]/`).hostname.length > 0;
  } catch {
    return false;
  }
};

export function validate_ip_header(req: Request, trustForwarded: boolean): { ip: string; trusted: boolean } {
  const direct = req.headers.get("cf-connecting-ip")?.trim() ?? "";
  const forwarded = req.headers.get("x-forwarded-for");
  const directIP = isIP(direct) ? direct : null;

  if (!trustForwarded || !forwarded) {
    if (forwarded && !trustForwarded) console.warn("Ignoring forwarded IP header because TRUST_FORWARDED_HEADERS is disabled");
    if (directIP) return { ip: directIP, trusted: true };
    if (direct) console.warn("Invalid direct connection IP header");
    return { ip: "unknown", trusted: false };
  }

  const chain = forwarded.split(",").map(ip => ip.trim());
  if (chain.length > 2) {
    console.warn("Untrusted forwarded IP chain contains more than two proxy hops");
    return { ip: directIP ?? "unknown", trusted: false };
  }
  if (chain.some(ip => !isIPv4(ip))) {
    console.warn("Invalid IPv4 address in forwarded IP header");
    return { ip: directIP ?? "unknown", trusted: false };
  }
  return { ip: chain[0]!, trusted: true };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const trustForwarded = Deno.env.get("TRUST_FORWARDED_HEADERS")?.toLowerCase() === "true";
    const { ip: clientIP, trusted } = validate_ip_header(req, trustForwarded);
    if (clientIP === "unknown") {
      return new Response(JSON.stringify({ error: "Unable to verify client IP", trusted }), {
        status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check if this IP is banned
    const { data: ipBan, error: banLookupError } = await supabase
      .from("ip_bans")
      .select("*")
      .eq("ip_address", clientIP)
      .maybeSingle();
    if (banLookupError) throw new Error("IP ban lookup failed");

    if (ipBan) {
      // Check if it has an expiry and if it's still active
      if (ipBan.expires_at && new Date(ipBan.expires_at) < new Date()) {
        // Ban expired
        return new Response(
          JSON.stringify({ banned: false, ip: clientIP, trusted }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({ banned: true, reason: ipBan.reason || "Your IP has been banned.", ip: clientIP, trusted }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ banned: false, ip: clientIP, trusted }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("IP ban check error:", error);
    return new Response(
      JSON.stringify({ error: "Check failed" }),
      { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
