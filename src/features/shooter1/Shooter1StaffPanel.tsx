import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Shooter1Controls, type ShooterSettings } from "./Shooter1Controls";
import { canManageShooter } from "./weaponCompatibility";

type Ban = { id: string; username: string; reason: string; expires_at: string | null; created_at: string; lifted_at: string | null };
type Abuse = { id: string; started_by_name: string; started_at: string; ended_at: string | null };
const DURATIONS: Record<string, number | null> = { "1 hour": 1, "1 day": 24, "7 days": 168, "14 days": 336, "Permanent": null };

/** Shooter1 Admin/Owner panel. Bans and admin abuse are separate from FoodFPS's lists. */
export function Shooter1StaffPanel({ role, userId, username, settings, onSettingsChange, onLaunch }: {
  role: string; userId: string; username: string; settings: ShooterSettings; onSettingsChange: (s: ShooterSettings) => void; onLaunch?: () => void;
}) {
  const [bans, setBans] = useState<Ban[]>([]);
  const [abuse, setAbuse] = useState<Abuse[]>([]);
  const [target, setTarget] = useState(""); const [reason, setReason] = useState(""); const [duration, setDuration] = useState("1 day");
  const isOwner = role === "owner";
  const load = useCallback(async () => {
    const [b, a] = await Promise.all([
      supabase.from("shooter1_bans").select("id,username,reason,expires_at,created_at,lifted_at").order("created_at", { ascending: false }).limit(100),
      supabase.from("shooter1_abuse_events").select("id,started_by_name,started_at,ended_at").order("started_at", { ascending: false }).limit(50),
    ]);
    setBans((b.data || []) as Ban[]); setAbuse((a.data || []) as Abuse[]);
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!canManageShooter(role)) return null;

  const ban = async () => {
    const name = target.trim(); if (!name || !reason.trim()) { toast.error("Enter a username and reason"); return; }
    const { data: p } = await supabase.from("profiles").select("user_id,username").ilike("username", name).maybeSingle();
    if (!p) { toast.error("Player not found"); return; }
    const hours = DURATIONS[duration]!;
    const { error } = await supabase.from("shooter1_bans").insert({ user_id: p.user_id, username: p.username, reason: reason.trim(), banned_by: userId, expires_at: hours === null ? null : new Date(Date.now() + hours * 3600_000).toISOString() });
    if (error) { toast.error("Ban failed"); return; }
    toast.success(`${p.username} banned from Shooter1`); setTarget(""); setReason(""); load();
  };
  const lift = async (id: string) => { const { error } = await supabase.from("shooter1_bans").update({ lifted_at: new Date().toISOString() }).eq("id", id); if (error) toast.error("Could not lift ban"); load(); };
  const active = abuse.find(a => !a.ended_at);
  const toggleAbuse = async () => {
    const { error } = active
      ? await supabase.from("shooter1_abuse_events").update({ ended_at: new Date().toISOString() }).eq("id", active.id)
      : await (async () => {
          let name = username;
          if (!name) { const { data } = await supabase.from("profiles").select("username").eq("user_id", userId).maybeSingle(); name = data?.username || "Owner"; }
          return supabase.from("shooter1_abuse_events").insert({ started_by: userId, started_by_name: name });
        })();
    if (error) toast.error("Could not change admin abuse"); load();
  };
  const isActiveBan = (b: Ban) => !b.lifted_at && (!b.expires_at || new Date(b.expires_at) > new Date());

  return <Tabs defaultValue="game">
    <TabsList><TabsTrigger value="game">Game</TabsTrigger><TabsTrigger value="bans">Bans</TabsTrigger><TabsTrigger value="abuse">Admin Abuse</TabsTrigger></TabsList>
    <TabsContent value="game"><Shooter1Controls role={role} settings={settings} onChange={onSettingsChange} onLaunch={onLaunch} /></TabsContent>
    <TabsContent value="bans" className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-4 items-end">
        <div><Label htmlFor="s1-ban-user">Username</Label><Input id="s1-ban-user" value={target} onChange={e => setTarget(e.target.value)} /></div>
        <div><Label htmlFor="s1-ban-reason">Reason</Label><Input id="s1-ban-reason" value={reason} onChange={e => setReason(e.target.value)} /></div>
        <div><Label>Duration</Label><Select value={duration} onValueChange={setDuration}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.keys(DURATIONS).map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
        <Button variant="destructive" onClick={ban}>Ban from Shooter1</Button>
      </div>
      <div className="max-h-72 overflow-y-auto space-y-2">{bans.length === 0 && <p className="text-sm text-muted-foreground">No Shooter1 bans.</p>}{bans.map(b => <div key={b.id} className="flex items-center justify-between rounded border border-border p-2 text-sm">
        <div><b>{b.username}</b> — {b.reason}<div className="text-xs text-muted-foreground">{b.expires_at ? `Until ${new Date(b.expires_at).toLocaleString()}` : "Permanent"}{!isActiveBan(b) && " · ended"}</div></div>
        {isActiveBan(b) && <Button size="sm" variant="outline" onClick={() => lift(b.id)}>Lift</Button>}
      </div>)}</div>
    </TabsContent>
    <TabsContent value="abuse" className="space-y-4">
      {isOwner ? <Button variant={active ? "outline" : "destructive"} onClick={toggleAbuse}>{active ? "Stop Admin Abuse" : "Start Admin Abuse"}</Button> : <p className="text-sm text-muted-foreground">Only owners can start admin abuse.</p>}
      <p className="text-sm">{active ? `Active — started by ${active.started_by_name}` : "Not active"}</p>
      <div className="max-h-60 overflow-y-auto space-y-1 text-sm">{abuse.map(a => <div key={a.id} className="rounded border border-border p-2">{a.started_by_name} · {new Date(a.started_at).toLocaleString()} → {a.ended_at ? new Date(a.ended_at).toLocaleString() : "now"}</div>)}</div>
    </TabsContent>
  </Tabs>;
}

/** Live admin-abuse state for players inside Shooter1 modes. */
export function useShooterAbuseActive() {
  const [activeBy, setActiveBy] = useState<string | null>(null);
  useEffect(() => {
    const check = async () => {
      const { data } = await supabase.from("shooter1_abuse_events").select("started_by_name").is("ended_at", null).order("started_at", { ascending: false }).limit(1).maybeSingle();
      setActiveBy(data?.started_by_name ?? null);
    };
    check();
    const ch = supabase.channel(`shooter1-abuse-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "shooter1_abuse_events" }, check).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);
  return activeBy;
}
