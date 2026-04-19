/**
 * Split-Screen Local Co-op System (Phase 1)
 *
 * A lightweight, opt-in store for tracking 1-4 local players sharing a single
 * device and a single shared-camera canvas. Player 1 ALWAYS uses the existing
 * game engine's player object — additional slots (P2-P4) are layered on top so
 * single-player behavior stays byte-identical when split-screen is OFF.
 *
 * IMPORTANT (project rule): When `getLocalPlayers()` returns a single P1 slot
 * (the default), no game mode should change behavior at all.
 */

import { useEffect, useState } from "react";

export type ControlScheme = "wasd_mouse" | "arrows_tl" | "touch_left" | "touch_right";

export interface LocalPlayer {
  /** Slot index 0..3 (0 = P1, the canonical engine player) */
  slot: number;
  /** Display label, e.g. "P2" */
  label: string;
  /** Optional logged-in user_id for independent progression */
  userId: string | null;
  /** Optional username for HUD/scoring */
  username: string;
  controlScheme: ControlScheme;
  /** Tint color used for HUD strip + on-canvas player marker */
  color: string;

  // Live runtime state (mutated by the game loop, NOT React state)
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  ammo: number;
  maxAmmo: number;
  weapon: string;
  score: number;
  kills: number;
  aimAngle: number;
  isAlive: boolean;
  /** Last time (ms) the slot fired — for fire-rate gating */
  lastShotMs: number;
  /** True when the dedicated reload key is pressed */
  reloading: boolean;
}

const SLOT_COLORS = ["#FFB84D", "#6BAFFF", "#A6FFB3", "#FF6B6B"];
const SLOT_LABELS = ["P1", "P2", "P3", "P4"];

interface SplitScreenState {
  enabled: boolean;
  players: LocalPlayer[];
}

const state: SplitScreenState = {
  enabled: false,
  players: [],
};

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function defaultPlayer(slot: number, scheme: ControlScheme, username: string, userId: string | null): LocalPlayer {
  return {
    slot,
    label: SLOT_LABELS[slot],
    userId,
    username,
    controlScheme: scheme,
    color: SLOT_COLORS[slot],
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    hp: 100,
    maxHp: 100,
    ammo: 10,
    maxAmmo: 10,
    weapon: "pistol",
    score: 0,
    kills: 0,
    aimAngle: 0,
    isAlive: true,
    lastShotMs: 0,
    reloading: false,
  };
}

export interface SlotConfig {
  scheme: ControlScheme;
  username: string;
  userId: string | null;
}

/** Enable split-screen with the given slot configs. P1 is always slot 0. */
export function enableSplitScreen(slots: SlotConfig[]) {
  if (slots.length < 1 || slots.length > 4) return;
  state.enabled = slots.length > 1; // single slot = effectively disabled
  state.players = slots.map((s, i) => defaultPlayer(i, s.scheme, s.username, s.userId));
  emit();
}

export function disableSplitScreen() {
  state.enabled = false;
  state.players = [];
  emit();
}

/** Synchronous getter for use inside game loops (avoids React re-render churn). */
export function getLocalPlayers(): LocalPlayer[] {
  return state.players;
}

export function isSplitScreenEnabled(): boolean {
  return state.enabled;
}

/** Returns slots 1..N (i.e. excludes P1). Empty array when split-screen is off. */
export function getExtraLocalPlayers(): LocalPlayer[] {
  return state.enabled ? state.players.slice(1) : [];
}

/** React hook — re-renders when split-screen config changes (NOT every frame). */
export function useSplitScreen() {
  const [snapshot, setSnapshot] = useState({ enabled: state.enabled, players: state.players });
  useEffect(() => {
    const listener = () => setSnapshot({ enabled: state.enabled, players: state.players });
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return snapshot;
}
