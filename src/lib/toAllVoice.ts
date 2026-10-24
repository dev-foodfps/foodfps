// "To All" voice channel: every signed-in visitor listens; a speaker sends their (voice-changed)
// mic to everyone on the site, or only to chosen usernames. Text-to-speech messages work the same way.
import { supabase } from "@/integrations/supabase/client";
import { createVoiceChanger, getVoicePitch, ttsPitchFor, type VoiceChanger } from "@/lib/voiceChanger";

export const TO_ALL_CHANNEL_ID = "to-all";
export const TTS_MAX_LENGTH = 200;
export const TTS_RATE_LIMIT = 5; // messages
export const TTS_RATE_WINDOW_MS = 10_000;

const ICE = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }];

/** null = everyone. Otherwise a lowercase username list. */
export type Targets = string[] | null;

export const normalizeTargets = (input: string): Targets => {
  const names = input.split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  return names.length ? [...new Set(names)] : null;
};

export const isTargeted = (targets: Targets, username: string | null | undefined): boolean =>
  targets === null || (!!username && targets.includes(username.toLowerCase()));

/** Sliding-window limiter: returns true when a message may be sent at `now`. */
export const allowTts = (history: number[], now: number): boolean => {
  while (history.length && now - history[0] >= TTS_RATE_WINDOW_MS) history.shift();
  if (history.length >= TTS_RATE_LIMIT) return false;
  history.push(now);
  return true;
};

interface Listener { tab: string; userId: string; username: string }
interface Snapshot { listening: boolean; speaking: boolean; micOn: boolean; targets: Targets; listenerCount: number; speakers: string[] }

const tabId = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2);

let me: { userId: string; username: string } | null = null;
let channel: ReturnType<typeof supabase.channel> | null = null;
let subscribed = false;
let listeners: Listener[] = [];
// Outgoing (I'm speaking): listener tab -> pc
const sendPcs = new Map<string, RTCPeerConnection>();
// Incoming (someone speaks to me): speaker tab -> pc/audio
const recv = new Map<string, { pc: RTCPeerConnection; audio: HTMLAudioElement; name: string }>();
const pendingIce = new Map<string, RTCIceCandidateInit[]>();
let speak: { changer: VoiceChanger; targets: Targets } | null = null;
const ttsHistory: number[] = [];

let snap: Snapshot = { listening: false, speaking: false, micOn: false, targets: null, listenerCount: 0, speakers: [] };
const subs = new Set<() => void>();
const emit = () => {
  snap = {
    listening: subscribed,
    speaking: !!speak,
    micOn: !!speak && speak.changer.stream.getAudioTracks().some(t => t.enabled),
    targets: speak?.targets ?? null,
    listenerCount: listeners.filter(l => l.tab !== tabId).length,
    speakers: [...recv.values()].map(r => r.name),
  };
  subs.forEach(s => s());
};
export const subscribeToAll = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; };
export const getToAllSnapshot = () => snap;

const send = (event: string, payload: Record<string, unknown>) => {
  channel?.send({ type: "broadcast", event, payload });
};

// Retry blocked autoplay on the visitor's next interaction.
const blocked = new Set<HTMLAudioElement>();
const retryBlocked = () => { blocked.forEach(a => a.play().then(() => blocked.delete(a)).catch(() => {})); };
if (typeof document !== "undefined") document.addEventListener("pointerdown", retryBlocked, true);

const closeRecv = (speakerTab: string) => {
  const r = recv.get(speakerTab);
  if (!r) return;
  r.pc.close();
  r.audio.pause();
  r.audio.srcObject = null;
  r.audio.remove();
  blocked.delete(r.audio);
  recv.delete(speakerTab);
  emit();
};

const closeSend = (listenerTab: string) => {
  sendPcs.get(listenerTab)?.close();
  sendPcs.delete(listenerTab);
};

const offerTo = async (l: Listener) => {
  if (!speak || !me || l.tab === tabId || sendPcs.has(l.tab) || !isTargeted(speak.targets, l.username)) return;
  const pc = new RTCPeerConnection({ iceServers: ICE });
  sendPcs.set(l.tab, pc);
  const stream = speak.changer.stream;
  stream.getTracks().forEach(t => pc.addTrack(t, stream));
  pc.onicecandidate = e => { if (e.candidate) send("ice", { candidate: e.candidate.toJSON(), from: tabId, to: l.tab, role: "speaker" }); };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "failed" || pc.connectionState === "closed") { if (sendPcs.get(l.tab) === pc) sendPcs.delete(l.tab); }
  };
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  send("offer", { offer, from: tabId, fromName: me.username, to: l.tab });
};

const syncPeers = () => {
  const tabs = new Set(listeners.map(l => l.tab));
  for (const t of [...sendPcs.keys()]) {
    const l = listeners.find(x => x.tab === t);
    if (!tabs.has(t) || !l || !speak || !isTargeted(speak.targets, l.username)) {
      if (tabs.has(t)) send("stop", { from: tabId, to: t });
      closeSend(t);
    }
  }
  for (const t of [...recv.keys()]) if (!tabs.has(t)) closeRecv(t);
  if (speak) listeners.forEach(l => { void offerTo(l); });
  emit();
};

const flushIce = async (key: string, pc: RTCPeerConnection) => {
  const q = pendingIce.get(key);
  pendingIce.delete(key);
  for (const c of q || []) await pc.addIceCandidate(c).catch(() => {});
};

const speakText = (text: string, pitch: number) => {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.pitch = Math.min(2, Math.max(0, pitch));
  window.speechSynthesis.speak(u);
};

export const startListening = (userId: string, username: string) => {
  if (me && me.userId === userId && me.username === username && channel) return;
  stopListening();
  me = { userId, username };
  const ch = supabase.channel("voice-to-all-v1", { config: { broadcast: { self: false }, presence: { key: tabId } } });
  channel = ch;
  ch
    .on("presence", { event: "sync" }, () => {
      const state = ch.presenceState() as Record<string, Array<{ userId?: string; username?: string }>>;
      listeners = Object.entries(state).map(([tab, metas]) => ({ tab, userId: metas[0]?.userId || "", username: metas[0]?.username || "" }));
      syncPeers();
    })
    .on("broadcast", { event: "offer" }, async ({ payload }) => {
      if (payload.to !== tabId) return;
      closeRecv(payload.from);
      const pc = new RTCPeerConnection({ iceServers: ICE });
      const audio = new Audio();
      audio.autoplay = true;
      audio.style.display = "none";
      document.body.appendChild(audio);
      recv.set(payload.from, { pc, audio, name: String(payload.fromName || "Someone") });
      pc.ontrack = e => {
        audio.srcObject = e.streams[0] || new MediaStream([e.track]);
        audio.play().catch(() => blocked.add(audio));
      };
      pc.onicecandidate = e => { if (e.candidate) send("ice", { candidate: e.candidate.toJSON(), from: tabId, to: payload.from, role: "listener" }); };
      pc.onconnectionstatechange = () => { if (pc.connectionState === "failed") closeRecv(payload.from); };
      await pc.setRemoteDescription(new RTCSessionDescription(payload.offer));
      await flushIce(`r:${payload.from}`, pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      send("answer", { answer, from: tabId, to: payload.from });
      emit();
    })
    .on("broadcast", { event: "answer" }, async ({ payload }) => {
      if (payload.to !== tabId) return;
      const pc = sendPcs.get(payload.from);
      if (!pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription(payload.answer));
      await flushIce(`s:${payload.from}`, pc);
    })
    .on("broadcast", { event: "ice" }, async ({ payload }) => {
      if (payload.to !== tabId) return;
      // A speaker's candidate goes to my receiving pc; a listener's goes to my sending pc.
      const key = payload.role === "speaker" ? `r:${payload.from}` : `s:${payload.from}`;
      const pc = payload.role === "speaker" ? recv.get(payload.from)?.pc : sendPcs.get(payload.from);
      if (pc && pc.remoteDescription) await pc.addIceCandidate(payload.candidate).catch(() => {});
      else pendingIce.set(key, [...(pendingIce.get(key) || []), payload.candidate]);
    })
    .on("broadcast", { event: "stop" }, ({ payload }) => {
      if (payload.to && payload.to !== tabId) return;
      closeRecv(payload.from);
    })
    .on("broadcast", { event: "tts" }, ({ payload }) => {
      if (!me || !isTargeted(payload.targets ?? null, me.username)) return;
      speakText(String(payload.text || "").slice(0, TTS_MAX_LENGTH), Number(payload.pitch));
    })
    .subscribe(async status => {
      if (status === "SUBSCRIBED") {
        subscribed = true;
        await ch.track({ userId, username });
        emit();
      }
    });
};

export const stopListening = () => {
  stopSpeaking();
  [...recv.keys()].forEach(closeRecv);
  pendingIce.clear();
  if (channel) supabase.removeChannel(channel);
  channel = null;
  subscribed = false;
  listeners = [];
  me = null;
  emit();
};

export const startSpeaking = async (targets: Targets) => {
  if (!channel || !subscribed || !me) throw new Error("To All channel is still connecting");
  if (speak) { setTargets(targets); return; }
  const raw = await navigator.mediaDevices.getUserMedia({ audio: true });
  speak = { changer: await createVoiceChanger(raw), targets };
  syncPeers();
};

export const setTargets = (targets: Targets) => {
  if (!speak) return;
  speak.targets = targets;
  syncPeers();
};

export const toggleToAllMic = () => {
  if (!speak) return;
  speak.changer.stream.getAudioTracks().forEach(t => { t.enabled = !t.enabled; });
  emit();
};

export const stopSpeaking = () => {
  if (!speak) return;
  for (const t of [...sendPcs.keys()]) { send("stop", { from: tabId, to: t }); closeSend(t); }
  speak.changer.close();
  speak = null;
  emit();
};

/** Send a text-to-speech message (already profanity-checked by the caller). */
export const sendTts = (text: string, targets: Targets): "ok" | "empty" | "rate" | "offline" => {
  const clean = text.trim().slice(0, TTS_MAX_LENGTH);
  if (!clean) return "empty";
  if (!channel || !subscribed || !me) return "offline";
  if (!allowTts(ttsHistory, Date.now())) return "rate";
  send("tts", { text: clean, from: tabId, fromName: me.username, targets, pitch: ttsPitchFor(getVoicePitch()) });
  return "ok";
};
