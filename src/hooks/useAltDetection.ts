import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Detects potential alt accounts using multiple signals:
 *  1. Shared IP address
 *  2. Shared browser fingerprint (via active_players.room_code piggyback)
 *  3. Highly similar username
 *
 * Every detection is routed through the SECURITY DEFINER RPC
 * `record_alt_detection`, which dedupes each (userA, userB) pair server-side
 * and notifies each owner exactly once. Clients cannot spam owners because
 * the RPC guards both the alt_detections insert and the messages insert.
 */

function getBrowserFingerprint(): string {
  try {
    const parts = [
      navigator.userAgent || "",
      `${screen.width}x${screen.height}x${screen.colorDepth}`,
      Intl.DateTimeFormat().resolvedOptions().timeZone || "",
      navigator.language || "",
      String((navigator as any).hardwareConcurrency ?? ""),
      String((navigator as any).deviceMemory ?? ""),
      String((navigator as any).platform ?? ""),
    ];
    return btoa(unescape(encodeURIComponent(parts.join("|")))).slice(0, 64);
  } catch {
    return "";
  }
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const v0 = new Array(b.length + 1);
  const v1 = new Array(b.length + 1);
  for (let i = 0; i <= b.length; i++) v0[i] = i;
  for (let i = 0; i < a.length; i++) {
    v1[0] = i + 1;
    for (let j = 0; j < b.length; j++) {
      const cost = a[i] === b[j] ? 0 : 1;
      v1[j + 1] = Math.min(v1[j] + 1, v0[j + 1] + 1, v0[j] + cost);
    }
    for (let j = 0; j <= b.length; j++) v0[j] = v1[j];
  }
  return v1[b.length];
}

function isUsernameSimilar(a: string, b: string): boolean {
  const x = a.toLowerCase().trim();
  const y = b.toLowerCase().trim();
  if (!x || !y || x === y) return false;
  const stripDigits = (s: string) => s.replace(/\d+$/g, "").replace(/[_-]+$/g, "");
  if (stripDigits(x) && stripDigits(x) === stripDigits(y)) return true;
  if (x.length >= 4 && y.length >= 4 && (x.includes(y) || y.includes(x))) return true;
  const longer = Math.max(x.length, y.length);
  if (longer < 4) return false;
  const d = levenshtein(x, y);
  return d / longer <= 0.25;
}

async function report(opts: {
  primaryUserId: string;
  primaryUsername: string;
  altUserId: string;
  altUsername: string;
  method: string;
  details: Record<string, unknown>;
}) {
  if (opts.primaryUserId === opts.altUserId) return;
  try {
    await (supabase as any).rpc("record_alt_detection", {
      _primary_user_id: opts.primaryUserId,
      _primary_username: opts.primaryUsername,
      _alt_user_id: opts.altUserId,
      _alt_username: opts.altUsername,
      _method: opts.method,
      _details: opts.details,
    });
  } catch (err) {
    console.warn("record_alt_detection failed", err);
  }
}

// Runs alt detection at most once per session per user.
const ranForUser = new Set<string>();

export const useAltDetection = (userId: string | null, username: string | null) => {
  useEffect(() => {
    if (!userId || !username) return;
    if (ranForUser.has(userId)) return;
    ranForUser.add(userId);

    const detect = async () => {
      try {
        const fingerprint = getBrowserFingerprint();

        const { data: ipData } = await supabase.functions.invoke("get-my-ip");
        const userIp: string | null = ipData?.ip || null;

        await supabase
          .from("active_players")
          .update({ ip_address: userIp })
          .eq("user_id", userId);

        // ---- Signal 1: Shared IP ----
        if (userIp) {
          const { data: sameIpPlayers } = await supabase
            .from("active_players")
            .select("user_id, username")
            .eq("ip_address", userIp)
            .neq("user_id", userId)
            .limit(10);
          if (sameIpPlayers) {
            for (const other of sameIpPlayers) {
              if (!other.user_id) continue;
              await report({
                primaryUserId: other.user_id,
                primaryUsername: other.username,
                altUserId: userId,
                altUsername: username,
                method: "ip_match",
                details: { ip: userIp },
              });
            }
          }
        }

        // ---- Signal 2: Username similarity ----
        const { data: allProfiles } = await supabase
          .from("profiles")
          .select("user_id, username")
          .neq("user_id", userId)
          .limit(1000);
        if (allProfiles) {
          for (const other of allProfiles) {
            if (!other.username) continue;
            if (!isUsernameSimilar(username, other.username)) continue;
            await report({
              primaryUserId: other.user_id,
              primaryUsername: other.username,
              altUserId: userId,
              altUsername: username,
              method: "username_similarity",
              details: { reason: "Highly similar usernames" },
            });
          }
        }

        // ---- Signal 3: Browser fingerprint ----
        if (fingerprint) {
          const fpKey = `fp:${fingerprint}`;
          await supabase
            .from("active_players")
            .update({ room_code: fpKey })
            .eq("user_id", userId)
            .is("room_code", null);
          const { data: sameFpPlayers } = await supabase
            .from("active_players")
            .select("user_id, username")
            .eq("room_code", fpKey)
            .neq("user_id", userId)
            .limit(10);
          if (sameFpPlayers) {
            for (const other of sameFpPlayers) {
              if (!other.user_id) continue;
              await report({
                primaryUserId: other.user_id,
                primaryUsername: other.username,
                altUserId: userId,
                altUsername: username,
                method: "fingerprint_match",
                details: { fingerprint: fingerprint.slice(0, 16) + "…" },
              });
            }
          }
        }
      } catch (err) {
        console.error("Alt detection error:", err);
      }
    };

    const timer = setTimeout(detect, 10000);
    return () => clearTimeout(timer);
  }, [userId, username]);
};
