// Shooter1 PvP room: Shooter1's project carries live messages only.
// Every message is signed with a per-session key announced in presence, and the
// elected host (earliest joiner) is the only one that changes health/kills.
import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getShooterRealtime } from "./realtimeClient";
import { applyMove, applyShot, newPlayer, respawn, type NetPlayer } from "./authority";

export const MAX_ROOM_PLAYERS = 8;
const TICK_MS = 100;

type Meta = { id: string; username: string; pub: string; joinedAt: number };
type Signed = { from: string; n: number; body: string; sig: string };
export type RoomStatus = "connecting" | "ready" | "full" | "duplicate" | "error";
export interface PublicPlayer { id: string; username: string; x: number; y: number; z: number; hp: number; alive: boolean; kills: number; deaths: number }

const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const ALG = { name: "ECDSA", namedCurve: "P-256" } as const;
const SIG = { name: "ECDSA", hash: "SHA-256" } as const;

export const isValidRoomCode = (code: string) => /^\d{5}$/.test(code);
export const newRoomCode = () => String(10000 + Math.floor(Math.random() * 90000));

/** Picks the room roster from presence: ids with conflicting keys are dropped, first MAX_ROOM_PLAYERS joiners win. */
export function rosterFromPresence(state: Record<string, Meta[]>): { roster: Meta[]; duplicates: Set<string> } {
  const duplicates = new Set<string>();
  const list: Meta[] = [];
  for (const [id, metas] of Object.entries(state)) {
    const valid = metas.filter(m => m && m.id === id && typeof m.pub === "string");
    if (valid.length === 0) continue;
    if (new Set(valid.map(m => m.pub)).size > 1) { duplicates.add(id); continue; }
    list.push(valid[0]);
  }
  list.sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
  return { roster: list.slice(0, MAX_ROOM_PLAYERS), duplicates };
}

export function useShooterRoom(code: string | null, me: { id: string; username: string }) {
  const [status, setStatus] = useState<RoomStatus>("connecting");
  const [players, setPlayers] = useState<PublicPlayer[]>([]);
  const [hostId, setHostId] = useState<string | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const keyRef = useRef<CryptoKeyPair | null>(null);
  const seqRef = useRef(0);
  const lastSeqRef = useRef(new Map<string, number>());
  const pubKeysRef = useRef(new Map<string, { pub: string; key: CryptoKey }>());
  const rosterRef = useRef<Meta[]>([]);
  const hostRef = useRef<string | null>(null);
  const hostStateRef = useRef(new Map<string, NetPlayer>());
  const lastStateRef = useRef<NetPlayer[]>([]);
  const gunCache = useRef(new Map<string, Promise<boolean>>());
  const banCache = useRef(new Map<string, Promise<boolean>>());
  const allowed = useRef(new Set<string>());
  const readyRef = useRef(false);

  const sign = useCallback(async (event: string, data: unknown) => {
    const ch = channelRef.current, kp = keyRef.current;
    if (!ch || !kp || !readyRef.current) return;
    const body = JSON.stringify({ room: code, event, n: ++seqRef.current, data });
    const sig = b64(await crypto.subtle.sign(SIG, kp.privateKey, new TextEncoder().encode(body)));
    const payload: Signed = { from: me.id, n: seqRef.current, body, sig };
    await ch.send({ type: "broadcast", event, payload });
  }, [code, me.id]);

  const verify = useCallback(async (event: string, p: Signed): Promise<any | null> => {
    if (!p || typeof p.body !== "string" || typeof p.sig !== "string") return null;
    const entry = pubKeysRef.current.get(p.from);
    if (!entry) return null;
    let ok = false;
    try { ok = await crypto.subtle.verify(SIG, entry.key, unb64(p.sig), new TextEncoder().encode(p.body)); } catch { ok = false; }
    if (!ok) return null;
    let parsed: any;
    try { parsed = JSON.parse(p.body); } catch { return null; }
    if (parsed.room !== code || parsed.event !== event || typeof parsed.n !== "number") return null;
    if (parsed.n <= (lastSeqRef.current.get(p.from) ?? 0)) return null; // replay
    lastSeqRef.current.set(p.from, parsed.n);
    return parsed.data;
  }, [code]);

  const canUseGun = (userId: string, gunId: string) => {
    const k = `${userId}:${gunId}`;
    if (!gunCache.current.has(k)) gunCache.current.set(k, Promise.resolve(supabase.rpc("shooter1_can_use_gun", { _user_id: userId, _gun_id: gunId })).then(r => r.data === true).catch(() => false));
    return gunCache.current.get(k)!;
  };
  const isBanned = (userId: string) => {
    if (!banCache.current.has(userId)) banCache.current.set(userId, Promise.resolve(supabase.rpc("is_shooter1_banned", { _user_id: userId })).then(r => r.data === true).catch(() => true));
    return banCache.current.get(userId)!;
  };

  // Host-side handlers
  const hostShot = useCallback(async (shooterId: string, data: any, now: number) => {
    if (!data || typeof data.targetId !== "string" || typeof data.gunId !== "string") return;
    if (!(await canUseGun(shooterId, data.gunId))) return;
    if (hostRef.current !== me.id) return;
    applyShot(hostStateRef.current, { shooterId, targetId: data.targetId, gunId: data.gunId, at: now }, now);
  }, [me.id]);
  const hostMove = useCallback((id: string, data: any, now: number) => {
    const p = hostStateRef.current.get(id);
    if (p && data) applyMove(p, Number(data.x), Number(data.y), Number(data.z), now);
  }, []);
  const hostRespawn = useCallback((id: string, now: number) => {
    const p = hostStateRef.current.get(id);
    if (p) respawn(p, now);
  }, []);

  const syncRoster = useCallback(async () => {
    const ch = channelRef.current;
    if (!ch) return;
    const { roster, duplicates } = rosterFromPresence(ch.presenceState() as unknown as Record<string, Meta[]>);
    if (duplicates.has(me.id)) setStatus("duplicate");
    else if (!roster.some(m => m.id === me.id)) setStatus(readyRef.current ? "full" : "connecting");
    else setStatus("ready");
    for (const m of roster) {
      const cur = pubKeysRef.current.get(m.id);
      if (!cur || cur.pub !== m.pub) {
        try {
          const key = await crypto.subtle.importKey("raw", unb64(m.pub), ALG, false, ["verify"]);
          pubKeysRef.current.set(m.id, { pub: m.pub, key });
          lastSeqRef.current.delete(m.id);
        } catch { /* invalid key: player ignored */ }
      }
    }
    for (const id of [...pubKeysRef.current.keys()]) if (!roster.some(m => m.id === id)) pubKeysRef.current.delete(id);
    rosterRef.current = roster.filter(m => pubKeysRef.current.has(m.id));
    const newHost = rosterRef.current[0]?.id ?? null;
    const now = Date.now();
    if (newHost === me.id && hostRef.current !== me.id) {
      // Take over from the last authoritative state.
      hostStateRef.current = new Map(lastStateRef.current.map(p => [p.id, { ...p, lastMoveAt: now }]));
    }
    hostRef.current = newHost;
    setHostId(newHost);
    if (newHost === me.id) {
      for (const m of rosterRef.current) {
        if (hostStateRef.current.has(m.id) || allowed.current.has(`pending:${m.id}`)) continue;
        allowed.current.add(`pending:${m.id}`);
        isBanned(m.id).then(banned => {
          allowed.current.delete(`pending:${m.id}`);
          if (!banned && hostRef.current === me.id && rosterRef.current.some(r => r.id === m.id) && !hostStateRef.current.has(m.id)) {
            hostStateRef.current.set(m.id, newPlayer(m.id, m.username.slice(0, 24), Date.now()));
          }
        });
      }
      for (const id of [...hostStateRef.current.keys()]) if (!rosterRef.current.some(m => m.id === id)) hostStateRef.current.delete(id);
    }
  }, [me.id]);

  useEffect(() => {
    if (!code || !isValidRoomCode(code)) return;
    const rt = getShooterRealtime();
    if (!rt) { setStatus("error"); return; }
    let cancelled = false;
    readyRef.current = false;
    setStatus("connecting"); setPlayers([]); setHostId(null);
    hostRef.current = null; hostStateRef.current = new Map(); lastStateRef.current = []; seqRef.current = 0;
    lastSeqRef.current = new Map(); pubKeysRef.current = new Map();
    let tick: ReturnType<typeof setInterval> | null = null;
    (async () => {
      const kp = await crypto.subtle.generateKey(ALG, true, ["sign", "verify"]);
      if (cancelled) return;
      keyRef.current = kp;
      const pub = b64(await crypto.subtle.exportKey("raw", kp.publicKey));
      const ch = rt.channel(`shooter1-pvp-${code}`, { config: { presence: { key: me.id }, broadcast: { self: false } } });
      channelRef.current = ch;
      ch.on("presence", { event: "sync" }, () => { syncRoster(); });
      ch.on("broadcast", { event: "move" }, async ({ payload }) => {
        const now = Date.now();
        if (hostRef.current !== me.id) return;
        const d = await verify("move", payload as Signed);
        if (d) hostMove((payload as Signed).from, d, now);
      });
      ch.on("broadcast", { event: "shot" }, async ({ payload }) => {
        const now = Date.now();
        if (hostRef.current !== me.id) return;
        const d = await verify("shot", payload as Signed);
        if (d) hostShot((payload as Signed).from, d, now);
      });
      ch.on("broadcast", { event: "respawn" }, async ({ payload }) => {
        const now = Date.now();
        if (hostRef.current !== me.id) return;
        const d = await verify("respawn", payload as Signed);
        if (d) hostRespawn((payload as Signed).from, now);
      });
      ch.on("broadcast", { event: "state" }, async ({ payload }) => {
        const p = payload as Signed;
        if (!p || p.from !== hostRef.current || p.from === me.id) return;
        const d = await verify("state", p);
        if (!d || !Array.isArray(d.players)) return;
        lastStateRef.current = d.players;
        setPlayers(d.players.map(toPublic));
      });
      ch.subscribe(async s => {
        if (cancelled) return;
        if (s === "SUBSCRIBED") {
          readyRef.current = true;
          await ch.track({ id: me.id, username: me.username, pub, joinedAt: Date.now() } satisfies Meta);
        } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") setStatus("error");
      });
      tick = setInterval(() => {
        if (hostRef.current !== me.id) return;
        const list = [...hostStateRef.current.values()];
        lastStateRef.current = list.map(p => ({ ...p }));
        setPlayers(list.map(toPublic));
        sign("state", { players: list });
      }, TICK_MS);
    })().catch(() => { if (!cancelled) setStatus("error"); });
    return () => {
      cancelled = true;
      readyRef.current = false;
      if (tick) clearInterval(tick);
      const ch = channelRef.current;
      channelRef.current = null;
      if (ch) { ch.untrack().catch(() => {}); rt.removeChannel(ch); }
    };
  }, [code, me.id, me.username, syncRoster, verify, sign, hostMove, hostShot, hostRespawn]);

  const sendMove = useCallback((x: number, y: number, z: number) => {
    if (hostRef.current === me.id) hostMove(me.id, { x, y, z }, Date.now());
    else sign("move", { x, y, z });
  }, [me.id, sign, hostMove]);
  const sendShot = useCallback((targetId: string, gunId: string) => {
    if (hostRef.current === me.id) hostShot(me.id, { targetId, gunId }, Date.now());
    else sign("shot", { targetId, gunId });
  }, [me.id, sign, hostShot]);
  const requestRespawn = useCallback(() => {
    if (hostRef.current === me.id) hostRespawn(me.id, Date.now());
    else sign("respawn", {});
  }, [me.id, sign, hostRespawn]);

  return { status, players, hostId, sendMove, sendShot, requestRespawn };
}

const toPublic = (p: NetPlayer): PublicPlayer => ({ id: String(p.id), username: String(p.username), x: Number(p.x), y: Number(p.y), z: Number(p.z), hp: Number(p.hp), alive: Boolean(p.alive), kills: Number(p.kills), deaths: Number(p.deaths) });
