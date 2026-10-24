import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LIVE_EVENTS, isRowActive, type LiveEventRow } from "@/lib/liveEvents";

/** Big temporary banner on the sign-in / sign-up screen listing the live events. Shows only while the anniversary event is on. */
export function AuthEventBanner() {
  const [rows, setRows] = useState<LiveEventRow[]>([]);
  useEffect(() => {
    supabase.from("live_events").select("id,enabled,starts_at,ends_at").then(({ data }) => setRows(data ?? []));
  }, []);
  const active = LIVE_EVENTS.filter(e => isRowActive(rows.find(r => r.id === e.id)));
  if (!active.some(e => e.id === "anniversary")) return null;
  return (
    <div role="status" className="w-full max-w-3xl rounded-2xl bg-primary p-6 text-center text-primary-foreground shadow-lg">
      <div className="text-4xl font-black sm:text-6xl">🎉 1 Year Anniversary 🎂</div>
      <div className="mt-2 text-2xl font-bold sm:text-3xl">Join us now!</div>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {active.map(e => (
          <span key={e.id} className="rounded-full bg-primary-foreground/15 px-3 py-1 text-sm font-semibold">{e.emoji} {e.name}</span>
        ))}
      </div>
    </div>
  );
}
