// Writes index.html from the server bundle, as deploy.yml does for foodfps.com.
import fs from "node:fs";
const store = new Map();
globalThis.localStorage = globalThis.sessionStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
const mod = await import("../.output/server/index.mjs");
const handler = mod.default?.fetch ?? mod.fetch;
const env = { ASSETS: { fetch: async () => new Response(null, { status: 404 }) } };
const res = await handler(new Request("https://foodfps.com"), env, { waitUntil() {}, passThroughOnException() {} });
const html = await res.text();
if (res.status !== 200 || !html.includes("<script")) throw new Error(`Render failed with status ${res.status}`);
fs.writeFileSync(".output/public/index.html", html);
console.log("index.html written:", html.length, "bytes");
process.exit(0);
