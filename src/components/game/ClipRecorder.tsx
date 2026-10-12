import { useEffect, useRef, useState } from "react";
import { Film, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const CLIP_SECONDS = 30;
// Each recorder runs up to 2x the clip length; a new one starts every CLIP_SECONDS,
// so the oldest running recorder always holds at least the last 30s (or the whole match if shorter).
const SEGMENT_MS = CLIP_SECONDS * 2 * 1000;
const STAGGER_MS = CLIP_SECONDS * 1000;

type Seg = { rec: MediaRecorder; chunks: Blob[]; startedAt: number; mime: string };

const pickMime = () => {
  const options = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return options.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) || "";
};

const findGameCanvas = (): HTMLCanvasElement | null => {
  // Beta Tester+ debug copy of the game (off-screen) takes priority when present.
  const debug = document.querySelector<HTMLCanvasElement>('canvas[data-clip-source="debug"]');
  if (debug) return debug;
  let best: HTMLCanvasElement | null = null;
  let bestArea = 0;
  document.querySelectorAll("canvas").forEach((c) => {
    const r = c.getBoundingClientRect();
    const area = r.width * r.height;
    if (area > bestArea && r.width > 200 && r.height > 150) { best = c; bestArea = area; }
  });
  return best;
};

export const ClipRecorder = ({ username, mode }: { username: string; mode: string }) => {
  const segsRef = useRef<Seg[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const mime = pickMime();
    if (!mime) return;

    const stopAll = () => {
      segsRef.current.forEach((s) => { try { if (s.rec.state !== "inactive") s.rec.stop(); } catch { /* ignore */ } });
      segsRef.current = [];
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };

    const startSeg = () => {
      if (!streamRef.current) return;
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(streamRef.current, { mimeType: mime, videoBitsPerSecond: 1_500_000 });
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      rec.start(1000);
      segsRef.current.push({ rec, chunks, startedAt: Date.now(), mime });
    };

    const tick = () => {
      const canvas = findGameCanvas();
      if (canvas !== canvasRef.current) {
        stopAll();
        canvasRef.current = canvas;
        setReady(false);
        if (canvas) {
          try {
            streamRef.current = canvas.captureStream(30);
            startSeg();
            setReady(true);
          } catch (err) {
            console.error("Clip capture failed", err);
            canvasRef.current = null;
          }
        }
        return;
      }
      if (!streamRef.current) return;
      const now = Date.now();
      // Drop recorders older than the segment length
      segsRef.current = segsRef.current.filter((s) => {
        if (now - s.startedAt >= SEGMENT_MS) { try { s.rec.stop(); } catch { /* ignore */ } return false; }
        return true;
      });
      const newest = segsRef.current[segsRef.current.length - 1];
      if (!newest || now - newest.startedAt >= STAGGER_MS) startSeg();
    };

    tick();
    const id = window.setInterval(tick, 500);
    return () => { window.clearInterval(id); stopAll(); };
  }, []);

  const saveClip = async () => {
    if (saving) return;
    const seg = segsRef.current[0];
    if (!seg) { toast.error("Nothing to clip yet"); return; }
    setSaving(true);
    try {
      const elapsed = (Date.now() - seg.startedAt) / 1000;
      const startOffset = Math.max(0, elapsed - CLIP_SECONDS);
      const duration = Math.min(CLIP_SECONDS, elapsed);
      segsRef.current = segsRef.current.slice(1);
      // Keep at least one recorder running after taking the oldest
      if (segsRef.current.length === 0 && streamRef.current) {
        const chunks: Blob[] = [];
        const rec = new MediaRecorder(streamRef.current, { mimeType: seg.mime, videoBitsPerSecond: 1_500_000 });
        rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
        rec.start(1000);
        segsRef.current.push({ rec, chunks, startedAt: Date.now(), mime: seg.mime });
      }
      const blob: Blob = await new Promise((resolve) => {
        seg.rec.onstop = () => resolve(new Blob(seg.chunks, { type: "video/webm" }));
        if (seg.rec.state === "inactive") resolve(new Blob(seg.chunks, { type: "video/webm" }));
        else seg.rec.stop();
      });
      if (blob.size < 1000 || duration < 1) throw new Error("Clip is too short");

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("You must be signed in");
      const path = `${user.id}/${Date.now()}_${mode}.webm`;
      const { error: upErr } = await supabase.storage.from("clips").upload(path, blob, { contentType: "video/webm" });
      if (upErr) throw upErr;
      const { error: insErr } = await supabase.from("game_recordings").insert({
        user_id: user.id,
        username,
        mode,
        duration_seconds: Math.round(duration),
        file_url: path,
        file_size: blob.size,
        is_clip: true,
        clip_start_seconds: startOffset,
      });
      if (insErr) throw insErr;
      toast.success("Clip saved! Find it in Clips.");
    } catch (err: any) {
      console.error("Clip save failed", err);
      toast.error(`Couldn't save clip: ${err?.message || "unknown error"}`);
    } finally {
      setSaving(false);
    }
  };

  if (!ready) return null;
  return (
    <button
      onClick={saveClip}
      disabled={saving}
      title="Clip the last 30 seconds"
      className="fixed top-16 right-3 z-[70] flex items-center gap-1.5 rounded-lg bg-background/80 border border-border px-3 py-2 text-xs font-bold text-foreground shadow-lg backdrop-blur hover:bg-background disabled:opacity-60"
    >
      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Film className="w-4 h-4 text-primary" />}
      {saving ? "Saving…" : "Clip 30s"}
    </button>
  );
};
