import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { bindShootingRelease } = createRequire(import.meta.url)("./releaseShooting.ts");
test("release outside the canvas stops firing", () => {
  const win = new EventTarget(), doc = new EventTarget();
  let firing = true;
  const cleanup = bindShootingRelease(() => { firing = false; }, win, doc);
  win.dispatchEvent(new Event("mouseup"));
  assert.equal(firing, false);
  cleanup();
});
test("blur, cancellation and visibility changes clear held firing", () => {
  for (const name of ["blur", "pointercancel", "visibilitychange"]) {
    const win = new EventTarget(), doc = new EventTarget();
    let firing = true;
    const cleanup = bindShootingRelease(() => { firing = false; }, win, doc);
    (name === "visibilitychange" ? doc : win).dispatchEvent(new Event(name));
    assert.equal(firing, false, name);
    cleanup();
  }
});