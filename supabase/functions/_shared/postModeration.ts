export function moderationDecision(response: string): { decision: "approve" | "decline" | "pending"; reason: string | null } {
  const text = response.trim();
  if (/^approve$/i.test(text)) return { decision: "approve", reason: null };
  const match = /^decline\s*:\s*(.{1,200})$/i.exec(text);
  if (match) return { decision: "decline", reason: match[1] };
  return { decision: "pending", reason: null };
}

const PRIVATE_HOST = /^(localhost|.*\.localhost|.*\.local|.*\.internal|.*\.lan|.*\.home\.arpa)$/i;

/**
 * The image an author saved is forwarded to the moderation model, which fetches remote links.
 * Only an embedded picture or a public https link is forwarded; anything else returns null so
 * the post stays pending for staff review instead of making the model request an arbitrary address.
 */
export function moderationImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (/^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(text)) return text;
  if (text.length > 2048) return null;
  let url: URL;
  try { url = new URL(text); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return null;
  const host = url.hostname.toLowerCase();
  // Network addresses (IPv4, IPv6, decimal or hex forms) and local names are never forwarded.
  if (!host.includes(".") || host.startsWith("[") || /^[0-9.]+$/.test(host) || /^0x/i.test(host) || /(^|\.)\d+$/.test(host) || PRIVATE_HOST.test(host)) return null;
  return url.toString();
}
