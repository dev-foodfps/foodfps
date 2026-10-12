import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export type Clip = {
  id: string; user_id: string; username: string; mode: string;
  duration_seconds: number; file_url: string | null; clip_start_seconds: number; created_at: string;
};

export const ClipPlayer = ({ clip }: { clip: Clip }) => {
  const ref = useRef<HTMLVideoElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!clip.file_url) return;
    supabase.storage.from("clips").createSignedUrl(clip.file_url, 3600).then(({ data, error }) => {
      if (error || !data) setErr(error?.message || "Could not load clip");
      else setUrl(data.signedUrl);
    });
  }, [clip.file_url]);

  const start = clip.clip_start_seconds || 0;
  const end = start + clip.duration_seconds;

  const onLoaded = () => {
    const v = ref.current;
    if (!v) return;
    // MediaRecorder webm has no duration; force the browser to compute it, then seek to the clip start.
    if (!Number.isFinite(v.duration)) {
      const fix = () => { v.removeEventListener("durationchange", fix); v.currentTime = start; };
      v.addEventListener("durationchange", fix);
      v.currentTime = 1e9;
    } else {
      v.currentTime = start;
    }
  };
  const onTime = () => {
    const v = ref.current;
    if (!v) return;
    if (v.currentTime < start - 0.25) v.currentTime = start;
    if (v.currentTime >= end) { v.pause(); v.currentTime = start; }
  };

  if (err) return <p className="text-xs text-destructive">{err}</p>;
  if (!url) return <p className="text-xs text-muted-foreground">Loading…</p>;
  return (
    <video ref={ref} src={url} controls preload="metadata" onLoadedMetadata={onLoaded} onTimeUpdate={onTime}
      className="w-full rounded-md bg-muted aspect-video" />
  );
};

export const ClipsModal = ({ open, onOpenChange, isAdmin }: { open: boolean; onOpenChange: (o: boolean) => void; isAdmin: boolean }) => {
  const [clips, setClips] = useState<Clip[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setLoading(true); setError(null);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }
      let q = supabase.from("game_recordings")
        .select("id,user_id,username,mode,duration_seconds,file_url,clip_start_seconds,created_at")
        .eq("is_clip", true).order("created_at", { ascending: false }).limit(50);
      if (!(isAdmin && showAll)) q = q.eq("user_id", user.id);
      else if (search.trim()) q = q.ilike("username", `%${search.trim()}%`);
      const { data, error } = await q;
      if (cancelled) return;
      if (error) setError(error.message); else setClips((data as Clip[]) || []);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [open, isAdmin, showAll, search]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Clips</DialogTitle></DialogHeader>
        {isAdmin && (
          <div className="flex flex-wrap gap-2 items-center">
            <Button size="sm" variant={showAll ? "outline" : "default"} onClick={() => setShowAll(false)}>My clips</Button>
            <Button size="sm" variant={showAll ? "default" : "outline"} onClick={() => setShowAll(true)}>Everyone's clips</Button>
            {showAll && <Input className="h-8 max-w-[200px]" placeholder="Search username" value={search} onChange={(e) => setSearch(e.target.value)} />}
          </div>
        )}
        {loading && <p className="text-sm text-muted-foreground">Loading clips…</p>}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {!loading && !error && clips.length === 0 && (
          <p className="text-sm text-muted-foreground">No clips yet. Press "Clip 30s" in the corner while playing.</p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {clips.map((c) => (
            <div key={c.id} className="space-y-1 rounded-lg border border-border p-2">
              <ClipPlayer clip={c} />
              <div className="text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">{c.username}</span> · {c.mode} · {c.duration_seconds}s · {new Date(c.created_at).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};
