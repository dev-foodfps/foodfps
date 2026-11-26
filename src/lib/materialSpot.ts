import { useEffect, type RefObject } from "react";

// 2D game modes register their player and canvas so materials can appear on the map.
// Player x/y are in canvas pixel coordinates (these modes draw without a moving camera).
export type MaterialTracker = {
  playerRef: RefObject<{ x: number; y: number; r?: number; hp?: number } | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
};

let tracker: MaterialTracker | null = null;
export const currentMaterialTracker = () => tracker;

export function useMaterialSpotTracker(playerRef: MaterialTracker["playerRef"], canvasRef: MaterialTracker["canvasRef"]) {
  useEffect(() => {
    const t = { playerRef, canvasRef };
    tracker = t;
    return () => { if (tracker === t) tracker = null; };
  }, [playerRef, canvasRef]);
}

/** Random spot inside the map, at least `minDist` from the player when possible. */
export function pickMaterialSpot(w: number, h: number, px: number, py: number, minDist = 200, rnd = Math.random) {
  const margin = 60;
  let x = w / 2, y = h / 2;
  for (let i = 0; i < 20; i++) {
    x = margin + rnd() * Math.max(0, w - margin * 2);
    y = margin + rnd() * Math.max(0, h - margin * 2);
    if ((x - px) ** 2 + (y - py) ** 2 >= minDist ** 2) break;
  }
  return { x, y };
}

export const touchesMaterial = (px: number, py: number, pr: number, sx: number, sy: number) =>
  (px - sx) ** 2 + (py - sy) ** 2 <= (pr + 18) ** 2;
