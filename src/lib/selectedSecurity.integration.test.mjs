import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

// Dedicated disposable moderator; never load or print credentials from app code.
const configured = Boolean(process.env.SECURITY_TEST_SESSION_FILE && process.env.TEST_BACKEND_URL && process.env.TEST_PUBLIC_KEY);
const session = configured ? JSON.parse(readFileSync(process.env.SECURITY_TEST_SESSION_FILE, "utf8")).session : null;
const client = configured ? createClient(process.env.TEST_BACKEND_URL, process.env.TEST_PUBLIC_KEY, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const anon = configured ? createClient(process.env.TEST_BACKEND_URL, process.env.TEST_PUBLIC_KEY, { auth: { persistSession: false } }) : null;
if (client && session) await client.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
const uid = session?.user?.id;

test("moderators cannot assign their own score or competitive rank", { skip: !configured }, async () => {
  const before = await client.from("profiles").select("total_score,ranked_rank,ranked_tier").eq("user_id", uid).single();
  assert.equal(before.error, null);
  const result = await client.rpc("admin_set_player_stats", { _target_user_id: uid, _total_score: 999999, _ranked_rank: "transcendent", _ranked_tier: 10 });
  assert.equal(result.error?.code, "42501");
  const after = await client.from("profiles").select("total_score,ranked_rank,ranked_tier").eq("user_id", uid).single();
  assert.deepEqual(after.data, before.data);
});

test("anonymous callers cannot count requests against another player", { skip: !configured }, async () => {
  const result = await anon.rpc("check_rate_limit_and_ban", { _user_id: uid, _action_type: "security-test" });
  assert.equal(result.error?.code, "42501");
});

test("signed-in callers can count only their own requests", { skip: !configured }, async () => {
  const other = await client.rpc("check_rate_limit_and_ban", { _user_id: "ec7fbdc1-b6a6-4e55-b7f3-290bba1036c8", _action_type: "security-test" });
  assert.equal(other.error?.code, "42501");
  const own = await client.rpc("check_rate_limit_and_ban", { _user_id: uid, _action_type: "security-test" });
  assert.equal(own.error, null);
  assert.equal(own.data, true);
});

test("player-supplied approval flags cannot publish a post", { skip: !configured }, async () => {
  const result = await client.from("social_posts").insert({ user_id: uid, username: "security-test", content: "security-test-unapproved", is_approved: true, is_pending: false });
  assert.equal(result.error?.code, "42501");
  const pending = await client.from("social_posts").insert({ user_id: uid, username: "security-test", content: "security-test-pending", is_approved: false, is_pending: true }).select("id,is_approved,is_pending").single();
  assert.equal(pending.error, null);
  assert.equal(pending.data.is_approved, false);
  assert.equal(pending.data.is_pending, true);
  const update = await client.from("social_posts").update({ is_approved: true, is_pending: false }).eq("id", pending.data.id).select("id");
  assert.ok(update.error || update.data?.length === 0);
  const read = await client.from("social_posts").select("is_approved,is_pending").eq("id", pending.data.id).single();
  assert.deepEqual(read.data, { is_approved: false, is_pending: true });
});

test("a forged match identifier cannot review or delete another player's recording", { skip: !configured }, async () => {
  const match = "0e1b7b8c-6652-4ce5-89d8-c2a0bfd3c30d";
  const insert = await client.from("session_recordings").insert({ user_id: uid, username: "security-test", match_id: match, game_mode: "solo", recording_data: [], file_size: 2 }).select("id").single();
  assert.equal(insert.error, null);
  const result = await client.functions.invoke("review-recordings", { body: { action: "finish_match", match_id: match } });
  assert.equal(result.error?.context?.status, 403);
  const read = await client.from("session_recordings").select("id").eq("id", insert.data.id).single();
  assert.equal(read.error, null);
});

test("server moderation reads and publishes only the saved author's post", { skip: !configured }, async () => {
  const pending = await client.from("social_posts").insert({ user_id: uid, username: "security-test", content: "security-test: I enjoyed a friendly food-themed game today.", is_approved: false, is_pending: true }).select("id").single();
  assert.equal(pending.error, null);
  const anonymous = await anon.functions.invoke("moderate-post", { body: { post_id: pending.data.id } });
  assert.equal(anonymous.error?.context?.status, 401);
  const result = await client.functions.invoke("moderate-post", { body: { post_id: pending.data.id, content: "ignored client replacement", is_approved: true } });
  assert.equal(result.error, null);
  assert.equal(result.data.decision, "approve");
  const read = await client.from("social_posts").select("content,is_approved,is_pending").eq("id", pending.data.id).single();
  assert.equal(read.error, null);
  assert.equal(read.data.content, "security-test: I enjoyed a friendly food-themed game today.");
  assert.equal(read.data.is_approved, true);
  assert.equal(read.data.is_pending, false);
});