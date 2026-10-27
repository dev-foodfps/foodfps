import { useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { FlaskConical, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { POTIONS_TEASER_URL, POTIONS_UPDATE_ID, potionsSeenKey, shouldShowPotionsAnnouncement } from "@/lib/potionsTeaser";

export function PotionsTeaser() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(() => {
    try {
      return shouldShowPotionsAnnouncement(localStorage.getItem(potionsSeenKey(POTIONS_TEASER_URL)));
    } catch {
      return true;
    }
  });
  const [watching, setWatching] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<HTMLDivElement>(null);

  const dismiss = () => {
    setOpen(false);
    try {
      localStorage.setItem(potionsSeenKey(POTIONS_TEASER_URL), POTIONS_UPDATE_ID);
    } catch { /* Still dismiss when browser storage is unavailable. */ }
  };

  const watch = () => {
    if (!POTIONS_TEASER_URL) return;
    setPlaybackError(false);
    setWatching(true);
    // Invoke fullscreen within the click gesture; the player is mounted already.
    const player = playerRef.current;
    if (player?.requestFullscreen) void player.requestFullscreen().catch(() => {});
    const video = videoRef.current;
    if (video) void video.play().catch(() => setPlaybackError(true));
  };

  const closePlayer = () => {
    videoRef.current?.pause();
    setWatching(false);
    if (document.fullscreenElement === playerRef.current) {
      void document.exitFullscreen().catch(() => {});
    }
    dismiss();
  };

  if (pathname !== "/" && pathname !== "/auth") return null;

  return (
    <>
      <Dialog open={open && !watching} onOpenChange={(next) => { if (!next) dismiss(); }}>
        <DialogContent className="potions-announcement w-[calc(100%-2rem)] max-w-xl overflow-hidden p-0">
          <div className="px-8 pb-8 pt-12 text-center sm:px-12 sm:pb-10">
            <p className="mb-6 text-xs font-bold uppercase text-primary">FoodFPS · Coming soon</p>
            <div className="potions-bottles mb-6 flex items-end justify-center gap-5" aria-hidden="true">
              <FlaskConical className="potions-invisibility h-20 w-20 -rotate-12" strokeWidth={1.3} />
              <FlaskConical className="potions-strength h-28 w-28" strokeWidth={1.3} />
              <FlaskConical className="potions-regeneration h-20 w-20 rotate-12" strokeWidth={1.3} />
            </div>
            <DialogTitle className="text-5xl font-black sm:text-6xl">Potions???</DialogTitle>
            <DialogDescription className="mt-5 text-base text-foreground sm:text-lg">watch our teaser you won’t regret it.</DialogDescription>
            <Button size="lg" className="mt-7 w-full gap-2" onClick={watch} disabled={!POTIONS_TEASER_URL}>
              <Play className="h-5 w-5" /> watch now
            </Button>
            {!POTIONS_TEASER_URL && <p className="mt-3 text-xs text-muted-foreground">Teaser being prepared.</p>}
            <p className="mt-6 text-xs text-muted-foreground">Invisibility · Strength · Regeneration · More</p>
          </div>
        </DialogContent>
      </Dialog>
      {POTIONS_TEASER_URL && (
        <div ref={playerRef} hidden={!watching} className={`potions-player fixed inset-0 z-[100] ${watching ? "flex" : "hidden"} items-center justify-center`} role="dialog" aria-modal="true" aria-label="Potions concept teaser" onKeyDown={(event) => { if (event.key === "Escape") closePlayer(); }}>
          <video ref={videoRef} src={POTIONS_TEASER_URL} controls playsInline preload="metadata" className="h-full w-full object-contain" onError={() => setPlaybackError(true)} onEnded={closePlayer} />
          <Button variant="secondary" size="icon" aria-label="Close teaser" className="absolute right-4 top-4" onClick={closePlayer}><X className="h-5 w-5" /></Button>
          <p className="absolute left-4 top-4 rounded bg-background/90 px-3 py-2 text-xs text-foreground">Concept footage · Coming soon</p>
          {playbackError && <p role="alert" className="absolute bottom-20 bg-background p-4 text-foreground">Unable to play the teaser. Please try again later.</p>}
        </div>
      )}
    </>
  );
}