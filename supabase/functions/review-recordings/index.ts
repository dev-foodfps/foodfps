// AI match review: after a match ends, its recording pieces are analysed, an AI summary and
// cheating verdict are saved, and only then is the raw footage deleted. If the review fails,
// the raw footage is kept so nothing is lost. AI verdicts never ban anyone on their own.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { generateChatCompletion, GatewayError } from "npm:@lovable.dev/ai-gateway";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { addEvents, newTelemetryState, summarizeTelemetry } from "../_shared/matchTelemetry.ts";
import { ownedRecordingPieces } from "../_shared/recordingOwnership.ts";

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

const MODEL = "openai/gpt-6.1-terra";
const STALE_MINUTES = 10; // a match with no new pieces for this long is treated as finished
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VERDICTS = new Set(["clean", "suspicious", "likely_cheating"]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

type Piece = { id: string; user_id: string; username: string; game_mode: string | null; created_at: string };

async function claim(matchId: string, first: Piece): Promise<boolean> {
  const { data: existing, error } = await admin.from("recording_reviews").select("user_id, status, updated_at").eq("match_id", matchId).maybeSingle();
  if (error) throw error;
  if (!existing) {
    const { error } = await admin.from("recording_reviews").insert({
      match_id: matchId, user_id: first.user_id, username: first.username, game_mode: first.game_mode, status: "pending",
    });
    return !error; // unique conflict = another worker claimed it
  }
  if (existing.user_id !== first.user_id) return false;
  if (existing.status === "completed") return false;
  if (existing.status === "pending" && Date.now() - new Date(existing.updated_at).getTime() < 10 * 60_000) return false;
  const { data } = await admin.from("recording_reviews").update({ status: "pending", error: null })
    .eq("match_id", matchId).eq("user_id", first.user_id).eq("status", existing.status).eq("updated_at", existing.updated_at).select("id");
  return (data ?? []).length > 0;
}

async function reviewMatch(matchId: string, requestedUserId?: string): Promise<string> {
  const { data: pieces, error } = await admin.from("session_recordings")
    .select("id, user_id, username, game_mode, created_at").eq("match_id", matchId).order("created_at");
  if (error) throw error;
  const list = ownedRecordingPieces((pieces ?? []) as Piece[], requestedUserId);
  if (!list.length) return "no recordings";
  const ownerId = list[0].user_id;
  if (!(await claim(matchId, list[0]))) return "already handled";

  try {
    const state = newTelemetryState();
    for (const p of list) {
      const { data, error: readError } = await admin.from("session_recordings").select("recording_data").eq("id", p.id).eq("user_id", ownerId).maybeSingle();
      if (readError || !data) throw new Error("Recording unavailable");
      addEvents(state, data?.recording_data);
    }
    const telemetry = summarizeTelemetry(state);
    const startedAt = state.firstTs ? new Date(state.firstTs).toISOString() : list[0].created_at;
    const endedAt = state.lastTs ? new Date(state.lastTs).toISOString() : list[list.length - 1].created_at;
    const { data: offends } = await admin.from("offends").select("reason, created_at").eq("offender_id", list[0].user_id)
      .gte("created_at", new Date(new Date(startedAt).getTime() - 60_000).toISOString())
      .lte("created_at", new Date(new Date(endedAt).getTime() + 5 * 60_000).toISOString()).limit(20);

    const completion = await generateChatCompletion({
      model: MODEL,
      messages: [
        { role: "system", content: "You review FoodFPS matches (a browser food-themed shooter) for cheating using input telemetry. Humans rarely sustain more than 12 presses per second, and human press timing varies (variation usually above 0.15). Cursor teleports are instant large jumps. Touchscreen players may produce teleports by tapping, so treat teleports alone as weak evidence. Anti-cheat offenses during the match are strong evidence. Be conservative: use 'clean' unless the evidence points otherwise; 'likely_cheating' only for strong combined evidence. Write a short plain-English summary of the match activity." },
        { role: "user", content: JSON.stringify({ player: list[0].username, game_mode: list[0].game_mode, telemetry, anti_cheat_offenses: offends ?? [] }) },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "match_review", strict: true,
          schema: {
            type: "object", additionalProperties: false, required: ["summary", "verdict", "confidence", "findings"],
            properties: {
              summary: { type: "string" },
              verdict: { type: "string", enum: ["clean", "suspicious", "likely_cheating"] },
              confidence: { type: "integer", minimum: 0, maximum: 100 },
              findings: { type: "array", items: { type: "string" } },
            },
          },
        },
      },
    });
    const content = completion.choices?.[0]?.message?.content;
    const parsed = JSON.parse(typeof content === "string" ? content : "");
    if (typeof parsed.summary !== "string" || !VERDICTS.has(parsed.verdict) || !Array.isArray(parsed.findings)) throw new Error("AI returned an invalid review");
    const confidence = Math.max(0, Math.min(100, Math.round(Number(parsed.confidence) || 0)));

    // Durable review first; raw footage is deleted only after this succeeds.
    const { error: saveErr } = await admin.from("recording_reviews").update({
      status: "completed", verdict: parsed.verdict, confidence, summary: parsed.summary.slice(0, 2000),
      findings: parsed.findings.slice(0, 20).map((f: unknown) => String(f).slice(0, 300)),
      telemetry: { ...telemetry, anti_cheat_offenses: (offends ?? []).length }, model: MODEL,
      started_at: startedAt, ended_at: endedAt, duration_seconds: telemetry.duration_seconds, recording_count: list.length, error: null,
    }).eq("match_id", matchId).eq("user_id", ownerId);
    if (saveErr) throw saveErr;

    const { error: delErr } = await admin.from("session_recordings").delete().eq("user_id", ownerId).eq("match_id", matchId).in("id", list.map(p => p.id));
    if (!delErr) await admin.from("recording_reviews").update({ raw_deleted_at: new Date().toISOString() }).eq("match_id", matchId).eq("user_id", ownerId);
    return "reviewed";
  } catch (e) {
    const msg = e instanceof GatewayError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : String(e);
    await admin.from("recording_reviews").update({ status: "failed", error: msg.slice(0, 500) }).eq("match_id", matchId).eq("user_id", ownerId);
    return `failed: ${msg}`;
  }
}

async function staleMatches(limit: number): Promise<string[]> {
  const cutoff = new Date(Date.now() - STALE_MINUTES * 60_000).toISOString();
  const { data } = await admin.from("session_recordings").select("match_id, created_at")
    .not("match_id", "is", null).order("created_at", { ascending: false }).limit(500);
  const latest = new Map<string, string>();
  for (const r of data ?? []) if (!latest.has(r.match_id)) latest.set(r.match_id, r.created_at);
  const done = new Set<string>();
  const ids = [...latest.keys()];
  if (ids.length) {
    const { data: reviews } = await admin.from("recording_reviews").select("match_id, status").in("match_id", ids);
    for (const r of reviews ?? []) if (r.status !== "failed") done.add(r.match_id);
  }
  return ids.filter(id => !done.has(id) && latest.get(id)! < cutoff).slice(0, limit);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const peek = await req.clone().json().catch(() => ({}));
    if (peek?.action === "scheduled_review") {
      const denied = authenticateCronRequest(req);
      if (denied) return new Response(denied.body, { status: denied.status, headers: corsHeaders });
      const results: Record<string, string> = {};
      const started = Date.now();
      for (const id of await staleMatches(5)) {
        if (Date.now() - started > 100_000) break;
        results[id] = await reviewMatch(id);
      }
      return json({ ok: true, scheduled: true, results });
    }
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ error: "Missing authorization token" }, 401);
    const { data: u, error: uErr } = await admin.auth.getUser(token);
    if (uErr || !u.user) return json({ error: "Invalid session" }, 401);
    const userId = u.user.id;
    const body = await req.json().catch(() => ({}));

    if (body?.action === "finish_match") {
      const matchId = String(body.match_id ?? "");
      if (!UUID_RE.test(matchId)) return json({ error: "Invalid match id" }, 400);
      const { data: pieces, error: ownershipError } = await admin.from("session_recordings").select("user_id").eq("match_id", matchId);
      if (ownershipError) throw ownershipError;
      if (!pieces?.length) return json({ ok: true, skipped: "no recordings" });
      if (!ownedRecordingPieces(pieces, userId).length) return json({ error: "Forbidden" }, 403);
      EdgeRuntime.waitUntil((async () => {
        await reviewMatch(matchId, userId);
      })());
      return json({ ok: true, queued: true });
    }

    if (body?.action === "review_pending") {
      const { data: isOwner } = await admin.rpc("has_role", { _user_id: userId, _role: "owner" });
      if (!isOwner) return json({ error: "Forbidden" }, 403);
      const results: Record<string, string> = {};
      const started = Date.now();
      for (const id of await staleMatches(5)) {
        if (Date.now() - started > 100_000) break;
        results[id] = await reviewMatch(id);
      }
      return json({ ok: true, results });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Server error" }, 500);
  }
});
