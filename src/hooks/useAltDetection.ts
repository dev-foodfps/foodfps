import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Detects potential alt accounts by checking if the same IP address
 * is used by multiple user accounts and reports to the owner.
 */
export const useAltDetection = (userId: string | null, username: string | null) => {
  useEffect(() => {
    if (!userId || !username) return;

    const detect = async () => {
      try {
        // Get current user's IP
        const { data: ipData } = await supabase.functions.invoke("get-my-ip");
        if (!ipData?.ip) return;

        const userIp = ipData.ip;

        // Check if other users have logged in from this IP
        const { data: sameIpPlayers } = await supabase
          .from("active_players")
          .select("user_id, username")
          .eq("ip_address", userIp)
          .neq("user_id", userId)
          .limit(10);

        if (!sameIpPlayers || sameIpPlayers.length === 0) return;

        // Check if this IP was already associated with other profiles
        // For each matching user, check if we already reported this pair
        for (const other of sameIpPlayers) {
          if (!other.user_id) continue;

          // Check if detection already exists
          const { data: existing } = await (supabase.from("alt_detections" as any) as any)
            .select("id")
            .or(`and(primary_user_id.eq.${other.user_id},alt_user_id.eq.${userId}),and(primary_user_id.eq.${userId},alt_user_id.eq.${other.user_id})`)
            .maybeSingle();

          if (existing) continue;

          // Check if user account was "deleted" (in deleted_accounts)
          const { data: deletedCheck } = await (supabase.from("deleted_accounts" as any) as any)
            .select("id")
            .eq("original_user_id", userId)
            .maybeSingle();

          if (deletedCheck) continue;

          // Create detection record
          await (supabase.from("alt_detections" as any) as any).insert({
            primary_user_id: other.user_id,
            alt_user_id: userId,
            primary_username: other.username,
            alt_username: username,
            detection_method: "ip_match",
            detection_details: { ip: userIp },
          });

          // Send message to all owners
          const { data: owners } = await supabase
            .from("user_roles")
            .select("user_id")
            .eq("role", "owner");

          if (owners) {
            for (const owner of owners) {
              const { data: ownerProfile } = await supabase
                .from("profiles")
                .select("username")
                .eq("user_id", owner.user_id)
                .single();

              if (ownerProfile) {
                await supabase.from("messages").insert({
                  from_user_id: userId,
                  from_username: "Alt Detection System",
                  to_user_id: owner.user_id,
                  to_username: ownerProfile.username,
                  subject: "[Alt Account Detected]",
                  content: `Possible alt account detected:\n\n• Account 1: ${other.username}\n• Account 2: ${username}\n• Shared IP: ${userIp}\n\nReview in Owner Panel → Alt Detections.`,
                  is_appeal: false,
                });
              }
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
