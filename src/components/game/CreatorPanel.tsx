import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Hammer, Crosshair, Calendar, Palette, Ticket, Gamepad2, Megaphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { WeaponEditorPanel } from "./WeaponEditorPanel";
import { SkinEditor } from "./SkinEditor";
import { RedeemCodesPanel } from "./RedeemCodesPanel";
import { GamemodeCreator } from "./GamemodeCreator";

interface CreatorPanelProps {
  open: boolean;
  onClose: () => void;
}

// Creator Panel — gives the `creator` role (and admins/owners) one place
// to build weapons, gamemodes, events (broadcasts), and skins + redeem codes.
// Each tab embeds or launches the existing editor for that domain so
// behavior stays consistent with the Owner / Admin panels.
export const CreatorPanel = ({ open, onClose }: CreatorPanelProps) => {
  const [gamemodeOpen, setGamemodeOpen] = useState(false);
  const [allowed, setAllowed] = useState<boolean | null>(null);

  // Verify the viewer holds creator/admin/owner before exposing tabs.
  // All creators currently get access to every tab.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { if (!cancelled) setAllowed(false); return; }
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      const roles = (data || []).map((r: any) => r.role);
      const ok = roles.some((r: string) => r === "creator" || r === "admin" || r === "owner");
      if (!cancelled) setAllowed(ok);
    })();
    return () => { cancelled = true; };
  }, [open]);

  // ---- Events tab state (uses the existing broadcasts table) ----
  const [eventTitle, setEventTitle] = useState("");
  const [eventMessage, setEventMessage] = useState("");
  const [eventMinutes, setEventMinutes] = useState("60");
  const [posting, setPosting] = useState(false);
  const [recentEvents, setRecentEvents] = useState<any[]>([]);

  const loadRecent = async () => {
    const { data } = await supabase
      .from("broadcasts")
      .select("id, title, message, expires_at, created_at")
      .order("created_at", { ascending: false })
      .limit(8);
    setRecentEvents(data || []);
  };

  useEffect(() => {
    if (open) loadRecent();
  }, [open]);

  const postEvent = async () => {
    if (!eventMessage.trim()) {
      toast.error("Add an event message first.");
      return;
    }
    setPosting(true);
    try {
      const minutes = Math.max(1, Math.min(1440, parseInt(eventMinutes) || 60));
      const expires = new Date();
      expires.setMinutes(expires.getMinutes() + minutes);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Not authenticated");
        return;
      }
      const { error } = await supabase.from("broadcasts").insert({
        title: eventTitle || "Event",
        message: eventMessage,
        expires_at: expires.toISOString(),
        created_by: user.id,
        is_active: true,
      } as any);
      if (error) throw error;
      toast.success("Event broadcast posted.");
      setEventTitle("");
      setEventMessage("");
      loadRecent();
    } catch (err: any) {
      toast.error(err?.message || "Failed to post event");
    } finally {
      setPosting(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Hammer className="w-5 h-5 text-primary" /> Creator Panel
            </DialogTitle>
          </DialogHeader>

          {allowed === false ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              You need the Creator rank (or higher) to use this panel.
            </div>
          ) : allowed === null ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Checking permissions…</div>
          ) : (


          <Tabs defaultValue="weapons" className="flex-1 flex flex-col overflow-hidden">
            <TabsList className="grid grid-cols-4 w-full">
              <TabsTrigger value="weapons" className="gap-1">
                <Crosshair className="w-4 h-4" /> Weapons
              </TabsTrigger>
              <TabsTrigger value="gamemodes" className="gap-1">
                <Gamepad2 className="w-4 h-4" /> Gamemodes
              </TabsTrigger>
              <TabsTrigger value="events" className="gap-1">
                <Calendar className="w-4 h-4" /> Events
              </TabsTrigger>
              <TabsTrigger value="skins" className="gap-1">
                <Palette className="w-4 h-4" /> Skins &amp; Codes
              </TabsTrigger>
            </TabsList>

            <div className="flex-1 min-h-0 overflow-y-auto mt-2 pr-2">
              <TabsContent value="weapons" className="mt-0">
                <WeaponEditorPanel />
              </TabsContent>

              <TabsContent value="gamemodes" className="mt-0 space-y-3">
                <Card className="p-4 space-y-3">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <Gamepad2 className="w-4 h-4" /> Build a Custom Gamemode
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Define parameters and let AI generate a unique gamemode players can launch.
                  </p>
                  <Button onClick={() => setGamemodeOpen(true)} className="w-full">
                    Open Gamemode Creator
                  </Button>
                </Card>
              </TabsContent>

              <TabsContent value="events" className="mt-0 space-y-3">
                <Card className="p-4 space-y-3">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <Megaphone className="w-4 h-4" /> Post a Live Event
                  </h3>
                  <div className="space-y-2">
                    <Label className="text-xs">Title</Label>
                    <Input
                      placeholder="Double XP Weekend"
                      value={eventTitle}
                      onChange={(e) => setEventTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Message</Label>
                    <Textarea
                      placeholder="All players earn 2x XP for the next hour!"
                      value={eventMessage}
                      onChange={(e) => setEventMessage(e.target.value)}
                      rows={3}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Duration (minutes, max 1440)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={1440}
                      value={eventMinutes}
                      onChange={(e) => setEventMinutes(e.target.value)}
                    />
                  </div>
                  <Button onClick={postEvent} disabled={posting} className="w-full">
                    {posting ? "Posting…" : "Broadcast Event"}
                  </Button>
                </Card>

                <Card className="p-3 space-y-1">
                  <h4 className="text-xs font-bold text-muted-foreground">Recent events</h4>
                  {recentEvents.length === 0 && (
                    <p className="text-xs text-muted-foreground">No events posted yet.</p>
                  )}
                  {recentEvents.map((e) => (
                    <div key={e.id} className="text-xs border-b border-border/60 py-1">
                      <div className="font-bold">{e.title}</div>
                      <div className="text-muted-foreground truncate">{e.message}</div>
                    </div>
                  ))}
                </Card>
              </TabsContent>

              <TabsContent value="skins" className="mt-0 space-y-3">
                <Card className="p-3">
                  <h3 className="font-bold text-sm flex items-center gap-2 mb-2">
                    <Palette className="w-4 h-4" /> Skin Editor
                  </h3>
                  <SkinEditor onSave={() => toast.success("Skin saved")} />
                </Card>
                <Card className="p-3">
                  <h3 className="font-bold text-sm flex items-center gap-2 mb-2">
                    <Ticket className="w-4 h-4" /> Redeem Codes
                  </h3>
                  <RedeemCodesPanel />
                </Card>
              </TabsContent>
            </div>
          </Tabs>
          )}
        </DialogContent>
      </Dialog>

      <GamemodeCreator open={gamemodeOpen} onOpenChange={setGamemodeOpen} />
    </>
  );
};
