import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { onQuestEvent, type QuestEventType } from "@/utils/questEvents";

/**
 * QuestRuntime
 *
 * Runs while a game session is active. Two responsibilities:
 *  1. Observe `window.__foodfps` to derive bot kills + survival time
 *     without having to modify every game mode's kill code paths.
 *  2. Listen for explicit `foodfps-quest` CustomEvents from modes that
 *     opt in to richer reporting (headshots, waves, accuracy, etc.).
 *
 * Progress is batched and flushed to the server every 2 seconds.
 */
export const QuestRuntime = () => {
  const { user } = useAuth();
  const additivePending = useRef<Partial<Record<QuestEventType, number>>>({});
  const maxPending = useRef<Partial<Record<QuestEventType, number>>>({});
  const lastEnemyIdsRef = useRef<Set<string>>(new Set());
  const sessionStartRef = useRef<number>(0);
  const flushTimerRef = useRef<number | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!user) return;

    sessionStartRef.current = performance.now();
    lastEnemyIdsRef.current = new Set();
    additivePending.current = {};
    maxPending.current = {};

    const queueAdd = (type: QuestEventType, amount: number) => {
      additivePending.current[type] = (additivePending.current[type] || 0) + amount;
    };
    const queueMax = (type: QuestEventType, value: number) => {
      const prev = maxPending.current[type] ?? 0;
      if (value > prev) maxPending.current[type] = value;
    };

    // Listen for explicit events from any mode
    const off = onQuestEvent((d) => {
      if (d.isMax) queueMax(d.type, d.amount);
      else queueAdd(d.type, d.amount);
    });

    // Poll window.__foodfps for derived signals (bot kills via enemy disappearance)
    pollTimerRef.current = window.setInterval(() => {
      const w = window as any;
      const fps = w.__foodfps;
      if (!fps) return;

      // Time survived = seconds since runtime mount, capped per-tick to avoid spam
      const elapsedSec = Math.floor((performance.now() - sessionStartRef.current) / 1000);
      if (elapsedSec > 0) {
        // We always send "max value" so server takes max — prevents double counting
        queueMax("time_survived", elapsedSec);
      }

      // Derive bot kills from enemy id set shrinking
      const enemies = Array.isArray(fps.enemies) ? fps.enemies : [];
      const currentIds = new Set<string>(enemies.map((e: any) => String(e.id)));
      let killedCount = 0;
      lastEnemyIdsRef.current.forEach((id) => {
        if (!currentIds.has(id)) killedCount += 1;
      });
      // Filter wild jumps (e.g. mode change clears the array)
      if (killedCount > 0 && killedCount <= 25) {
        queueAdd("bots_killed", killedCount);
      }
      lastEnemyIdsRef.current = currentIds;
    }, 1000);

    // Flush every 2s
    flushTimerRef.current = window.setInterval(async () => {
      if (inFlightRef.current) return;
      const adds = additivePending.current;
      const maxes = maxPending.current;
      const addEntries = Object.entries(adds).filter(([, v]) => (v as number) > 0);
      const maxEntries = Object.entries(maxes).filter(([, v]) => (v as number) > 0);
      if (addEntries.length === 0 && maxEntries.length === 0) return;

      additivePending.current = {};
      maxPending.current = {};
      inFlightRef.current = true;

      try {
        for (const [type, amt] of addEntries) {
          await supabase.rpc("increment_quest_progress", {
            _objective_type: type,
            _amount: Math.min(1000, Math.floor(amt as number)),
          });
        }
        for (const [type, val] of maxEntries) {
          await supabase.rpc("set_quest_progress_max", {
            _objective_type: type,
            _value: Math.min(100000, Math.floor(val as number)),
          });
        }
      } catch {
        // Re-queue on failure
        for (const [type, amt] of addEntries) {
          additivePending.current[type as QuestEventType] =
            (additivePending.current[type as QuestEventType] || 0) + (amt as number);
        }
        for (const [type, val] of maxEntries) {
          const prev = maxPending.current[type as QuestEventType] ?? 0;
          if ((val as number) > prev) maxPending.current[type as QuestEventType] = val as number;
        }
      } finally {
        inFlightRef.current = false;
      }
    }, 2000);

    return () => {
      off();
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      if (flushTimerRef.current) clearInterval(flushTimerRef.current);
    };
  }, [user]);

  return null;
};
