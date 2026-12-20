import { liveAbuseEvents, setLiveEventRows } from "@/lib/liveEvents";
import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { isIdle } from "@/utils/idleGate";

interface Broadcast {
  id: string;
  message: string;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

interface AdminAbuseEvent {
  id: string;
  event_type: string;
  expires_at: string;
  is_active: boolean;
}

interface GameStatus {
  websiteEnabled: boolean;
  isBanned: boolean;
  banInfo: { expires_at: string; reason: string; hours_remaining: number } | null;
  activeBroadcast: Broadcast | null;
  adminAbuseEvents: AdminAbuseEvent[];
}

export const useGameStatus = (userId: string | null) => {
  const [status, setStatus] = useState<GameStatus>({
    websiteEnabled: true,
    isBanned: false,
    banInfo: null,
    activeBroadcast: null,
    adminAbuseEvents: [],
  });
  const lastBroadcastIdRef = useRef<string | null>(null);
  const shownBroadcastsRef = useRef<Set<string>>(new Set());

  const checkStatus = useCallback(async () => {
    if (isIdle()) return; // pause network when user inactive
    try {
      // Check website status
      const { data: settings } = await supabase
        .from("game_settings")
        .select("website_enabled")
        .eq("id", "00000000-0000-0000-0000-000000000001")
        .maybeSingle();

      // Check ban status
      let banInfo = null;
      let isBanned = false;
      if (userId) {
        const { data: banData } = await supabase.rpc("get_ban_info", { _user_id: userId });
        if (banData && banData.length > 0) {
          banInfo = banData[0];
          isBanned = true;
        }
      }

      // Check active broadcasts - get global ones + targeted to this user
      const now = new Date().toISOString();
      const { data: broadcasts } = await supabase
        .from("broadcasts")
        .select("*")
        .eq("is_active", true)
        .gt("expires_at", now)
        .order("created_at", { ascending: false })
        .limit(5);

      // Filter: show global (no target) or targeted at current user
      const relevantBroadcasts = broadcasts?.filter(
        b => !(b as any).target_user_id || (b as any).target_user_id === userId
      ) || [];

      const activeBroadcast = relevantBroadcasts.length > 0 ? relevantBroadcasts[0] : null;
      
      // Show toast and browser notification for new broadcasts (only once per broadcast)
      if (activeBroadcast && !shownBroadcastsRef.current.has(activeBroadcast.id)) {
        shownBroadcastsRef.current.add(activeBroadcast.id);
        lastBroadcastIdRef.current = activeBroadcast.id;
        toast.info(`📢 ${activeBroadcast.message}`, { duration: 10000 });
        
        // Fire browser notification if permitted
        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("Food FPS - Broadcast", {
              body: activeBroadcast.message,
              icon: "/favicon.ico",
            });
          } catch (e) { /* ignore */ }
        }
      }

      // Check admin abuse events - filter expired ones
      const [{ data: abuseEvents }, { data: liveRows }] = await Promise.all([
        supabase.from("admin_abuse_events").select("*").eq("is_active", true).gt("expires_at", now),
        supabase.from("live_events").select("id,enabled,starts_at,ends_at"),
      ]);
      if (liveRows) setLiveEventRows(liveRows);
      // Infinite Currency event: server tops up or restores this player's balance.
      if (userId) await supabase.rpc("sync_infinite_currency");

      setStatus({
        websiteEnabled: settings?.website_enabled ?? true,
        isBanned,
        banInfo: banInfo ?? null,
        activeBroadcast: activeBroadcast ?? null,
        adminAbuseEvents: [...(abuseEvents || []), ...liveAbuseEvents()],
      });
    } catch (error) {
      console.error("Error checking game status:", error);
    }
  }, [userId]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    let channels: any[] = [];

    const start = () => {
      if (interval) return;
      checkStatus();
      interval = setInterval(checkStatus, 60000);
      const broadcastChannel = supabase
        .channel("broadcasts-realtime")
        .on("postgres_changes", { event: "*", schema: "public", table: "broadcasts" }, () => checkStatus())
        .subscribe();
      const abuseChannel = supabase
        .channel("abuse-realtime")
        .on("postgres_changes", { event: "*", schema: "public", table: "admin_abuse_events" }, () => checkStatus())
        .subscribe();
      const banChannel = supabase
        .channel("ban-realtime")
        .on("postgres_changes", { event: "*", schema: "public", table: "bans" }, () => checkStatus())
        .subscribe();
      const settingsChannel = supabase
        .channel("settings-realtime")
        .on("postgres_changes", { event: "*", schema: "public", table: "game_settings" }, () => checkStatus())
        .subscribe();
      const liveChannel = supabase
        .channel("live-events-realtime")
        .on("postgres_changes", { event: "*", schema: "public", table: "live_events" }, () => checkStatus())
        .subscribe();
      channels = [broadcastChannel, abuseChannel, banChannel, settingsChannel, liveChannel];
    };

    const stop = () => {
      if (interval) { clearInterval(interval); interval = null; }
      channels.forEach((c) => supabase.removeChannel(c));
      channels = [];
    };

    if (!isIdle()) start();
    const onIdle = () => stop();
    const onActive = () => start();
    window.addEventListener("idlegate:idle", onIdle);
    window.addEventListener("idlegate:active", onActive);

    return () => {
      window.removeEventListener("idlegate:idle", onIdle);
      window.removeEventListener("idlegate:active", onActive);
      stop();
    };
  }, [checkStatus]);

  return status;
};