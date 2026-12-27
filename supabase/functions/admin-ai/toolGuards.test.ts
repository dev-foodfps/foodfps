import { expect, test } from "bun:test";
import {
  checkSelect,
  filterValue,
  guardDelete,
  guardInsert,
  guardRead,
  guardRpc,
  guardUpdate,
  TABLE_COLUMNS,
} from "./toolGuards";
import {
  ADMIN_ALLOWED_COLUMNS,
  ADMIN_ALLOWED_FILTER_OPERATORS,
  ADMIN_ALLOWED_RPC_FUNCTIONS,
  ADMIN_ALLOWED_TABLES,
  isSafeFilterValue,
  sanitizeFilterValue,
  validateDbDeleteArgs,
  validateDbInsertArgs,
  validateDbReadArgs,
  validateDbUpdateArgs,
  validateRpcArgs,
} from "../../../src/lib/admin-ai-security";

test("tables outside the list are refused for every tool", () => {
  for (const table of [
    "recovery_questions",
    "app_config",
    "auth.users",
    "toString",
    "__proto__",
    5,
    undefined,
  ]) {
    expect(guardRead({ table }).ok).toBe(false);
    expect(guardInsert({ table, rows: [{ id: "1" }] }, true).ok).toBe(false);
    expect(
      guardUpdate(
        {
          table,
          values: { id: "1" },
          filters: [{ column: "id", operator: "eq", value: "1" }],
        },
        true,
      ).ok,
    ).toBe(false);
    expect(
      guardDelete({
        table,
        filters: [{ column: "id", operator: "eq", value: "1" }],
      }).ok,
    ).toBe(false);
  }
});

test("reads keep listed columns and listed-table embeds only", () => {
  expect(checkSelect("bans", "*, profiles!inner(username)")).toBe(
    "*, profiles!inner(username)",
  );
  expect(checkSelect("profiles", undefined)).toBe("*");
  expect(
    checkSelect("profiles", "username, recovery_questions(answer_hash)"),
  ).toBe(null);
  expect(checkSelect("profiles", "username, not_a_column")).toBe(null);
  expect(checkSelect("profiles", "username)")).toBe(null);
  const read = guardRead({
    table: "profiles",
    select: "username,total_score",
    order_by: "total_score",
    ascending: false,
    limit: 5000,
  });
  expect(read).toEqual({
    ok: true,
    args: {
      table: "profiles",
      select: "username, total_score",
      filters: [],
      order_by: "total_score",
      ascending: false,
      limit: 200,
      single: false,
    },
  });
  expect(
    guardRead({ table: "profiles", order_by: "total_score; drop" }).ok,
  ).toBe(false);
});

test("filters need a listed column and a listed operator", () => {
  const good = { column: "username", operator: "eq", value: "Player" };
  expect(
    guardDelete({
      table: "bans",
      filters: [{ column: "user_id", operator: "eq", value: "x" }],
    }).ok,
  ).toBe(true);
  expect(guardRead({ table: "profiles", filters: [good] }).ok).toBe(true);
  expect(
    guardRead({ table: "profiles", filters: [{ ...good, operator: "rpc" }] })
      .ok,
  ).toBe(false);
  expect(
    guardRead({ table: "profiles", filters: [{ ...good, operator: "select" }] })
      .ok,
  ).toBe(false);
  expect(
    guardRead({ table: "profiles", filters: [{ ...good, column: "secret" }] })
      .ok,
  ).toBe(false);
  expect(
    guardRead({ table: "profiles", filters: [{ ...good, value: { a: 1 } }] })
      .ok,
  ).toBe(false);
  for (const value of [
    "SELECT *",
    "union select",
    "drop table",
    "x--comment",
    "/* comment */",
    "a".repeat(501),
    1,
    true,
  ]) {
    expect(
      guardRead({ table: "profiles", filters: [{ ...good, value }] }).ok,
    ).toBe(false);
  }
});

test("shared Admin AI validators apply the same allowlists and filter value rules", () => {
  expect(ADMIN_ALLOWED_TABLES).toContain("profiles");
  for (const table of ADMIN_ALLOWED_TABLES)
    expect(ADMIN_ALLOWED_COLUMNS[table]).toEqual(TABLE_COLUMNS[table]);
  expect(ADMIN_ALLOWED_FILTER_OPERATORS).toContain("eq");
  expect(ADMIN_ALLOWED_RPC_FUNCTIONS).toContain("gift_currency");
  expect(isSafeFilterValue("ordinary username")).toBe(true);
  expect(isSafeFilterValue("select *")).toBe(false);
  expect(sanitizeFilterValue("  ordinary\u0000 value  ")).toBe(
    "ordinary value",
  );
  expect(() => sanitizeFilterValue("union select")).toThrow();

  expect(
    validateDbReadArgs({
      table: "profiles",
      filters: [{ column: "username", operator: "eq", value: "Alice" }],
    }),
  ).toBe(true);
  expect(validateDbReadArgs({ table: "private_data" })).toBe(false);
  expect(
    validateDbReadArgs({
      table: "profiles",
      filters: [{ column: "username", operator: "eq", value: 3 }],
    }),
  ).toBe(false);
  expect(
    validateDbReadArgs({ table: "profiles", select: "username, secret_data" }),
  ).toBe(false);
  expect(
    validateDbReadArgs({
      table: "profiles",
      select: "username, recovery_questions(answer)",
    }),
  ).toBe(false);
  expect(
    validateDbInsertArgs({ table: "profiles", rows: [{ username: "Alice" }] }),
  ).toBe(true);
  expect(
    validateDbInsertArgs({ table: "profiles", rows: [{ secret_data: "x" }] }),
  ).toBe(false);
  expect(
    validateDbUpdateArgs({
      table: "profiles",
      values: { bio: "hello" },
      filters: [{ column: "user_id", operator: "eq", value: "id" }],
    }),
  ).toBe(true);
  expect(
    validateDbUpdateArgs({
      table: "profiles",
      values: { secret_data: "x" },
      filters: [{ column: "user_id", operator: "eq", value: "id" }],
    }),
  ).toBe(false);
  expect(
    validateDbDeleteArgs({
      table: "profiles",
      filters: [{ column: "user_id", operator: "eq", value: "id" }],
    }),
  ).toBe(true);
  expect(validateDbDeleteArgs({ table: "profiles", filters: [] })).toBe(false);
  expect(
    validateRpcArgs({
      function_name: "gift_currency",
      args: { _target_username: "Alice" },
    }),
  ).toBe(true);
  expect(
    validateRpcArgs({ function_name: "arbitrary_function", args: {} }),
  ).toBe(false);
});

test("updates and deletes are refused without a filter", () => {
  expect(
    guardUpdate({ table: "profiles", values: { bio: "hi" }, filters: [] }, true)
      .ok,
  ).toBe(false);
  expect(
    guardUpdate({ table: "profiles", values: { bio: "hi" } }, true).ok,
  ).toBe(false);
  expect(guardDelete({ table: "bans", filters: [] }).ok).toBe(false);
  expect(guardDelete({ table: "bans" }).ok).toBe(false);
});

test("written fields must be columns of the chosen table", () => {
  expect(
    guardInsert(
      { table: "broadcasts", rows: [{ message: "hello", is_active: true }] },
      false,
    ).ok,
  ).toBe(true);
  expect(
    guardInsert(
      { table: "broadcasts", rows: [{ message: "hello", made_up: 1 }] },
      true,
    ).ok,
  ).toBe(false);
  expect(guardInsert({ table: "broadcasts", rows: [] }, true).ok).toBe(false);
  expect(guardInsert({ table: "broadcasts", rows: ["text"] }, true).ok).toBe(
    false,
  );
  expect(
    guardUpdate(
      {
        table: "profiles",
        values: { made_up: 1 },
        filters: [{ column: "username", operator: "eq", value: "a" }],
      },
      true,
    ).ok,
  ).toBe(false);
});

test("only an owner can grant the owner role", () => {
  const filters = [{ column: "user_id", operator: "eq", value: "u" }];
  expect(
    guardInsert(
      { table: "user_roles", rows: [{ user_id: "u", role: "owner" }] },
      false,
    ).ok,
  ).toBe(false);
  expect(
    guardInsert(
      { table: "user_roles", rows: [{ user_id: "u", role: " Owner " }] },
      false,
    ).ok,
  ).toBe(false);
  expect(
    guardUpdate(
      { table: "user_roles", values: { role: "owner" }, filters },
      false,
    ).ok,
  ).toBe(false);
  expect(
    guardInsert(
      { table: "user_roles", rows: [{ user_id: "u", role: "owner" }] },
      true,
    ).ok,
  ).toBe(true);
  expect(
    guardInsert(
      { table: "user_roles", rows: [{ user_id: "u", role: "moderator" }] },
      false,
    ).ok,
  ).toBe(true);
});

test("only the listed database functions and argument names are accepted", () => {
  expect(
    guardRpc({
      function_name: "gift_currency",
      args: { _target_username: "a", _coins: 1, _gems: 0, _gold: 0 },
    }).ok,
  ).toBe(true);
  expect(guardRpc({ function_name: "get_ban_info" })).toEqual({
    ok: true,
    args: { function_name: "get_ban_info", args: {} },
  });
  expect(guardRpc({ function_name: "record_alt_detection", args: {} }).ok).toBe(
    false,
  );
  expect(guardRpc({ function_name: "constructor" }).ok).toBe(false);
  expect(
    guardRpc({ function_name: "has_role", args: { _user_id: "u", extra: 1 } })
      .ok,
  ).toBe(false);
});

test("filter values convert the same way for every tool", () => {
  expect(filterValue({ column: "a", operator: "is", value: "null" })).toBe(
    null,
  );
  expect(filterValue({ column: "a", operator: "in", value: "x, y" })).toEqual([
    "x",
    "y",
  ]);
  expect(filterValue({ column: "a", operator: "eq", value: "5" })).toBe("5");
});
