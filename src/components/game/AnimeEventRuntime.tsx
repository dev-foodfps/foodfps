// AnimeEventRuntime — subscribes to game_settings.event_theme in realtime.
// When the value is "anime" it applies a body-level CSS class that:
//   • Retints UI (pink/purple anime theme)
//   • Hue-rotates all in-game canvases so enemies read as "anime" recolored
//   • Enables a global Shift-key "sakura dash" flash used as a visible power-up
//     for players; other modes can listen to the "anime-dash" CustomEvent to
//     amplify player velocity if they choose to opt-in.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const AnimeEventRuntime = () => {
  const [active, setActive] = useState(false);

  useEffect(() => {
    let mounted = true;

    const applyTheme = (theme: string | null | undefined) => {
      const isAnime = theme === "anime";
      if (!mounted) return;
      setActive(isAnime);
      document.body.classList.toggle("event-anime", isAnime);
    };

    const load = async () => {
      const { data } = await supabase
        .from("game_settings")
        .select("event_theme")
        .limit(1)
        .maybeSingle();
      applyTheme((data as any)?.event_theme ?? null);
    };
    load();

    const channel = supabase
      .channel("event-theme-watch")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "game_settings" },
        (payload: any) => applyTheme(payload?.new?.event_theme ?? null)
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
      document.body.classList.remove("event-anime");
    };
  }, []);

  // Shift dash: only wired while the anime event is active.
  useEffect(() => {
    if (!active) return;
    let lastDash = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Shift") return;
      const now = performance.now();
      if (now - lastDash < 800) return; // small cooldown
      lastDash = now;
      window.dispatchEvent(new CustomEvent("anime-dash"));
      // Visible screen flash — pure DOM overlay, does not touch game state.
      const flash = document.createElement("div");
      flash.className = "anime-dash-flash";
      document.body.appendChild(flash);
      setTimeout(() => flash.remove(), 500);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  if (!active) return null;

  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none">
      <div className="bg-pink-500/90 text-white px-4 py-1.5 rounded-full text-xs font-bold shadow-lg animate-pulse">
        🌸 Anime Event Active — Hold Shift to dash
      </div>
    </div>
  );
};
