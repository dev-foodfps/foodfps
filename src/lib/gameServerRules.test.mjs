import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { readFileSync } from "node:fs";
const source = ts.transpile(readFileSync(new URL("./gameServerRules.ts", import.meta.url), "utf8"), { module: ts.ModuleKind.ES2022 });
const { fastestGameServer, isGameServerId } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

test("US 1 wins when it has the lowest measured latency", () => {
  assert.equal(fastestGameServer([{ id: "main", samples: [150, 140, 160] }, { id: "us1", samples: [30, 35, 2000] }, { id: "us2", samples: [80, 70, 90] }]), "us1");
});
test("US 2 wins when closest; failed US 1 probes are excluded", () => {
  assert.equal(fastestGameServer([{ id: "main", samples: [90, 95] }, { id: "us1", samples: [NaN, Infinity, 0] }, { id: "us2", samples: [40, 45] }]), "us2");
});
test("main remains fallback when external servers are unavailable", () => {
  assert.equal(fastestGameServer([{ id: "us1", samples: [10] }, { id: "us2", samples: [] }]), "main");
});
test("main can be fastest; only configured server IDs are allowed", () => {
  assert.equal(fastestGameServer([{ id: "main", samples: [20, 25] }, { id: "us1", samples: [70, 75] }]), "main");
  assert.equal(isGameServerId("us1"), true); assert.equal(isGameServerId("us2"), true);
  assert.equal(isGameServerId("https://attacker.example"), false);
});