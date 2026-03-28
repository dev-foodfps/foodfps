import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { X, Ban, Gift, Users, FlaskConical, Search, Mic, Flag, Check, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ModPanelProps {
  open: boolean;
  onClose: () => void;
}

interface UserData {
  id: string;
  user_id: string;
  username: string;
  total_score: number;
  isBanned?: boolean;
  isBetaTester?: boolean;
}

interface VoiceReport {
  id: string;
  reporter_id: string;
  reported_user_id: string;
  reported_username: string;
  channel_id: string | null;
  reason: string;
  created_at: string;
  reviewed: boolean;
}

export const ModPanel = ({ open, onClose }: ModPanelProps) => {
  const [users, setUsers] = useState<UserData[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [banModalOpen, setBanModalOpen] = useState(false);
  const [banTarget, setBanTarget] = useState<UserData | null>(null);
  const [banHours, setBanHours] = useState("");
  const [banReason, setBanReason] = useState("");
  const [banPermanent, setBanPermanent] = useState(false);
  const [giftTarget, setGiftTarget] = useState("");
  const [giftCoins, setGiftCoins] = useState("");
  const [giftGems, setGiftGems] = useState("");
  const [giftGold, setGiftGold] = useState("");
  const [voiceReports, setVoiceReports] = useState<VoiceReport[]>([]);

  useEffect(() => {
    if (open) {
      loadUsers();
      loadVoiceReports();
    }
  }, [open]);

  const loadUsers = async () => {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, user_id, username, total_score")
      .order("username");

    if (!profiles) return;

    const { data: bans } = await supabase
      .from("bans")
      .select("user_id")
      .gt("expires_at", new Date().toISOString());

    const { data: betaTesters } = await supabase
      .from("beta_testers")
      .select("user_id");

    const bannedIds = new Set(bans?.map(b => b.user_id) || []);
    const betaIds = new Set(betaTesters?.map(b => b.user_id) || []);

    setUsers(profiles.map(p => ({
      ...p,
      isBanned: bannedIds.has(p.user_id),
      isBetaTester: betaIds.has(p.user_id),
    })));
  };

  const loadVoiceReports = async () => {
    const { data } = await supabase
      .from("voice_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    setVoiceReports((data || []) as VoiceReport[]);
  };

  const confirmBan = async () => {
    if (!banTarget || (!banPermanent && !banHours)) {
      toast.error("Please enter hours or select permanent");
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const hours = banPermanent ? 999999 : parseInt(banHours);
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + hours);

    const { error } = await supabase.from("bans").insert({
      user_id: banTarget.user_id,
      banned_by: user.id,
      hours,
      reason: banReason || (banPermanent ? "Permanently banned by moderator" : "Banned by moderator"),
      expires_at: expiresAt.toISOString(),
    });

    if (error) {
      toast.error("Failed to ban user");
    } else {
      toast.success(`${banTarget.username} has been ${banPermanent ? "permanently " : ""}banned`);
      setBanModalOpen(false);
      setBanTarget(null);
      setBanHours("");
      setBanReason("");
      setBanPermanent(false);
      loadUsers();
    }
  };

  const unbanUser = async (user: UserData) => {
    await supabase.from("bans").delete().eq("user_id", user.user_id);
    toast.success(`${user.username} has been unbanned`);
    loadUsers();
  };

  const toggleBetaTester = async (user: UserData) => {
    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (!currentUser) return;

    if (user.isBetaTester) {
      await supabase.from("beta_testers").delete().eq("user_id", user.user_id);
      toast.success(`Beta tester removed: ${user.username}`);
    } else {
      await supabase.from("beta_testers").insert({
        user_id: user.user_id,
        granted_by: currentUser.id,
      });
      toast.success(`Beta tester added: ${user.username}`);
    }
    loadUsers();
  };

  const handleGiftCurrency = async () => {
    if (!giftTarget) {
      toast.error("Enter a username");
      return;
    }
    const coins = parseInt(giftCoins) || 0;
    const gems = parseInt(giftGems) || 0;
    const gold = parseInt(giftGold) || 0;
    if (coins === 0 && gems === 0 && gold === 0) {
      toast.error("Enter at least one currency amount");
      return;
    }

    const { data, error } = await supabase.rpc("gift_currency", {
      _target_username: giftTarget,
      _coins: coins,
      _gems: gems,
      _gold: gold,
    });

    if (error || !data) {
      toast.error("Failed to gift currency. Check the username.");
    } else {
      toast.success(`Gifted ${coins} coins, ${gems} gems, ${gold} gold to ${giftTarget}`);
      setGiftTarget("");
      setGiftCoins("");
      setGiftGems("");
      setGiftGold("");
    }
  };

  const markReportReviewed = async (reportId: string) => {
    const { error } = await supabase
      .from("voice_reports")
      .update({ reviewed: true })
      .eq("id", reportId);
    if (error) { toast.error("Failed to update report"); return; }
    toast.success("Report marked as reviewed");
    loadVoiceReports();
  };

  const banFromReport = (report: VoiceReport) => {
    // Find the user in the users list, or create a temporary target
    const found = users.find(u => u.user_id === report.reported_user_id);
    setBanTarget(found || {
      id: report.id,
      user_id: report.reported_user_id,
      username: report.reported_username,
      total_score: 0,
    });
    setBanReason(`Voice chat violation: ${report.reason}`);
    setBanModalOpen(true);
  };

  const filteredUsers = users.filter(u =>
    u.username.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const unreviewedCount = voiceReports.filter(r => !r.reviewed).length;

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl max-h-[90vh] bg-card border-border flex flex-col">
          <div className="flex items-center justify-between p-4 border-b border-border">
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <Ban className="w-5 h-5 text-orange-400" />
              Moderator Panel
            </h2>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>

          <Tabs defaultValue="users" className="flex-1 flex flex-col overflow-hidden">
            <TabsList className="mx-4 mt-2">
              <TabsTrigger value="users"><Users className="w-3 h-3 mr-1" />Users</TabsTrigger>
              <TabsTrigger value="gift"><Gift className="w-3 h-3 mr-1" />Gift</TabsTrigger>
              <TabsTrigger value="beta"><FlaskConical className="w-3 h-3 mr-1" />Beta</TabsTrigger>
              <TabsTrigger value="voice" className="relative">
                <Mic className="w-3 h-3 mr-1" />Voice Reports
                {unreviewedCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                    {unreviewedCount}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="users" className="flex-1 overflow-hidden px-4 pb-4">
              <div className="flex gap-2 mb-3">
                <div className="relative flex-1">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
                  <Input
                    placeholder="Search users..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-7 h-8 text-xs"
                  />
                </div>
              </div>
              <ScrollArea className="h-[50vh]">
                <div className="space-y-1">
                  {filteredUsers.map(u => (
                    <div key={u.id} className="flex items-center justify-between p-2 rounded bg-secondary/50 hover:bg-secondary">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground">{u.username}</span>
                        {u.isBanned && (
                          <span className="text-[10px] bg-destructive/20 text-destructive px-1.5 py-0.5 rounded">BANNED</span>
                        )}
                        {u.isBetaTester && (
                          <span className="text-[10px] bg-yellow-500/20 text-yellow-500 px-1.5 py-0.5 rounded">BETA</span>
                        )}
                      </div>
                      <div className="flex gap-1">
                        {u.isBanned ? (
                          <Button size="sm" variant="outline" className="h-6 text-[10px]" onClick={() => unbanUser(u)}>
                            Unban
                          </Button>
                        ) : (
                          <Button size="sm" variant="destructive" className="h-6 text-[10px]" onClick={() => {
                            setBanTarget(u);
                            setBanModalOpen(true);
                          }}>
                            Ban
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant={u.isBetaTester ? "secondary" : "outline"}
                          className="h-6 text-[10px]"
                          onClick={() => toggleBetaTester(u)}
                        >
                          {u.isBetaTester ? "Remove Beta" : "Add Beta"}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="gift" className="px-4 pb-4">
              <Card className="p-4 bg-secondary/30 border-border space-y-3">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Gift className="w-4 h-4 text-yellow-400" /> Gift Currency
                </h3>
                <Input
                  placeholder="Target username"
                  value={giftTarget}
                  onChange={(e) => setGiftTarget(e.target.value)}
                  className="h-8 text-xs"
                />
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="text-xs text-muted-foreground">Coins</Label>
                    <Input type="number" value={giftCoins} onChange={(e) => setGiftCoins(e.target.value)} className="h-8 text-xs" />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Gems</Label>
                    <Input type="number" value={giftGems} onChange={(e) => setGiftGems(e.target.value)} className="h-8 text-xs" />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Gold</Label>
                    <Input type="number" value={giftGold} onChange={(e) => setGiftGold(e.target.value)} className="h-8 text-xs" />
                  </div>
                </div>
                <Button onClick={handleGiftCurrency} className="w-full h-8 text-xs">
                  Send Gift
                </Button>
              </Card>
            </TabsContent>

            <TabsContent value="beta" className="flex-1 overflow-hidden px-4 pb-4">
              <ScrollArea className="h-[50vh]">
                <div className="space-y-1">
                  {users.filter(u => u.isBetaTester).map(u => (
                    <div key={u.id} className="flex items-center justify-between p-2 rounded bg-secondary/50">
                      <span className="text-sm font-medium text-foreground">{u.username}</span>
                      <Button size="sm" variant="secondary" className="h-6 text-[10px]" onClick={() => toggleBetaTester(u)}>
                        Remove Beta
                      </Button>
                    </div>
                  ))}
                  {users.filter(u => u.isBetaTester).length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">No beta testers assigned</p>
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="voice" className="flex-1 overflow-hidden px-4 pb-4">
              <ScrollArea className="h-[50vh]">
                <div className="space-y-2">
                  {voiceReports.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-8">No voice chat reports</p>
                  )}
                  {voiceReports.map(report => (
                    <div
                      key={report.id}
                      className={`p-3 rounded-lg border ${
                        report.reviewed
                          ? "bg-secondary/20 border-border opacity-60"
                          : "bg-destructive/5 border-destructive/30"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Flag className="w-3 h-3 text-destructive flex-shrink-0" />
                            <span className="text-sm font-bold text-foreground">{report.reported_username}</span>
                            {report.reviewed && (
                              <span className="text-[9px] bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded">REVIEWED</span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 break-words">{report.reason}</p>
                          <p className="text-[10px] text-muted-foreground mt-1">
                            {new Date(report.created_at).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex flex-col gap-1 flex-shrink-0">
                          {!report.reviewed && (
                            <>
                              <Button
                                size="sm"
                                variant="destructive"
                                className="h-6 text-[10px]"
                                onClick={() => banFromReport(report)}
                              >
                                <Ban className="w-3 h-3 mr-1" /> Ban
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                className="h-6 text-[10px]"
                                onClick={() => markReportReviewed(report.id)}
                              >
                                <Check className="w-3 h-3 mr-1" /> Dismiss
                              </Button>
                            </>
                          )}
                          {report.reviewed && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 text-[10px]"
                              onClick={() => banFromReport(report)}
                            >
                              <Eye className="w-3 h-3 mr-1" /> Re-ban
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </Card>
      </div>

      {/* Ban modal */}
      <Dialog open={banModalOpen} onOpenChange={setBanModalOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle>Ban {banTarget?.username}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Switch checked={banPermanent} onCheckedChange={setBanPermanent} />
              <Label>Permanent Ban</Label>
            </div>
            {!banPermanent && (
              <Input
                type="number"
                placeholder="Hours"
                value={banHours}
                onChange={(e) => setBanHours(e.target.value)}
                className="h-8 text-xs"
              />
            )}
            <Input
              placeholder="Reason (optional)"
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
              className="h-8 text-xs"
            />
            <div className="flex gap-2">
              <Button variant="destructive" onClick={confirmBan} className="flex-1 h-8 text-xs">
                Confirm Ban
              </Button>
              <Button variant="outline" onClick={() => setBanModalOpen(false)} className="flex-1 h-8 text-xs">
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
