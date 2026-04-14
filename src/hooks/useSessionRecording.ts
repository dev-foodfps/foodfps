import { useEffect, useRef, useCallback } from "react";
import { record } from "rrweb";
import { supabase } from "@/integrations/supabase/client";

const FLUSH_INTERVAL_MS = 30_000; // flush every 30s
const MAX_EVENTS_PER_FLUSH = 500;

export const useSessionRecording = (userId: string | null, username: string | null) => {
  const eventsRef = useRef<any[]>([]);
  const stopFnRef = useRef<(() => void) | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const startTimeRef = useRef<number>(0);

  const flushEvents = useCallback(async () => {
    if (!userId || !username || eventsRef.current.length === 0) return;

    const batch = eventsRef.current.splice(0, MAX_EVENTS_PER_FLUSH);
    const durationSeconds = Math.round((Date.now() - startTimeRef.current) / 1000);
    const jsonSize = JSON.stringify(batch).length;

    try {
      await supabase.from("session_recordings").insert({
        user_id: userId,
        username,
        recording_data: batch as any,
        page_url: window.location.pathname,
        duration_seconds: durationSeconds,
        file_size: jsonSize,
      });
    } catch (err) {
      console.error("Failed to flush session recording:", err);
      // Put events back
      eventsRef.current.unshift(...batch);
    }
  }, [userId, username]);

  useEffect(() => {
    if (!userId || !username) return;

    startTimeRef.current = Date.now();
    eventsRef.current = [];

    // Start rrweb recording
    const stopFn = record({
      emit(event) {
        eventsRef.current.push(event);
      },
      sampling: {
        mousemove: 50,
        mouseInteraction: true,
        scroll: 150,
        input: "last",
      },
      blockClass: "rr-block",
      maskInputOptions: {
        password: true,
      },
    });

    stopFnRef.current = stopFn || null;

    // Periodic flush
    flushTimerRef.current = setInterval(flushEvents, FLUSH_INTERVAL_MS);

    // Flush on page unload
    const handleUnload = () => {
      flushEvents();
    };
    window.addEventListener("beforeunload", handleUnload);

    return () => {
      if (stopFnRef.current) stopFnRef.current();
      if (flushTimerRef.current) clearInterval(flushTimerRef.current);
      window.removeEventListener("beforeunload", handleUnload);
      // Final flush
      flushEvents();
    };
  }, [userId, username, flushEvents]);

  // Also broadcast events via Realtime for live view
  useEffect(() => {
    if (!userId || !username) return;

    const channel = supabase.channel(`live-session-${userId}`);
    channel.subscribe();

    const originalPush = eventsRef.current.push.bind(eventsRef.current);
    // Override push to also broadcast
    const originalEmit = eventsRef.current;
    
    // We'll broadcast the latest event periodically for live view
    const liveInterval = setInterval(() => {
      const latest = eventsRef.current.slice(-5);
      if (latest.length > 0) {
        channel.send({
          type: "broadcast",
          event: "rrweb-events",
          payload: { events: latest, username, userId },
        });
      }
    }, 1000);

    return () => {
      clearInterval(liveInterval);
      supabase.removeChannel(channel);
    };
  }, [userId, username]);
};
