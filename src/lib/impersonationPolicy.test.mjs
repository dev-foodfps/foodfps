import { test } from "node:test";
import assert from "node:assert/strict";
import { isProtectedImpersonationTarget } from "../../supabase/functions/_shared/impersonationPolicy.ts";
test("ADMIN cannot be impersonated", () => assert.equal(isProtectedImpersonationTarget("ADMIN"), true));
test("case and whitespace cannot bypass ADMIN protection", () => {
  for (const name of ["admin", "AdMiN", " ADMIN "]) assert.equal(isProtectedImpersonationTarget(name), true);
});
test("the ADMIN account remains protected after renaming", () => {
  assert.equal(isProtectedImpersonationTarget("renamed", "346251a6-f2b0-4f1d-b239-b5af383a0af9"), true);
});
test("other player accounts remain eligible", () => assert.equal(isProtectedImpersonationTarget("administrator", "another-user"), false));