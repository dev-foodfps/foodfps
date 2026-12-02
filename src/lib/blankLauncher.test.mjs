import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { readFileSync } from "node:fs";

const source = ts.transpile(readFileSync(new URL("./blankLauncher.ts", import.meta.url), "utf8"), { module: ts.ModuleKind.ES2022 });
const { openFoodFpsBlankTab } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

test("blocked popups return false", () => {
  globalThis.window = { open: () => null };
  assert.equal(openFoodFpsBlankTab(), false);
});

test("blank wrapper loads the same-origin app without copying a session", () => {
  const frame = { style: {} };
  const tab = { opener: {}, document: { documentElement: { style: {} }, body: { style: {}, appendChild: node => assert.equal(node, frame) }, createElement: name => { assert.equal(name, "iframe"); return frame; } } };
  globalThis.window = { location: { origin: "https://foodfps.com" }, open: (url, target) => { assert.equal(url, "about:blank"); assert.equal(target, "_blank"); return tab; } };
  assert.equal(openFoodFpsBlankTab(), true);
  assert.equal(frame.src, "https://foodfps.com/");
  assert.equal(frame.allowFullscreen, true);
  assert.equal(tab.opener, null);
  assert.equal(tab.document.title, "FoodFPS");
});