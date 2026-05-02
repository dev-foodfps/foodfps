// Owner-only one-time setup: create 15 bot accounts.
// Idempotent: skips bots already in bot_accounts table.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const BOT_NAMES = [
  "FoodFighter01", "PizzaSniper", "BurgerKing99", "TacoTitan", "SushiSlayer",
  "RamenRider", "DonutDuelist", "WaffleWarrior", "NoodleNinja", "BaconBlaster",
  "CookieCrusher", "MochiMaster", "KebabKommando", "HotdogHero", "PancakePilot",
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Verify caller is an owner.
    const authHeader = req.headers.get("Authorization") || "";
    const userClient = createClient(url, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData } = await userClient.auth.getUser();
    if (!userData?.user) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: roles } = await userClient
      .from("user_roles").select("role").eq("user_id", userData.user.id);
    const isOwner = (roles || []).some((r: any) => r.role === "owner" || r.role === "admin");
    if (!isOwner) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(url, serviceKey);
    const created: string[] = [];
    const skipped: string[] = [];

    for (const name of BOT_NAMES) {
      const { data: existing } = await admin
        .from("bot_accounts").select("id").eq("username", name).maybeSingle();
      if (existing) { skipped.push(name); continue; }

      const email = `bot_${name.toLowerCase()}@foodfps.bot`;
      const password = crypto.randomUUID() + "Aa1!";
      const { data: newUser, error: createErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { username: name, is_bot: true },
      });
      if (createErr || !newUser?.user) {
        console.error("createUser failed", name, createErr);
        continue;
      }

      // Profile is created by handle_new_user trigger.
      // Ensure username matches (trigger uses metadata fallback already).
      await admin.from("profiles").update({ username: name, bio: "🤖 Always-on bot" })
        .eq("user_id", newUser.user.id);
      await admin.from("player_currencies").upsert({
        user_id: newUser.user.id, coins: 5000, gems: 100, gold: 10,
      } as any, { onConflict: "user_id" });
      await admin.from("bot_accounts").insert({
        user_id: newUser.user.id, username: name, is_active: true,
      });
      created.push(name);
    }

    return new Response(JSON.stringify({ created, skipped }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
