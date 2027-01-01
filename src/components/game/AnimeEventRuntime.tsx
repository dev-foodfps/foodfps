// Event theme runtime — keeps global event styling in sync for every connected player.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const NEW_YEAR_SPARKS = Array.from({ length: 28 }, (_, index) => ({
  id: index, left: (index * 37 + 11) % 100, delay: (index % 9) * -0.8,
  duration: 6 + (index % 6), symbol: ["✦", "✧", "✴", "✨", "·"][index % 5],
}));
const YEAR_2027_PARTICLES = Array.from({ length: 84 }, (_, index) => ({
  id: index,
  left: (index * 47 + 7) % 100,
  delay: -((index * 13) % 170) / 10,
  duration: 5 + (index % 11),
  size: 8 + (index % 5) * 4,
  symbol: ["✦", "✧", "✹", "✺", "★", "◆", "✴", "＋"][index % 8],
  color: ["#ff4fd8", "#35e8ff", "#ffe45e", "#a78bfa", "#67f7a8", "#ff8b4d"][index % 6],
}));

export const AnimeEventRuntime = ({ isInGame = false, hideNewYearOverlay = false }: { isInGame?: boolean; hideNewYearOverlay?: boolean }) => {
  const [theme, setTheme] = useState<string | null>(null);
  const active = theme === "anime";
  const newYearsActive = theme === "new_years";
  const year2027Active = theme === "new_years_2027";

  useEffect(() => {
    let mounted = true;
    const applyTheme = (nextTheme: string | null | undefined) => {
      if (!mounted) return;
      const normalized = nextTheme || null;
      setTheme(normalized);
      document.body.classList.toggle("event-anime", normalized === "anime");
      document.body.classList.toggle("event-new-years", normalized === "new_years");
      document.body.classList.toggle("event-new-years-2027", normalized === "new_years_2027");
    };
    const load = async () => {
      const { data } = await supabase.from("game_settings").select("event_theme").limit(1).maybeSingle();
      applyTheme((data as any)?.event_theme ?? null);
    };
    load();
    const channel = supabase.channel("event-theme-watch").on("postgres_changes",
      { event: "*", schema: "public", table: "game_settings" },
      (payload: any) => applyTheme(payload?.new?.event_theme ?? null)
    ).subscribe();
    return () => {
      mounted = false;
      supabase.removeChannel(channel);
      document.body.classList.remove("event-anime", "event-new-years", "event-new-years-2027");
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    let lastDash = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Shift") return;
      const now = performance.now();
      if (now - lastDash < 800) return;
      lastDash = now;
      window.dispatchEvent(new CustomEvent("anime-dash"));
      const flash = document.createElement("div");
      flash.className = "anime-dash-flash";
      document.body.appendChild(flash);
      setTimeout(() => flash.remove(), 500);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  if (year2027Active && !hideNewYearOverlay) return (
    <>
      <div className="year-2027-sky" aria-hidden="true">
        <div className="year-2027-aurora year-2027-aurora-one" />
        <div className="year-2027-aurora year-2027-aurora-two" />
        <div className="year-2027-grid" />
        <div className="year-2027-particles">
          {YEAR_2027_PARTICLES.map((particle) => (
            <span key={particle.id} style={{
              left: particle.left + "%",
              animationDelay: particle.delay + "s",
              animationDuration: particle.duration + "s",
              fontSize: particle.size + "px",
              color: particle.color,
              textShadow: "0 0 12px " + particle.color + ", 0 0 26px " + particle.color,
            }}>{particle.symbol}</span>
          ))}
        </div>
        <div className="year-2027-burst year-2027-burst-a" />
        <div className="year-2027-burst year-2027-burst-b" />
        <div className="year-2027-burst year-2027-burst-c" />
      </div>
      <div className="year-2027-topline">✦ FOODFPS PRESENTS ✦</div>
      <div className="year-2027-hero" aria-hidden="true">
        <div className="year-2027-kicker">THE NEXT LEVEL STARTS NOW</div>
        {!isInGame && <div className="year-2027-number"><span>2</span><span>0</span><span>2</span><span>7</span></div>}
        <div className="year-2027-subtitle">HAPPY NEW YEAR</div>
        <div className="year-2027-chips"><span>NEW YEAR</span><span>NEW ENERGY</span><span>NEW RECORDS</span></div>
      </div>
    </>
  );

  if (newYearsActive) return (
    <>
      <div className="new-years-effects" aria-hidden="true">
        {NEW_YEAR_SPARKS.map((spark) => (
          <span key={spark.id} className="new-years-spark" style={{
            left: String(spark.left) + "%",
            animationDelay: String(spark.delay) + "s",
            animationDuration: String(spark.duration) + "s",
          }}>{spark.symbol}</span>
        ))}
      </div>
      <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none">
        <div className="new-years-banner rounded-full px-4 py-1.5 text-xs font-bold shadow-lg">✨ HAPPY NEW YEAR ✨</div>
      </div>
    </>
  );

  if (!active) return null;
  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none">
      <div className="bg-pink-500/90 text-white px-4 py-1.5 rounded-full text-xs font-bold shadow-lg animate-pulse">
        🌸 Anime Event Active — Hold Shift to dash
      </div>
    </div>
  );
};
