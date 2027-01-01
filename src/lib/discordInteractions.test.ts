import { webcrypto } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { handleDiscordInteraction, verifyDiscordRequest } from "./discordInteractions.server";

beforeAll(() => vi.stubGlobal("crypto", webcrypto));
afterAll(() => vi.unstubAllGlobals());

const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");

describe("Discord request authentication", () => {
  it("accepts a signed payload and rejects altered contents", async () => {
    const keys = await crypto.subtle.generateKey("Ed25519", true, ["sign", "verify"]) as CryptoKeyPair;
    const key = hex(await crypto.subtle.exportKey("raw", keys.publicKey));
    const timestamp = String(Math.floor(Date.now() / 1000));
    const body = '{"type":1}';
    const signature = hex(await crypto.subtle.sign("Ed25519", keys.privateKey, new TextEncoder().encode(timestamp + body)));
    expect(await verifyDiscordRequest(body, signature, timestamp, key)).toBe(true);
    expect(await verifyDiscordRequest('{"type":2}', signature, timestamp, key)).toBe(false);
    expect(await verifyDiscordRequest(body, signature, timestamp, key, Number(timestamp) * 1000 + 301_000)).toBe(false);
  });

  it("refuses unsigned requests before any privileged action", async () => {
    for (const name of ["status", "ban", "createdebugaccountadmin"]) {
      const response = await handleDiscordInteraction(new Request("http://localhost/api/public/discord/interactions", {
        method: "POST", body: JSON.stringify({ type: 2, data: { name } }),
      }));
      expect(response.status).toBe(401);
      expect(await response.text()).toBe("Invalid signature");
    }
  });
});