import { useEffect, useRef, useCallback } from "react";
import { record } from "rrweb";
import { supabase } from "@/integrations/supabase/client";
import { isIdle } from "@/utils/idleGate";
import { takeRecordingBatch } from "@/lib/recordingBatch";
import { currentRecordingMatch, onRecordingMatchChange, type RecordingMatch } from "@/lib/recordingMatch";

const FLUSH_INTERVAL_MS = 30_000; // flush every 30s
const LIVE_BROADCAST_INTERVAL_MS = 1_000;

/**
 * Records the user session with rrweb for admin replay + live view.
 *
 * Important: rrweb's `Replayer` needs a "FullSnapshot" event (type === 2) as
 * the first event in the buffer in order to render the real DOM. Without it
 * the player just shows a white background with the cursor moving. To make
 * sure both flushed recordings AND live viewers always have a snapshot, we:
 *   1. Trigger a fresh full snapshot after each flush for the next batch.
 *   2. Keep uploaded events in chronological order, while caching the most
 *      recent checkpoint for late-joining live viewers.
 */
export const useSessionRecording = (userId: string | null, username: string | null) => {
  const eventsRef = useRef<any[]>([]);
  const lastSnapshotRef = useRef<any | null>(null);
  const lastMetaRef = useRef<any | null>(null);
  const stopFnRef = useRef<(() => void) | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const liveCursorRef = useRef<number>(0); // index into eventsRef for live broadcast
  const flushingRef = useRef(false);

  const flushPromiseRef = useRef<Promise<void> | null>(null);

  // `match` tags the batch with the match it was recorded in; `force` uploads even when idle
  // (used when a match ends so its final seconds are saved before the AI review starts).
  const flushEvents = useCallback(async (match: RecordingMatch = currentRecordingMatch(), force = false) => {
    if (flushPromiseRef.current) await flushPromiseRef.current;
    if (!userId || !username || eventsRef.current.length === 0 || flushingRef.current) return;
    if (!force && isIdle()) return; // pause uploads when user inactive
    flushingRef.current = true;
    let release!: () => void;
    flushPromiseRef.current = new Promise<void>(r => { release = r; });

    // Upload events in their original chronological order. Prepending a newer
    // snapshot to older canvas commands drops or corrupts the beginning of play.
    // Never split a checkpoint from its following canvas commands at 500 events.
    const batch = takeRecordingBatch(eventsRef.current);
    liveCursorRef.current = 0;
    if (stopFnRef.current) record.takeFullSnapshot(true);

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
            match_id: match?.id ?? null,
            game_mode: match?.mode ?? null,
          },
        },
      });
      if (error) {
        eventsRef.current.unshift(...batch);
        liveCursorRef.current = 0;
        console.error("Failed to flush session recording:", error);
      }
    } catch (err) {
      eventsRef.current.unshift(...batch);
      liveCursorRef.current = 0;
      console.error("Failed to flush session recording:", err);
    } finally {
      flushingRef.current = false;
      flushPromiseRef.current = null;
      release();
    }
  }, [userId, username]);

  // When a match starts or ends, upload what was recorded under the previous match,
  // then ask the server to review the finished match.
  useEffect(() => {
    if (!userId || !username) return;
    return onRecordingMatchChange(async (prev) => {
      await flushEvents(prev, true);
      if (!prev) return;
      const { error } = await supabase.functions.invoke("review-recordings", { body: { action: "finish_match", match_id: prev.id } });
      if (error) console.error("Failed to queue match review:", error);
    });
  }, [userId, username, flushEvents]);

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

    // Periodic flush to DB
    flushTimerRef.current = setInterval(() => { void flushEvents(); }, FLUSH_INTERVAL_MS);

    // Flush on page unload
    const handleUnload = () => {
      flushEvents();
    };
    window.addEventListener("beforeunload", handleUnload);

    return () => {
      if (stopFnRef.current) stopFnRef.current();
      stopFnRef.current = null;
      if (flushTimerRef.current) clearInterval(flushTimerRef.current);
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
