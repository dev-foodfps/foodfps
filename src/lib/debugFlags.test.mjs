import { test } from "node:test";
import assert from "node:assert/strict";
import { debugAccess } from "./debugFlags.ts";

test("owner opens the debug panel without a password", () => {
  assert.equal(debugAccess("owner"), "open");
});

test("beta testers and admins need the password", () => {
  assert.equal(debugAccess("beta_tester"), "password");
  assert.equal(debugAccess("admin"), "password");
});

test("regular users cannot open the debug panel", () => {
  assert.equal(debugAccess("user"), "none");
});
