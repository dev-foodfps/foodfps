/**
 * Split-Screen Input Router (Phase 1)
 *
 * Captures keyboard input for P2-P4 (P1 keeps its existing handlers in each
 * game mode). One global listener pair to avoid per-mode duplication and to
 * prevent WASD/Arrow key bleed between slots.
 *
 * Key bindings (locked by user):
 *   P1 — WASD + mouse + R (handled by the existing game engine, NOT here)
 *   P2 — Arrow keys move, T = shoot, L = reload
 *   P3 — keyboard disabled
 *   P4 — keyboard disabled
 */

import { getExtraLocalPlayers, isSplitScreenEnabled } from "./splitScreen";

interface KeyState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  shoot: boolean;
  reload: boolean;
}

const p2Keys: KeyState = { up: false, down: false, left: false, right: false, shoot: false, reload: false };

/** Per-slot input snapshots, read by the game loop. P1 lives at index 0 but is unused here. */
const slotInputs: KeyState[] = [
  { up: false, down: false, left: false, right: false, shoot: false, reload: false }, // P1 placeholder
  p2Keys,
];

let attached = false;

function onKeyDown(e: KeyboardEvent) {
  if (!isSplitScreenEnabled()) return;
  // Only act when at least 2 local slots exist
  if (getExtraLocalPlayers().length < 1) return;

  switch (e.key) {
    case "ArrowUp":
      p2Keys.up = true;
      e.preventDefault();
      break;
    case "ArrowDown":
      p2Keys.down = true;
      e.preventDefault();
      break;
    case "ArrowLeft":
      p2Keys.left = true;
      e.preventDefault();
      break;
    case "ArrowRight":
      p2Keys.right = true;
      e.preventDefault();
      break;
    case "t":
    case "T":
      p2Keys.shoot = true;
      break;
    case "l":
    case "L":
      p2Keys.reload = true;
      break;
  }
}

function onKeyUp(e: KeyboardEvent) {
  switch (e.key) {
    case "ArrowUp":
      p2Keys.up = false;
      break;
    case "ArrowDown":
      p2Keys.down = false;
      break;
    case "ArrowLeft":
      p2Keys.left = false;
      break;
    case "ArrowRight":
      p2Keys.right = false;
      break;
    case "t":
    case "T":
      p2Keys.shoot = false;
      break;
    case "l":
    case "L":
      p2Keys.reload = false;
      break;
  }
}

/** Attach global listeners (idempotent). Call once at app boot. */
export function attachSplitScreenInput() {
  if (attached) return;
  attached = true;
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
}

export function detachSplitScreenInput() {
  if (!attached) return;
  attached = false;
  window.removeEventListener("keydown", onKeyDown);
  window.removeEventListener("keyup", onKeyUp);
}

/** Read current input state for a given slot (1 = P2). */
export function getSlotInput(slot: number): KeyState {
  return slotInputs[slot] ?? slotInputs[0];
}

/** Touch input for split-screen (max 2 players, left/right halves). */
const touchInputs = {
  p1: { dx: 0, dy: 0, shoot: false, reload: false },
  p2: { dx: 0, dy: 0, shoot: false, reload: false },
};

export function setTouchInput(slot: number, dx: number, dy: number, shoot: boolean, reload: boolean) {
  const target = slot === 0 ? touchInputs.p1 : touchInputs.p2;
  target.dx = dx;
  target.dy = dy;
  target.shoot = shoot;
  target.reload = reload;
}

export function getTouchInput(slot: number) {
  return slot === 0 ? touchInputs.p1 : touchInputs.p2;
}
