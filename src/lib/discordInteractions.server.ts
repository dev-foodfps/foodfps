import { z } from "zod";

// Public application verification key, not a bot credential.
const APPLICATION_KEY = "b9171172418cffa352538d79f5f3e5b8c53871e5e3cc42ecbb7f6f85e18fd46b";
const APPLICATION_ID = "1588359103506419835";
const GUILD_ID = "1586879886692450477";
export const FOODFPS_STAFF_CHANNEL = "1586888642608103465";

function hexBytes(hex: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(hex.match(/.{2}/g) ?? [], (pair) => Number.parseInt(pair, 16));
}

export async function verifyDiscordRequest(
  body: string,
  signature: string,
  timestamp: string,
  publicKey = APPLICATION_KEY,
  now = Date.now(),
): Promise<boolean> {
  if (!/^[a-f0-9]{128}$/i.test(signature) || !/^[a-f0-9]{64}$/i.test(publicKey) || !/^\d{10}$/.test(timestamp)) return false;
  if (Math.abs(now - Number(timestamp) * 1000) > 5 * 60 * 1000) return false;
  try {
    const key = await crypto.subtle.importKey("raw", hexBytes(publicKey), "Ed25519", false, ["verify"]);
    return await crypto.subtle.verify("Ed25519", key, hexBytes(signature), new TextEncoder().encode(timestamp + body));
  } catch {
    return false;
  }
}

const interactionSchema = z.object({
  type: z.number().int(),
  application_id: z.string(),
  guild_id: z.string().optional(),
  channel_id: z.string().optional(),
});

export async function handleDiscordInteraction(request: Request): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  const body = await request.text();
  if (body.length > 64_000) return new Response("Request too large", { status: 413, headers });
  const valid = await verifyDiscordRequest(body, request.headers.get("X-Signature-Ed25519") ?? "", request.headers.get("X-Signature-Timestamp") ?? "");
  if (!valid) return new Response("Invalid signature", { status: 401, headers });
  let json: unknown;
  try { json = JSON.parse(body); } catch { return new Response("Invalid request", { status: 400, headers }); }
  const parsed = interactionSchema.safeParse(json);
  if (!parsed.success || parsed.data.application_id !== APPLICATION_ID) return new Response("Invalid application", { status: 403, headers });
  if (parsed.data.type === 1) return Response.json({ type: 1 }, { headers });
  if (parsed.data.guild_id !== GUILD_ID || parsed.data.channel_id !== FOODFPS_STAFF_CHANNEL) return new Response("Invalid channel", { status: 403, headers });
  // Fail closed: no account creation, bans, credentials, or data reads until
  // the owner explicitly chooses the allowed Discord identities and transport.
  return Response.json({ type: 4, data: { flags: 64, content: "FoodFPS commands are not enabled yet. Staff authorization setup is required.", allowed_mentions: { parse: [] } } }, { headers });
}