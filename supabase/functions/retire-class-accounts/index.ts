import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Content-Type": "application/json" };
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return new Response("Unavailable", { status: 503, headers });
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!token) return new Response("Unauthorized", { status: 401, headers });
  const admin = createClient(url, key);
  const { data: { user }, error } = await admin.auth.getUser(token);
  if (error || !user) return new Response("Unauthorized", { status: 401, headers });
  const { data: owner } = await admin.rpc("has_role", { _user_id: user.id, _role: "owner" });
  if (!owner) return new Response("Forbidden", { status: 403, headers });
  let retired = 0;
  for (let page = 1; ; page++) {
    const { data, error: listError } = await admin.auth.admin.listUsers({ page, perPage: 100 });
    if (listError) return new Response(JSON.stringify({ error: "Could not list accounts", retired }), { status: 500, headers });
    for (const account of data.users) {
      if (!account.email?.match(/_class_[a-z0-9]{6}@foodfps\.game$/i)) continue;
      const password = crypto.randomUUID() + crypto.randomUUID();
      const { error: updateError } = await admin.auth.admin.updateUserById(account.id, { password, ban_duration: "876000h" });
      if (updateError) return new Response(JSON.stringify({ error: "Could not retire a class account", retired }), { status: 500, headers });
      retired++;
    }
    if (data.users.length < 100) break;
  }
  return new Response(JSON.stringify({ retired }), { headers });
});