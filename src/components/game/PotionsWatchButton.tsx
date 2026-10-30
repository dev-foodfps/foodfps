import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { POTIONS_TEASER_URL } from "@/lib/potionsTeaser";
import webmTeaser from "@/assets/videos/potions-teaser.webm.asset.json";

export function PotionsWatchButton({ children = "watch now", onWatchingChange }: { children?: React.ReactNode; onWatchingChange?: (watching: boolean) => void }) {
  const [watching, setWatching] = useState(false);
  const [error, setError] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    videoRef.current?.pause();
    setWatching(false);
    onWatchingChange?.(false);
    if (document.fullscreenElement === playerRef.current) void document.exitFullscreen().catch(() => {});
    buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!watching) return;
    const handleKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [watching]);

  const watch = () => {
    setError(false);
    setWatching(true);
    onWatchingChange?.(true);
    const player = playerRef.current;
    if (player) {
      player.hidden = false;
      player.classList.remove("hidden");
      player.classList.add("flex");
      player.focus();
      if (player.requestFullscreen) void player.requestFullscreen().catch(() => {});
    }
    const video = videoRef.current;
    if (video) {
      video.currentTime = 0;
      void video.play().catch(() => setError(true));
    }
  };

  return <>
    <Button ref={buttonRef} size="lg" className="mt-7 w-full gap-2" onClick={watch}><Play className="h-5 w-5" />{children}</Button>
    {createPortal(<div ref={playerRef} hidden={!watching} tabIndex={-1} className={`potions-player pointer-events-auto fixed inset-0 z-[100] ${watching ? "flex" : "hidden"} items-center justify-center`} role="dialog" aria-modal="true" aria-label="Potions concept teaser">
      <video ref={videoRef} controls playsInline preload="metadata" className="h-full w-full object-contain" onError={() => setError(true)} onEnded={close}>
        <source src={webmTeaser.url} type="video/webm" />
        <source src={POTIONS_TEASER_URL ?? undefined} type="video/mp4" />
      </video>
      <Button variant="secondary" size="icon" aria-label="Close teaser" className="absolute right-4 top-4" onClick={close}><X className="h-5 w-5" /></Button>
      <p className="absolute left-4 top-4 rounded bg-background/90 px-3 py-2 text-xs text-foreground">Concept animation · Coming soon</p>
      {error && <p role="alert" className="absolute bottom-20 bg-background p-4 text-foreground">Unable to play the teaser. Please try again.</p>}
    </div>, document.body)}
  </>;
}