import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { isProtectedImpersonationTarget } from "../_shared/impersonationPolicy.ts";
const Body = z.object({ targetUsername: z.string().trim().min(1).max(100) });

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: "Missing target username" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { targetUsername } = parsed.data;
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) throw new Error("Impersonation unavailable");

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Authenticate the caller via Bearer token
    const authHeader = req.headers.get("authorization") ?? req.headers.get("Authorization");
    const bearerToken = authHeader?.replace(/^Bearer\s+/i, "").trim();

    if (!bearerToken) {
      return new Response(
        JSON.stringify({ error: "Missing authorization token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: userData, error: tokenUserError } = await adminClient.auth.getUser(bearerToken);
    if (tokenUserError || !userData.user) {
      return new Response(
        JSON.stringify({ error: "Invalid admin session token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const adminUserId = userData.user.id;

    // Check admin/owner role
    const { data: roles } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", adminUserId)
      .in("role", ["admin", "owner"]);

    if (!roles || roles.length === 0) {
      return new Response(
        JSON.stringify({ error: "You are not an admin or owner" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (isProtectedImpersonationTarget(targetUsername)) {
      return new Response(JSON.stringify({ error: "The ADMIN account cannot be impersonated" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Find target user by username
    const { data: targetProfile } = await adminClient
      .from("profiles")
      .select("user_id, username")
      .ilike("username", targetUsername.replace(/[\\%_]/g, "\\$&"))
      .maybeSingle();

    if (!targetProfile) {
      return new Response(
        JSON.stringify({ error: "Target user not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Enforce again on the saved account before retrieving auth data or issuing a token.
    if (isProtectedImpersonationTarget(targetProfile.username, targetProfile.user_id)) {
      return new Response(JSON.stringify({ error: "The ADMIN account cannot be impersonated" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Get target user's email
    const { data: targetUser, error: getUserError } = await adminClient.auth.admin.getUserById(
      targetProfile.user_id
    );

    if (getUserError || !targetUser?.user?.email) {
      return new Response(
        JSON.stringify({ error: "Could not retrieve target user auth data" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Generate a magic link for the target user
    const { data: linkData, error: linkError } = await adminClient.auth.admin.generateLink({
      type: "magiclink",
      email: targetUser.user.email,
    });

    if (linkError || !linkData) {
      console.error("Generate link error:", linkError);
      return new Response(
        JSON.stringify({ error: "Failed to generate login link" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        token_hash: linkData.properties?.hashed_token,
        email: targetUser.user.email,
        username: targetProfile.username,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("Impersonation error:", error);
    return new Response(
      JSON.stringify({ error: (error as Error).message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
