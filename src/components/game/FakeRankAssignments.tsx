import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export const FakeRankAssignments = () => {
  const [username, setUsername] = useState("");
  const [rank, setRank] = useState("fake_admin");
  const [saving, setSaving] = useState(false);
  const [assignments, setAssignments] = useState<{ user_id: string; role: string; username: string }[]>([]);
  const load = async () => {
    const { data, error } = await supabase.from("user_roles").select("user_id, role").in("role", ["fake_admin", "fake_owner"]);
    if (error) { toast.error("Could not load fake ranks"); return; }
    if (!data?.length) { setAssignments([]); return; }
    const { data: profiles, error: profileError } = await supabase.from("profiles").select("user_id, username").in("user_id", data.map(row => row.user_id));
    if (profileError) { toast.error("Could not load player names"); return; }
    setAssignments(data.map(row => ({ ...row, username: profiles?.find(profile => profile.user_id === row.user_id)?.username || "Unknown player" })));
  };
  useEffect(() => { void load(); }, []);
  const assign = async () => {
    if (!username.trim() || saving) return;
    setSaving(true);
    try {
      const { data: profile, error: profileError } = await supabase.from("profiles").select("user_id, username").ilike("username", username.trim().replace(/[\\%_]/g, "\\$&")).maybeSingle();
      if (profileError) throw profileError;
      if (!profile) { toast.error("Player not found"); return; }
      const { error } = await supabase.rpc("assign_fake_rank", { _target_user_id: profile.user_id, _rank: rank });
      if (error) throw error;
      toast.success(rank === "none" ? `Fake rank removed from ${profile.username}` : `${profile.username} is now ${rank === "fake_owner" ? "Fake Owner" : "Fake Admin"}`);
      await load();
    } catch { toast.error("Could not assign fake rank. Real owner rank is required."); }
    finally { setSaving(false); }
  };
  return <div className="space-y-4">
    <h3 className="font-semibold">Fake Ranks</h3>
    <p className="text-sm text-muted-foreground">Fake ranks only imitate controls. Existing real ranks remain unchanged.</p>
    <Label htmlFor="fake-rank-username">Username</Label>
    <Input id="fake-rank-username" value={username} onChange={event => setUsername(event.target.value)} />
    <Label>Rank</Label>
    <Select value={rank} onValueChange={setRank}><SelectTrigger aria-label="Fake rank"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="fake_admin">Fake Admin</SelectItem><SelectItem value="fake_owner">Fake Owner</SelectItem><SelectItem value="none">Remove Fake Rank</SelectItem></SelectContent></Select>
    <Button disabled={saving || !username.trim()} onClick={assign}>{saving ? "Saving…" : "Assign Rank"}</Button>
    <div className="divide-y divide-border">{assignments.map(row => <div key={`${row.user_id}-${row.role}`} className="flex flex-wrap justify-between gap-2 py-3"><span>{row.username}</span><span className="text-sm text-muted-foreground">{row.role === "fake_owner" ? "Fake Owner" : "Fake Admin"}</span></div>)}</div>
  </div>;
};