// Voice changer: real-time pitch shifting of the microphone before it is sent to peers.
// The pitch ratio is a shared setting (1 = normal, <1 = deeper, >1 = squeakier).

export const VOICE_PITCH_MIN = 0.5;
export const VOICE_PITCH_MAX = 2;

export const VOICE_PRESETS = [
  { id: "deep", label: "Really Deep", ratio: 0.55 },
  { id: "normal", label: "Normal", ratio: 1 },
  { id: "squeaky", label: "Really Squeaky", ratio: 1.9 },
] as const;

const STORAGE_KEY = "foodfps_voice_pitch";

export const clampPitch = (r: number): number =>
  Number.isFinite(r) ? Math.min(VOICE_PITCH_MAX, Math.max(VOICE_PITCH_MIN, r)) : 1;

const readStored = (): number => {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === null ? 1 : clampPitch(Number(v));
  } catch {
    return 1;
  }
};

let pitch = typeof window === "undefined" ? 1 : readStored();
const listeners = new Set<(r: number) => void>();

export const getVoicePitch = () => pitch;
export const setVoicePitch = (r: number) => {
  pitch = clampPitch(r);
  try { localStorage.setItem(STORAGE_KEY, String(pitch)); } catch { /* ignore */ }
  listeners.forEach(l => l(pitch));
};
export const subscribeVoicePitch = (l: (r: number) => void) => {
  listeners.add(l);
  return () => { listeners.delete(l); };
};

/** Map a pitch ratio to the browser text-to-speech pitch (0..2, 1 = normal). */
export const ttsPitchFor = (ratio: number): number => {
  const r = clampPitch(ratio);
  return r <= 1 ? (r - VOICE_PITCH_MIN) * 2 : Math.min(2, r);
};

// Two-tap granular pitch shifter (crossfaded delay lines). Kept as a string so it
// can run inside an AudioWorklet and be unit-tested in Node.
export const PITCH_WORKLET_SOURCE = `
class FoodFpsPitchShifter extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = 4096;
    this.buf = new Float32Array(this.size);
    this.w = 0;
    this.phase = 0;
    this.grain = 3000;
    this.ratio = 1;
    this.port.onmessage = (e) => { const r = Number(e.data); if (r > 0) this.ratio = r; };
  }
  read(d) {
    let pos = this.w - d;
    while (pos < 0) pos += this.size;
    const i = Math.floor(pos);
    const f = pos - i;
    const a = this.buf[i % this.size];
    const b = this.buf[(i + 1) % this.size];
    return a + (b - a) * f;
  }
  process(inputs, outputs) {
    const inp = inputs[0] && inputs[0][0];
    const out = outputs[0];
    if (!out || !out[0]) return true;
    const n = out[0].length;
    for (let k = 0; k < n; k++) {
      const x = inp ? inp[k] : 0;
      this.buf[this.w] = x;
      let y;
      if (this.ratio === 1) {
        y = x;
      } else {
        const p1 = this.phase;
        const p2 = (p1 + 0.5) % 1;
        const g1 = Math.sin(Math.PI * p1) ** 2;
        const g2 = Math.sin(Math.PI * p2) ** 2;
        y = this.read(p1 * this.grain + 1) * g1 + this.read(p2 * this.grain + 1) * g2;
        this.phase += (1 - this.ratio) / this.grain;
        this.phase -= Math.floor(this.phase);
      }
      this.w = (this.w + 1) % this.size;
      for (let c = 0; c < out.length; c++) out[c][k] = y;
    }
    return true;
  }
}
registerProcessor("foodfps-pitch", FoodFpsPitchShifter);
`;

export interface VoiceChanger {
  stream: MediaStream;
  close: () => void;
}

/** Wrap a raw mic stream with the pitch shifter. Falls back to the raw stream if unsupported. */
export const createVoiceChanger = async (raw: MediaStream): Promise<VoiceChanger> => {
  const stopRaw = () => raw.getTracks().forEach(t => t.stop());
  const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!Ctx) return { stream: raw, close: stopRaw };
  let ctx: AudioContext | null = null;
  let url: string | null = null;
  try {
    ctx = new Ctx() as AudioContext;
    if (!ctx.audioWorklet) throw new Error("no worklet");
    url = URL.createObjectURL(new Blob([PITCH_WORKLET_SOURCE], { type: "application/javascript" }));
    await ctx.audioWorklet.addModule(url);
    const src = ctx.createMediaStreamSource(raw);
    const node = new AudioWorkletNode(ctx, "foodfps-pitch", { outputChannelCount: [1] });
    const dest = ctx.createMediaStreamDestination();
    src.connect(node).connect(dest);
    node.port.postMessage(pitch);
    const unsub = subscribeVoicePitch(r => node.port.postMessage(r));
    await ctx.resume().catch(() => {});
    const c = ctx;
    const u = url;
    return {
      stream: dest.stream,
      close: () => {
        unsub();
        dest.stream.getTracks().forEach(t => t.stop());
        stopRaw();
        c.close().catch(() => {});
        URL.revokeObjectURL(u);
      },
    };
  } catch (err) {
    console.warn("Voice changer unavailable, sending normal voice:", err);
    ctx?.close().catch(() => {});
    if (url) URL.revokeObjectURL(url);
    return { stream: raw, close: stopRaw };
  }
};
