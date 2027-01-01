import { describe, expect, it } from "vitest";
import { externalUrl } from "./links";

const app = "https://tauri.localhost";
describe("externalUrl", () => {
  it("sends web and mail links outside the app", () => {
    expect(externalUrl("https://discord.gg/x", app)).toBe(
      "https://discord.gg/x",
    );
    expect(externalUrl("mailto:support@foodfps.com", app)).toBe(
      "mailto:support@foodfps.com",
    );
  });
  it("keeps app pages and unsafe schemes inside", () => {
    expect(externalUrl("/temporary", app)).toBeNull();
    expect(externalUrl("javascript:alert(1)", app)).toBeNull();
    expect(externalUrl("file:///c:/x", app)).toBeNull();
  });
});
