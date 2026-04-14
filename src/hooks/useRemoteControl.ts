import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Listens for remote mouse control commands from an admin.
 * When active, renders a fake cursor and dispatches synthetic events.
 */
export const useRemoteControl = (userId: string | null) => {
  const [isBeingControlled, setIsBeingControlled] = useState(false);
  const cursorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!userId) return;

    const channel = supabase.channel(`remote-control-${userId}`);

    channel
      .on("broadcast", { event: "mouse-move" }, ({ payload }) => {
        if (!cursorRef.current) {
          // Create admin cursor overlay
          const cursor = document.createElement("div");
          cursor.id = "admin-remote-cursor";
          cursor.style.cssText = `
            position: fixed;
            width: 20px;
            height: 20px;
            background: rgba(255, 0, 0, 0.7);
            border-radius: 50%;
            pointer-events: none;
            z-index: 99999;
            transition: left 0.05s linear, top 0.05s linear;
            box-shadow: 0 0 10px rgba(255,0,0,0.5);
          `;
          document.body.appendChild(cursor);
          cursorRef.current = cursor;
          setIsBeingControlled(true);
        }

        cursorRef.current.style.left = `${payload.x}px`;
        cursorRef.current.style.top = `${payload.y}px`;
      })
      .on("broadcast", { event: "mouse-click" }, ({ payload }) => {
        const el = document.elementFromPoint(payload.x, payload.y);
        if (el) {
          el.dispatchEvent(new MouseEvent("click", {
            bubbles: true,
            clientX: payload.x,
            clientY: payload.y,
          }));
        }
      })
      .on("broadcast", { event: "mouse-scroll" }, ({ payload }) => {
        window.scrollBy({ top: payload.deltaY, behavior: "smooth" });
      })
      .on("broadcast", { event: "key-press" }, ({ payload }) => {
        document.dispatchEvent(new KeyboardEvent("keydown", {
          key: payload.key,
          bubbles: true,
        }));
      })
      .on("broadcast", { event: "control-stop" }, () => {
        if (cursorRef.current) {
          cursorRef.current.remove();
          cursorRef.current = null;
        }
        setIsBeingControlled(false);
      })
      .subscribe();

    return () => {
      if (cursorRef.current) {
        cursorRef.current.remove();
        cursorRef.current = null;
      }
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return { isBeingControlled };
};
