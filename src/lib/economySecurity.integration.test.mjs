import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

// Use an ordinary dedicated test account. Credentials must be supplied privately.
const configured = Boolean(process.env.TEST_BACKEND_URL && process.env.TEST_PUBLIC_KEY && process.env.TEST_USER && process.env.TEST_PASS);
const client = configured ? createClient(process.env.TEST_BACKEND_URL, process.env.TEST_PUBLIC_KEY) : null;
test("ordinary players cannot directly increase balances or award themselves currency", { skip: !configured }, async () => {
  assert.ok(client);
  const { data, error } = await client.auth.signInWithPassword({ email: process.env.TEST_USER, password: process.env.TEST_PASS });
  assert.equal(error, null);
  assert.ok(data.user);
  const insert = await client.from("player_currencies").insert({ user_id: data.user.id, coins: 999999 });
  assert.ok(insert.error);
  const award = await client.rpc("add_player_currency", { _user_id: data.user.id, _coins: 999 });
  assert.ok(award.error);
});
test("ordinary players cannot change tournament kills", { skip: !configured }, async () => {
  assert.ok(client);
  const { data } = await client.auth.getUser();
  assert.ok(data.user);
  const result = await client.from("tournament_participants").update({ kills: 99999, verified_kills: 99999 }).eq("user_id", data.user.id);
  assert.ok(result.error);
});