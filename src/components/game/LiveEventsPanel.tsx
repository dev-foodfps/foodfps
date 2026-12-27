import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { LIVE_EVENTS, MAX_LIVE_EVENT_DURATION_MS, MIN_LIVE_EVENT_DURATION_MS, hasConflictingLiveEvent, isAllowedLiveEvent, isRowActive, setLiveEventRows, type LiveEventRow } from "@/lib/liveEvents";

// datetime-local <-> ISO, in the viewer's local time.
const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso); const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);

export function LiveEventsPanel({ userId }: { userId: string }) {
  const [rows, setRows] = useState<Record<string, LiveEventRow>>({});
  const [drafts, setDrafts] = useState<Record<string, { start: string; end: string }>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("live_events").select("id,enabled,starts_at,ends_at");
    if (error) { toast.error("Could not load live events"); return; }
    setLiveEventRows(data);
    const map = Object.fromEntries(data.map(r => [r.id, r]));
    setRows(map);
    setDrafts(Object.fromEntries(LIVE_EVENTS.map(e => [e.id, { start: toLocal(map[e.id]?.starts_at ?? null), end: toLocal(map[e.id]?.ends_at ?? null) }])));
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (id: string, enabled: boolean) => {
    if (!isAllowedLiveEvent(id)) { toast.error("Unsupported event type"); return; }
    const d = drafts[id] ?? { start: "", end: "" };
    let starts_at: string | null, ends_at: string | null;
    try {
      starts_at = fromLocal(d.start);
      ends_at = fromLocal(d.end);
    } catch {
      toast.error("Enter valid event times");
      return;
    }
    const durationStart = starts_at ? Date.parse(starts_at) : Date.now();
    if (enabled) {
      if (!ends_at) {
        toast.error("Enabled live events need an end time");
        return;
      }
      const duration = Date.parse(ends_at) - durationStart;
      if (duration < MIN_LIVE_EVENT_DURATION_MS || duration > MAX_LIVE_EVENT_DURATION_MS || Date.parse(ends_at) <= Date.now()) {
        toast.error("Live events must run between five minutes and seven days");
        return;
      }
    }
    if (enabled && (!ends_at || Date.parse(ends_at) - durationStart > 30 * 60_000) &&
      !window.confirm(`Enable ${LIVE_EVENTS.find(event => event.id === id)?.name ?? id} for more than 30 minutes?`)) return;
    if (enabled) {
      const { data: existing, error: existingError } = await supabase.from("live_events").select("id,enabled,starts_at,ends_at,updated_at");
      if (existingError) { toast.error("Could not verify event cooldowns"); return; }
      const prior = existing?.find(event => event.id === id);
      if (prior && Date.now() - Date.parse(prior.updated_at) < 5 * 60_000) {
        toast.error("Wait five minutes before activating this event again");
        return;
      }
      const now = Date.now();
      const activeIds = (existing ?? []).filter(event => event.id !== id && isRowActive(event, now)).map(event => event.id);
      if (hasConflictingLiveEvent(id, activeIds)) {
        toast.error("A conflicting live event is already active");
        return;
      }
    }
    setSaving(id);
    const { data, error } = await supabase.from("live_events")
      .upsert({ id, enabled, starts_at, ends_at, updated_by: userId, updated_at: new Date().toISOString() })
      .select("id").maybeSingle();
    setSaving(null);
    if (error || !data) { toast.error("Save failed — admin or owner rank required"); return; }
    toast.success("Live event saved");
    load();
  };

  const launch = async (id: string) => {
    if (!isAllowedLiveEvent(id)) { toast.error("Unsupported event type"); return; }
    if (!window.confirm(`Launch ${LIVE_EVENTS.find(event => event.id === id)?.name ?? id} for seven days?`)) return;
    const { data: existing, error: existingError } = await supabase.from("live_events").select("id,enabled,updated_at");
    if (existingError) { toast.error("Could not verify event cooldowns"); return; }
    const prior = existing?.find(event => event.id === id);
    if (prior && Date.now() - Date.parse(prior.updated_at) < 5 * 60_000) {
      toast.error("Wait five minutes before activating this event again");
      return;
    }
    setSaving(id);
    const now = new Date();
    const end = new Date(now.getTime() + 7 * 24 * 3600_000);
    const { data: activeEvents, error: conflictError } = await supabase.from("live_events").select("id,enabled,starts_at,ends_at");
    if (conflictError) { setSaving(null); toast.error("Could not verify conflicting events"); return; }
    if (hasConflictingLiveEvent(id, (activeEvents ?? []).filter(event => event.id !== id && isRowActive(event)).map(event => event.id))) {
      setSaving(null);
      toast.error("A conflicting live event is already active");
      return;
    }
    const { data, error } = await supabase.from("live_events")
      .upsert({ id, enabled: true, starts_at: now.toISOString(), ends_at: end.toISOString(), updated_by: userId, updated_at: now.toISOString() })
      .select("id").maybeSingle();
    setSaving(null);
    if (error || !data) { toast.error("Launch failed — admin or owner rank required"); return; }
    toast.success("Event launched for 7 days");
    load();
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Turn events on or off and set when they run. Enabled events must end within seven days; cooldowns apply to every activation. Times use your local clock. Changes reach players within seconds; effects inside a match apply from the next match.</p>
      {LIVE_EVENTS.map(e => {
        const row = rows[e.id]; const d = drafts[e.id] ?? { start: "", end: "" };
        const live = isRowActive(row);
        return (
          <Card key={e.id} className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-bold flex items-center gap-2">{e.emoji} {e.name}
                  {live ? <Badge>Live now</Badge> : row?.enabled ? <Badge variant="secondary">Scheduled / ended</Badge> : <Badge variant="outline">Off</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">{e.description}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={saving === e.id} onClick={() => launch(e.id)}>🚀 Launch</Button>
                <Button size="sm" className="min-w-20 font-bold" variant={row?.enabled ? "default" : "outline"} aria-pressed={!!row?.enabled} disabled={saving === e.id} onClick={() => save(e.id, !row?.enabled)}>{row?.enabled ? "ON" : "OFF"}</Button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end">
              <div><Label className="text-xs">Start</Label><Input type="datetime-local" value={d.start} onChange={ev => setDrafts(p => ({ ...p, [e.id]: { ...d, start: ev.target.value } }))} /></div>
              <div><Label className="text-xs">End</Label><Input type="datetime-local" value={d.end} onChange={ev => setDrafts(p => ({ ...p, [e.id]: { ...d, end: ev.target.value } }))} /></div>
              <Button size="sm" variant="secondary" disabled={saving === e.id} onClick={() => save(e.id, !!row?.enabled)}>Save times</Button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
