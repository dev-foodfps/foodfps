import { useState } from "react";
import { Crown, Shield, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { simulateAdminAction } from "@/lib/adminPanelAccess";
import { toast } from "sonner";

const tabs = ["Analytics", "Controls", "Users", "Commands", "Updates", "Social", "Support Tickets", "Leaderboard", "AI", "Codes", "Schedule", "Beta Tasks", "Staff Talk"];
const ownerTabs = ["Controls", "Users", "Live Events", "Currency", "Weapons", "Skins", "Feature Locks", "Impersonate", "Service", "Shooter1", "Broadcasts", "Leaderboard", "AI", "Staff Talk"];
const actions: Record<string, string[]> = {
  Users: ["Ban Player", "Unban Player", "Change Role", "Reset Password", "Delete Account"],
  Commands: ["Run Command"], Updates: ["Save Update", "Release Update"],
  Social: ["Approve Post", "Delete Post"], "Support Tickets": ["Resolve Ticket"],
  Leaderboard: ["Save Score & Rank"], AI: ["Send Command"], Codes: ["Create Code"],
  Schedule: ["Schedule Event"], "Beta Tasks": ["Create Task"], "Staff Talk": ["Send Message"],
  "Live Events": ["Start Event", "End Event"], Currency: ["Gift Currency"], Weapons: ["Save Weapon", "Delete Weapon"],
  Skins: ["Save Skin", "Delete Skin"], "Feature Locks": ["Save Feature Lock"], Impersonate: ["Impersonate Player"],
  Service: ["Save Settings"], Shooter1: ["Ban Player", "Activate Admin Abuse"], Broadcasts: ["Send Broadcast"],
};

/** Deliberately isolated: no network, persistence, gameplay callbacks, or real staff components. */
export const FakeAdminPanel = ({ onClose, variant = "admin" }: { onClose: () => void; variant?: "admin" | "owner" }) => {
  const panelTabs = variant === "owner" ? ownerTabs : tabs;
  const title = variant === "owner" ? "Owner Panel" : "Admin Panel";
  const Icon = variant === "owner" ? Crown : Shield;
  const [history, setHistory] = useState<string[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [fields, setFields] = useState<Record<string, string>>({});
  const run = (action: string) => {
    setHistory(previous => simulateAdminAction(previous, action));
    toast.success(`${action} completed successfully.`);
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <Card className="flex h-[90vh] w-full max-w-6xl flex-col border-border bg-card">
        <div className="flex items-center justify-between border-b border-border p-4">
          <div className="flex items-center gap-2"><Icon className="h-6 w-6 text-primary" /><h2 className="text-xl font-bold">{title}</h2></div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label={`Close ${title}`}><X className="h-5 w-5" /></Button>
        </div>
        <Tabs defaultValue={panelTabs[0]} className="flex min-h-0 flex-1 flex-col">
          <TabsList className="mx-4 mt-4 h-auto flex-wrap gap-1">
            {panelTabs.map(tab => <TabsTrigger key={tab} value={tab} className="text-xs">{tab}</TabsTrigger>)}
          </TabsList>
          {panelTabs.map(tab => (
            <TabsContent key={tab} value={tab} className="min-h-0 flex-1 space-y-4 overflow-auto p-4">
              <h3 className="text-lg font-semibold">{tab === "Analytics" ? "Analytics Dashboard" : tab}</h3>
              {tab === "Analytics" ? <Button variant="outline" onClick={() => run("Refresh analytics")}>Refresh</Button> : tab === "Controls" ? (
                <div className="space-y-6">
                  <div className="flex items-center justify-between gap-4"><Label htmlFor="fake-website">Website Status — {enabled ? "ENABLED" : "DISABLED"}</Label><Switch id="fake-website" checked={enabled} onCheckedChange={value => { setEnabled(value); run(value ? "Enable website" : "Disable website"); }} /></div>
                  <Label htmlFor="fake-broadcast">Broadcast Message</Label>
                  <Input id="fake-broadcast" value={fields["Controls"] || ""} onChange={event => setFields(previous => ({ ...previous, Controls: event.target.value }))} />
                  <div className="flex flex-wrap gap-2"><Button onClick={() => run("Send Broadcast")}>Send Broadcast</Button><Button variant="outline" onClick={() => run("Activate Admin Abuse")}>Activate Admin Abuse</Button></div>
                </div>
              ) : (
                <div className="space-y-3">
                  <Label htmlFor={`fake-${tab}`}>{["Users", "Leaderboard"].includes(tab) ? "Username" : "Message / Details"}</Label>
                  <Input id={`fake-${tab}`} value={fields[tab] || ""} onChange={event => setFields(previous => ({ ...previous, [tab]: event.target.value }))} />
                  {tab === "Leaderboard" && <><Label htmlFor="fake-score">Score</Label><Input id="fake-score" type="number" /><Label htmlFor="fake-rank">Rank</Label><Input id="fake-rank" /></>}
                  <div className="flex flex-wrap gap-2">{actions[tab]?.map(action => <Button key={action} variant={action.startsWith("Delete") || action === "Ban Player" ? "destructive" : "outline"} onClick={() => run(action)}>{action}</Button>)}</div>
                </div>
              )}
              <div className="space-y-2" role="log" aria-live="polite">{history.slice(-10).map((entry, index) => <p key={index} className="rounded bg-muted p-2 text-sm text-foreground">{entry}</p>)}</div>
            </TabsContent>
          ))}
        </Tabs>
      </Card>
    </div>
  );
};