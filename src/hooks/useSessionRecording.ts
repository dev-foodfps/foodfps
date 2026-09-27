import { useEffect, useRef, useCallback } from "react";
import { record } from "rrweb";
import { supabase } from "@/integrations/supabase/client";
import { isIdle } from "@/utils/idleGate";

const FLUSH_INTERVAL_MS = 30_000; // flush every 30s
const MAX_EVENTS_PER_FLUSH = 500;
const FULL_SNAPSHOT_INTERVAL_MS = 5_000; // force a fresh full snapshot every 5s
const LIVE_BROADCAST_INTERVAL_MS = 1_000;

/**
 * Records the user session with rrweb for admin replay + live view.
 *
 * Important: rrweb's `Replayer` needs a "FullSnapshot" event (type === 2) as
 * the first event in the buffer in order to render the real DOM. Without it
 * the player just shows a white background with the cursor moving. To make
 * sure both flushed recordings AND live viewers always have a snapshot, we:
 *   1. Trigger `record.takeFullSnapshot` periodically.
 *   2. Cache the most recent full snapshot + meta event and prepend them to
 *      every live broadcast batch and every flushed recording row.
 */
export const useSessionRecording = (userId: string | null, username: string | null) => {
  const eventsRef = useRef<any[]>([]);
  const lastSnapshotRef = useRef<any | null>(null);
  const lastMetaRef = useRef<any | null>(null);
  const stopFnRef = useRef<(() => void) | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const snapshotTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const liveCursorRef = useRef<number>(0); // index into eventsRef for live broadcast

  const flushEvents = useCallback(async () => {
    if (!userId || !username || eventsRef.current.length === 0) return;
    if (isIdle()) return; // pause uploads when user inactive

    // Always include the most recent snapshot so the recording is replayable on its own.
    const batch: any[] = [];
    if (lastMetaRef.current) batch.push(lastMetaRef.current);
    if (lastSnapshotRef.current) batch.push(lastSnapshotRef.current);
    batch.push(...eventsRef.current.splice(0, MAX_EVENTS_PER_FLUSH));

    const durationSeconds = Math.round((Date.now() - startTimeRef.current) / 1000);
    const jsonSize = JSON.stringify(batch).length;

    try {
      const { error } = await supabase.functions.invoke("secondary-store", {
        body: {
          action: "record_session",
          recording: {
            username,
            recording_data: batch,
            page_url: window.location.pathname,
            duration_seconds: durationSeconds,
            file_size: jsonSize,
          },
        },
      });
      if (error) console.error("Failed to flush session recording:", error);
    } catch (err) {
      console.error("Failed to flush session recording:", err);
    }
  }, [userId, username]);

  useEffect(() => {
    if (!userId || !username) return;

    startTimeRef.current = Date.now();
    eventsRef.current = [];
    lastSnapshotRef.current = null;
    lastMetaRef.current = null;
    liveCursorRef.current = 0;

    // Start rrweb recording
    // recordCanvas + inlineStylesheet + collectFonts are critical: without
    // them, game canvases come through as a blank white area in the replay
    // (only the cursor moves). We snapshot canvas frames a few times per
    // second so the replay shows what the user actually sees.
    const stopFn = record({
      emit(event: any) {
        // Cache the latest meta (type 4) and full snapshot (type 2) events
        // so we can rebroadcast them to late joiners.
        if (event?.type === 4) {
          lastMetaRef.current = event;
        }
        if (event?.type === 2) {
          lastSnapshotRef.current = event;
        }
        eventsRef.current.push(event);
      },
      sampling: {
        mousemove: 50,
        mouseInteraction: true,
        scroll: 150,
        input: "last",
        canvas: 4, // ~4 canvas snapshots per second
      },
      recordCanvas: true,
      inlineStylesheet: true,
      collectFonts: true,
      inlineImages: true,
      dataURLOptions: {
        type: "image/webp",
        quality: 0.6,
      },
      blockClass: "rr-block",
      maskInputOptions: {
        password: true,
      },
    }) as any;

    stopFnRef.current = typeof stopFn === "function" ? stopFn : null;

    // Periodically force a fresh full snapshot so both replays and live
    // viewers always have a recent base to render from.
    snapshotTimerRef.current = setInterval(() => {
      try {
        (record as any).takeFullSnapshot?.(true);
      } catch {
        // ignore
      }
    }, FULL_SNAPSHOT_INTERVAL_MS);

    // Periodic flush to DB
    flushTimerRef.current = setInterval(flushEvents, FLUSH_INTERVAL_MS);

    // Flush on page unload
    const handleUnload = () => {
      flushEvents();
    };
    window.addEventListener("beforeunload", handleUnload);

    return () => {
      if (stopFnRef.current) stopFnRef.current();
      if (flushTimerRef.current) clearInterval(flushTimerRef.current);
      if (snapshotTimerRef.current) clearInterval(snapshotTimerRef.current);
      window.removeEventListener("beforeunload", handleUnload);
      // Final flush
      flushEvents();
    };
  }, [userId, username, flushEvents]);

  // Broadcast events via Realtime for live view.
  // We always prepend the most recent meta + full snapshot so a viewer that
  // tunes in mid-session sees the real page, not a white background.
  useEffect(() => {
    if (!userId || !username) return;

    const channel = supabase.channel(`live-session-${userId}`);
    channel.subscribe();

    const liveInterval = setInterval(() => {
      if (isIdle()) return; // pause live broadcast when user inactive
      const buffered = eventsRef.current;
      if (buffered.length === 0 && !lastSnapshotRef.current) return;

      const fromIndex = Math.max(liveCursorRef.current, 0);
      const newEvents = buffered.slice(fromIndex);
      liveCursorRef.current = buffered.length;

      const payloadEvents: any[] = [];
      if (lastMetaRef.current) payloadEvents.push(lastMetaRef.current);
      if (lastSnapshotRef.current) payloadEvents.push(lastSnapshotRef.current);
      payloadEvents.push(...newEvents);

      if (payloadEvents.length === 0) return;

      channel.send({
        type: "broadcast",
        event: "rrweb-events",
        payload: { events: payloadEvents, username, userId },
      });
    }, LIVE_BROADCAST_INTERVAL_MS);

    return () => {
      clearInterval(liveInterval);
      supabase.removeChannel(channel);
    };
  }, [userId, username]);
};
