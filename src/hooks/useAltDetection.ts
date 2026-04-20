import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Detects potential alt accounts using multiple signals:
 *  1. Shared IP address (existing)
 *  2. Shared browser fingerprint (user agent + screen + timezone + language)
 *  3. Highly similar username (Levenshtein distance / shared substring)
 *
 * Each detected pair is reported once via the alt_detections table and the
 * owner is notified through the messages table.
 */

// ---------- helpers ----------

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
  // Common alt patterns: same prefix + digits / suffix
  const stripDigits = (s: string) => s.replace(/\d+$/g, "").replace(/[_-]+$/g, "");
  if (stripDigits(x) && stripDigits(x) === stripDigits(y)) return true;
  // One contains the other (length >= 4)
  if (x.length >= 4 && y.length >= 4 && (x.includes(y) || y.includes(x))) return true;
  // Levenshtein distance — very close strings
  const longer = Math.max(x.length, y.length);
  if (longer < 4) return false;
  const d = levenshtein(x, y);
  return d / longer <= 0.25; // <=25% characters differ
}

async function pairAlreadyReported(userIdA: string, userIdB: string): Promise<boolean> {
  const { data } = await (supabase.from("alt_detections" as any) as any)
    .select("id")
    .or(
      `and(primary_user_id.eq.${userIdA},alt_user_id.eq.${userIdB}),and(primary_user_id.eq.${userIdB},alt_user_id.eq.${userIdA})`,
    )
    .maybeSingle();
  return !!data;
}

async function notifyOwners(args: {
  fromUserId: string;
  primaryUsername: string;
  altUsername: string;
  method: string;
  details: string;
}) {
  const { data: owners } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("role", "owner");
  if (!owners) return;
  for (const owner of owners) {
    const { data: ownerProfile } = await supabase
      .from("profiles")
      .select("username")
      .eq("user_id", owner.user_id)
      .single();
    if (!ownerProfile) continue;
    await supabase.from("messages").insert({
      from_user_id: args.fromUserId,
      from_username: "Alt Detection System",
      to_user_id: owner.user_id,
      to_username: ownerProfile.username,
      subject: "[Alt Account Detected]",
      content: `Possible alt account detected:\n\n• Account 1: ${args.primaryUsername}\n• Account 2: ${args.altUsername}\n• Method: ${args.method}\n${args.details}\n\nReview in Owner Panel → Alt Detections.`,
      is_appeal: false,
    });
  }
}

async function recordDetection(opts: {
  primaryUserId: string;
  primaryUsername: string;
  altUserId: string;
  altUsername: string;
  method: string;
  details: Record<string, unknown>;
}) {
  if (await pairAlreadyReported(opts.primaryUserId, opts.altUserId)) return;

  // Skip if either side is in deleted_accounts
  const { data: deletedCheck } = await (supabase.from("deleted_accounts" as any) as any)
    .select("id")
    .in("original_user_id", [opts.primaryUserId, opts.altUserId])
    .limit(1)
    .maybeSingle();
  if (deletedCheck) return;

  await (supabase.from("alt_detections" as any) as any).insert({
    primary_user_id: opts.primaryUserId,
    alt_user_id: opts.altUserId,
    primary_username: opts.primaryUsername,
    alt_username: opts.altUsername,
    detection_method: opts.method,
    detection_details: opts.details,
  });

  const detailLines = Object.entries(opts.details)
    .map(([k, v]) => `• ${k}: ${v}`)
    .join("\n");

  await notifyOwners({
    fromUserId: opts.altUserId,
    primaryUsername: opts.primaryUsername,
    altUsername: opts.altUsername,
    method: opts.method,
    details: detailLines,
  });
}

// ---------- main hook ----------

export const useAltDetection = (userId: string | null, username: string | null) => {
  useEffect(() => {
    if (!userId || !username) return;

    const detect = async () => {
      try {
        const fingerprint = getBrowserFingerprint();

        // Get current user's IP
        const { data: ipData } = await supabase.functions.invoke("get-my-ip");
        const userIp: string | null = ipData?.ip || null;

        // Persist this user's IP + fingerprint for future cross-checks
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
              await recordDetection({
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

        // ---- Signal 2: Username similarity (compare against all profiles) ----
        // Limit to 1000 to keep this cheap; compare just usernames.
        const { data: allProfiles } = await supabase
          .from("profiles")
          .select("user_id, username")
          .neq("user_id", userId)
          .limit(1000);

        if (allProfiles) {
          for (const other of allProfiles) {
            if (!other.username) continue;
            if (!isUsernameSimilar(username, other.username)) continue;
            await recordDetection({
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
        // We piggy-back fingerprint storage onto active_players.room_code when
        // the user is in lobby (no real room). This avoids new tables/migrations.
        if (fingerprint) {
          const fpKey = `fp:${fingerprint}`;
          // Try to write our fingerprint (only when not already in a real room)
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
              await recordDetection({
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

    // Run detection after a short delay to let the session settle
    const timer = setTimeout(detect, 10000);
    return () => clearTimeout(timer);
  }, [userId, username]);
};
