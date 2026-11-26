// Routes session recordings and AI manager logs to the secondary database.
// The secondary service key never leaves the server. If the secondary database
// is not configured, everything falls back to the main database so nothing breaks.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const MIGRATE_BATCH = 25;
const MIGRATE_TIME_BUDGET_MS = 25_000;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const main = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const secUrl = Deno.env.get("SECONDARY_SUPABASE_URL");
    const secKey = Deno.env.get("SECONDARY_SUPABASE_SERVICE_KEY");
    const secondaryConfigured = !!(secUrl && secKey);
    const store = secondaryConfigured ? createClient(secUrl!, secKey!) : main;

    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ error: "Missing authorization token" }, 401);
    const { data: userData, error: userErr } = await main.auth.getUser(token);
    if (userErr || !userData.user) return json({ error: "Invalid session" }, 401);
    const userId = userData.user.id;

    const { data: roleRows } = await main.from("user_roles").select("role").eq("user_id", userId);
    const roles = new Set((roleRows ?? []).map((r: { role: string }) => r.role));
    const isOwner = roles.has("owner");
    const isAdmin = isOwner || roles.has("admin");

    const body = await req.json().catch(() => ({}));
    const action = body?.action as string;

    switch (action) {
      case "status":
        if (!isAdmin) return json({ error: "Forbidden" }, 403);
        return json({ secondaryConfigured });

      // Session recordings always live in the main database. Older rows that were
      // sent to the secondary database are still listed, played and deleted from there.
      case "record_session": {
        // Owners are never recorded.
        if (isOwner) return json({ ok: true, skipped: "owner" });
        const r = body.recording ?? {};
        if (!Array.isArray(r.recording_data)) return json({ error: "Invalid recording" }, 400);
        const { error } = await main.from("session_recordings").insert({
          user_id: userId, // always taken from the verified session, never from the client
          username: String(r.username ?? "").slice(0, 100),
          recording_data: r.recording_data,
          page_url: r.page_url ? String(r.page_url).slice(0, 500) : null,
          duration_seconds: Number(r.duration_seconds) || 0,
          file_size: Number(r.file_size) || 0,
          match_id: typeof r.match_id === "string" && /^[0-9a-f-]{36}$/i.test(r.match_id) ? r.match_id : null,
          game_mode: r.game_mode ? String(r.game_mode).slice(0, 50) : null,
        });
        if (error) return json({ error: error.message }, 500);
        return json({ ok: true });
      }

      case "list_recordings": {
        if (!isOwner) return json({ error: "Forbidden" }, 403);
        // Metadata only — the event data is fetched one recording at a time (get_recording),
        // otherwise 30 large recordings exceed the function's memory limit.
        const search = String(body.username ?? "").trim().replace(/[%_]/g, "");
        const list = async (client: typeof main, source: string) => {
          let q = client.from("session_recordings")
            .select("id, user_id, username, page_url, duration_seconds, file_size, created_at")
            .order("created_at", { ascending: false }).limit(50);
          if (search) q = q.ilike("username", `%${search}%`);
          const { data, error } = await q;
          return { rows: (data ?? []).map((r: Record<string, unknown>) => ({ ...r, source })), error };
        };
        const primary = await list(main, "main");
        if (primary.error) return json({ error: primary.error.message }, 500);
        let rows = primary.rows;
        if (secondaryConfigured) {
          const sec = await list(store, "secondary");
          if (!sec.error) rows = rows.concat(sec.rows);
        }
        rows.sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));
        return json({ recordings: rows.slice(0, 50) });
      }

      case "get_recording": {
        if (!isOwner) return json({ error: "Forbidden" }, 403);
        const client = body.source === "secondary" && secondaryConfigured ? store : main;
        const { data, error } = await client.from("session_recordings").select("recording_data").eq("id", String(body.id)).maybeSingle();
        if (error) return json({ error: error.message }, 500);
        if (!data) return json({ error: "Recording not found" }, 404);
        return json({ recording_data: data.recording_data });
      }

      case "delete_recording": {
        if (!isAdmin) return json({ error: "Forbidden" }, 403);
        const { error } = await main.from("session_recordings").delete().eq("id", String(body.id));
        if (error) return json({ error: error.message }, 500);
        if (secondaryConfigured) await store.from("session_recordings").delete().eq("id", String(body.id));
        return json({ ok: true });
      }

      case "cleanup_recordings": {
        if (!isAdmin) return json({ error: "Forbidden" }, 403);
        // Recordings are kept for 1 month (30 days).
        const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
        const { error } = await main.from("session_recordings").delete().lt("created_at", cutoff);
        if (error) return json({ error: error.message }, 500);
        if (secondaryConfigured) await store.from("session_recordings").delete().lt("created_at", cutoff);
        return json({ ok: true });
      }

      case "ai_log_insert": {
        if (!isOwner) return json({ error: "Forbidden" }, 403);
        const { error } = await store.from("ai_manager_log").insert({
          owner_id: userId,
          command: String(body.command ?? ""),
          response: body.response == null ? null : String(body.response),
        });
        if (error) return json({ error: error.message }, 500);
        return json({ ok: true });
      }

      case "ai_log_list": {
        if (!isOwner) return json({ error: "Forbidden" }, 403);
        const { data, error } = await store
          .from("ai_manager_log")
          .select("id, command, response, created_at")
          .order("created_at", { ascending: false })
          .limit(50);
        if (error) return json({ error: error.message }, 500);
        return json({ logs: data ?? [] });
      }

      case "migrate": {
        // Copies rows main -> secondary one row at a time (upsert by id, so
        // re-running is safe), then deletes each row from main only after its
        // copy succeeded. Row bodies are streamed straight from the main REST
        // API into the secondary REST API without being parsed, so even very
        // large recordings (40MB+) never have to fit in the function's memory.
        if (!isOwner) return json({ error: "Forbidden" }, 403);
        if (!secondaryConfigured) return json({ error: "Secondary database is not configured" }, 400);
        const mainUrl = Deno.env.get("SUPABASE_URL")!;
        const mainKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const headersFor = (key: string): Record<string, string> => {
          const h: Record<string, string> = { apikey: key };
          if (key.startsWith("eyJ")) h.Authorization = `Bearer ${key}`;
          return h;
        };
        const started = Date.now();
        const moved: Record<string, number> = { session_recordings: 0, ai_manager_log: 0 };
        for (const table of ["ai_manager_log"]) {
          while (Date.now() - started < MIGRATE_TIME_BUDGET_MS) {
            const { data: idRows, error: idErr } = await main
              .from(table).select("id").order("created_at", { ascending: true }).limit(MIGRATE_BATCH);
            if (idErr) return json({ error: `${table} read: ${idErr.message}`, moved }, 500);
            if (!idRows || idRows.length === 0) break;
            for (const { id } of idRows as { id: string }[]) {
              if (Date.now() - started >= MIGRATE_TIME_BUDGET_MS) break;
              const src = await fetch(
                `${mainUrl}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}&select=*`,
                { headers: { ...headersFor(mainKey), Accept: "application/json" } },
              );
              if (!src.ok || !src.body) {
                return json({ error: `${table} read: ${src.status} ${await src.text()}`, moved }, 500);
              }
              const dst = await fetch(`${secUrl}/rest/v1/${table}?on_conflict=id`, {
                method: "POST",
                headers: {
                  ...headersFor(secKey!),
                  "Content-Type": "application/json",
                  Prefer: "resolution=merge-duplicates,return=minimal",
                },
                body: src.body,
                // @ts-ignore - required by Deno for streaming request bodies
                duplex: "half",
              });
              if (!dst.ok) {
                return json({ error: `${table} write: ${dst.status} ${await dst.text()}`, moved }, 500);
              }
              await dst.body?.cancel();
              const { error: delErr } = await main.from(table).delete().eq("id", id);
              if (delErr) return json({ error: `${table} delete: ${delErr.message}`, moved }, 500);
              moved[table] += 1;
            }
          }
        }
        const counts: Record<string, number> = {};
        for (const table of ["ai_manager_log"]) {
          const { count } = await main.from(table).select("id", { count: "exact", head: true });
          counts[table] = count ?? 0;
        }
        return json({ moved, remaining: counts, done: counts.ai_manager_log === 0 });
      }

      default:
        return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});
