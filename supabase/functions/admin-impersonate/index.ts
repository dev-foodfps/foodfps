import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { adminEmail, adminPassword, adminUsername, targetUsername } = await req.json();

    if (!targetUsername) {
      return new Response(
        JSON.stringify({ error: "Missing target username" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const debugAdminUsername = Deno.env.get("DEBUG_ADMIN_USERNAME");
    const debugAdminPassword = Deno.env.get("DEBUG_ADMIN_PASSWORD");

    // Check admin/owner role using service role client
    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const anonClient = createClient(supabaseUrl, anonKey);
    let adminUserId: string | null = null;

    const authHeader = req.headers.get("authorization") ?? req.headers.get("Authorization");
    const bearerToken = authHeader?.replace(/^Bearer\s+/i, "").trim();

    if (bearerToken) {
      const { data: userData, error: tokenUserError } = await adminClient.auth.getUser(bearerToken);
      if (tokenUserError || !userData.user) {
        return new Response(
          JSON.stringify({ error: "Invalid admin session token" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      adminUserId = userData.user.id;
    } else if (adminUsername && adminPassword) {
      if (!debugAdminUsername || !debugAdminPassword) {
        return new Response(
          JSON.stringify({ error: "Debug admin credentials are not configured" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (adminUsername !== debugAdminUsername || adminPassword !== debugAdminPassword) {
        return new Response(
          JSON.stringify({ error: "Invalid admin username or password" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: adminProfile } = await adminClient
        .from("profiles")
        .select("user_id")
        .ilike("username", adminUsername)
        .maybeSingle();

      if (!adminProfile?.user_id) {
        return new Response(
          JSON.stringify({ error: "Admin account not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      adminUserId = adminProfile.user_id;
    } else {
      if (!adminEmail || !adminPassword) {
        return new Response(
          JSON.stringify({ error: "Missing admin credentials" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: authData, error: authError } = await anonClient.auth.signInWithPassword({
        email: adminEmail,
        password: adminPassword,
      });

      if (authError || !authData.user) {
        return new Response(
          JSON.stringify({ error: "Invalid admin credentials" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      adminUserId = authData.user.id;
    }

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

    // Find target user by username
    const { data: targetProfile } = await adminClient
      .from("profiles")
      .select("user_id, username")
      .ilike("username", targetUsername)
      .maybeSingle();

    if (!targetProfile) {
      return new Response(
        JSON.stringify({ error: "Target user not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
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
