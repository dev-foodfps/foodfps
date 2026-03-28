import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Mic, MicOff, PhoneOff, Plus, Users, Globe, Lock, Volume2, VolumeX, Flag, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useVoiceChat } from "@/hooks/useVoiceChat";

interface VoiceChatModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  username: string;
}

interface VoiceChannel {
  id: string;
  name: string;
  creator_id: string;
  is_public: boolean;
  created_at: string;
}

export const VoiceChatModal = ({ open, onOpenChange, userId, username }: VoiceChatModalProps) => {
  const [channels, setChannels] = useState<VoiceChannel[]>([]);
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelPublic, setNewChannelPublic] = useState(true);
  const [inviteUsername, setInviteUsername] = useState("");
  const [reportTarget, setReportTarget] = useState<{ userId: string; username: string } | null>(null);
  const [reportReason, setReportReason] = useState("");

  const voice = useVoiceChat(userId, username);

  useEffect(() => {
    if (open) loadChannels();
  }, [open]);

  const loadChannels = async () => {
    const { data: publicChannels } = await supabase
      .from("voice_channels")
      .select("*")
      .eq("is_public", true)
      .order("created_at", { ascending: false })
      .limit(20);

    const { data: memberChannels } = await supabase
      .from("voice_channel_members")
      .select("channel_id")
      .eq("user_id", userId);

    const memberChannelIds = (memberChannels || []).map(m => m.channel_id);

    let privateChannels: VoiceChannel[] = [];
    if (memberChannelIds.length > 0) {
      const { data } = await supabase
        .from("voice_channels")
        .select("*")
        .in("id", memberChannelIds)
        .eq("is_public", false);
      privateChannels = (data || []) as VoiceChannel[];
    }

    const { data: ownChannels } = await supabase
      .from("voice_channels")
      .select("*")
      .eq("creator_id", userId)
      .eq("is_public", false);

    const all = [...(publicChannels || []), ...privateChannels, ...(ownChannels || [])] as VoiceChannel[];
    const uniqueMap = new Map<string, VoiceChannel>();
    all.forEach(c => uniqueMap.set(c.id, c));
    setChannels(Array.from(uniqueMap.values()));
  };

  const createChannel = async () => {
    const trimmed = newChannelName.trim();
    if (!trimmed) { toast.error("Channel name required"); return; }
    if (trimmed.length > 30) { toast.error("Channel name too long (max 30)"); return; }

    const { data, error } = await supabase
      .from("voice_channels")
      .insert({ name: trimmed, creator_id: userId, is_public: newChannelPublic })
      .select()
      .single();

    if (error) { toast.error("Failed to create channel"); return; }
    toast.success(`Channel "${trimmed}" created!`);
    setNewChannelName("");
    setShowCreateChannel(false);
    loadChannels();
  };

  const deleteChannel = async (channelId: string) => {
    const { error } = await supabase.from("voice_channels").delete().eq("id", channelId);
    if (error) { toast.error("Failed to delete channel"); return; }
    toast.success("Channel deleted");
    if (voice.currentChannel === channelId) voice.leaveChannel();
    loadChannels();
  };

  const joinChannel = async (channelId: string) => {
    try {
      await voice.joinChannel(channelId);
      toast.success("Connected to voice channel!");
    } catch {
      toast.error("Failed to connect. Check microphone permissions.");
    }
  };

  const inviteToChannel = async (channelId: string) => {
    const trimmed = inviteUsername.trim();
    if (!trimmed) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select("user_id, username")
      .ilike("username", trimmed)
      .single();

    if (!profile) { toast.error("User not found"); return; }

    const { error } = await supabase
      .from("voice_channel_members")
      .insert({
        channel_id: channelId,
        user_id: profile.user_id,
        username: profile.username,
        invited_by: userId,
      });

    if (error) {
      if (error.code === "23505") toast.error("User already invited");
      else toast.error("Failed to invite user");
      return;
    }

    toast.success(`Invited ${profile.username}!`);
    setInviteUsername("");
  };

  const submitReport = async () => {
    if (!reportTarget || !reportReason.trim()) return;

    const { error } = await supabase.from("voice_reports").insert({
      reporter_id: userId,
      reported_user_id: reportTarget.userId,
      reported_username: reportTarget.username,
      channel_id: voice.currentChannel,
      reason: reportReason.trim(),
    });

    if (error) { toast.error("Failed to submit report"); return; }
    toast.success("Report submitted. A moderator will review it.");
    setReportTarget(null);
    setReportReason("");
  };

  return (
    <Dialog open={open} onOpenChange={(v) => {
      if (!v && voice.isConnected) {
      }
      onOpenChange(v);
    }}>
      <DialogContent className="sm:max-w-md border-border bg-card max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground flex items-center gap-2">
            <Mic className="w-5 h-5 text-primary" />
            Voice Chat
            {voice.isConnected && (
              <span className="text-xs bg-green-500/20 text-green-400 px-2 py-0.5 rounded-full">Connected</span>
            )}
          </DialogTitle>
        </DialogHeader>

        {voice.isConnected && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                {channels.find(c => c.id === voice.currentChannel)?.name || "Channel"}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={voice.isMicOn ? "default" : "destructive"}
                  onClick={voice.toggleMic}
                >
                  {voice.isMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </Button>
                <Button size="sm" variant="destructive" onClick={() => { voice.leaveChannel(); }}>
                  <PhoneOff className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs text-muted-foreground font-medium">Connected ({voice.connectedUsers.length + 1})</div>
              <div className="bg-secondary/50 rounded-lg p-2 space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-foreground font-medium">{username} (You)</span>
                  {voice.isMicOn ? <Mic className="w-3 h-3 text-green-400" /> : <MicOff className="w-3 h-3 text-red-400" />}
                </div>
                {voice.connectedUsers.map(u => (
                  <div key={u.userId} className="flex items-center justify-between text-sm">
                    <span className="text-foreground">{u.username}</span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => voice.muteUser(u.userId)}
                        className="p-1 rounded hover:bg-secondary"
                        title={u.isMuted ? "Unmute" : "Mute"}
                      >
                        {u.isMuted ? <VolumeX className="w-3 h-3 text-red-400" /> : <Volume2 className="w-3 h-3 text-green-400" />}
                      </button>
                      <button
                        onClick={() => setReportTarget({ userId: u.userId, username: u.username })}
                        className="p-1 rounded hover:bg-destructive/20"
                        title="Report"
                      >
                        <Flag className="w-3 h-3 text-muted-foreground" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {voice.currentChannel && channels.find(c => c.id === voice.currentChannel && !c.is_public && c.creator_id === userId) && (
              <div className="flex gap-2">
                <Input
                  placeholder="Invite username..."
                  value={inviteUsername}
                  onChange={e => setInviteUsername(e.target.value)}
                  className="text-sm"
                  maxLength={50}
                />
                <Button size="sm" onClick={() => inviteToChannel(voice.currentChannel!)}>
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            )}

            {reportTarget && (
              <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 space-y-2">
                <div className="text-sm font-medium text-foreground">Report {reportTarget.username}</div>
                <Input
                  placeholder="Reason for report..."
                  value={reportReason}
                  onChange={e => setReportReason(e.target.value)}
                  maxLength={200}
                  className="text-sm"
                />
                <div className="flex gap-2">
                  <Button size="sm" variant="destructive" onClick={submitReport} disabled={!reportReason.trim()}>
                    Submit Report
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => { setReportTarget(null); setReportReason(""); }}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {!voice.isConnected && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Available Channels</span>
              <Button size="sm" variant="secondary" onClick={() => setShowCreateChannel(!showCreateChannel)}>
                <Plus className="w-4 h-4 mr-1" /> Create
              </Button>
            </div>

            {showCreateChannel && (
              <div className="bg-secondary/50 rounded-lg p-3 space-y-2">
                <Input
                  placeholder="Channel name..."
                  value={newChannelName}
                  onChange={e => setNewChannelName(e.target.value)}
                  maxLength={30}
                  className="text-sm"
                />
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setNewChannelPublic(true)}
                    className={`flex items-center gap-1 text-xs px-2 py-1 rounded ${newChannelPublic ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
                  >
                    <Globe className="w-3 h-3" /> Public
                  </button>
                  <button
                    onClick={() => setNewChannelPublic(false)}
                    className={`flex items-center gap-1 text-xs px-2 py-1 rounded ${!newChannelPublic ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
                  >
                    <Lock className="w-3 h-3" /> Private
                  </button>
                </div>
                <Button size="sm" variant="gaming" onClick={createChannel} className="w-full">
                  Create Channel
                </Button>
              </div>
            )}

            <ScrollArea className="max-h-[40vh]">
              <div className="space-y-2">
                {channels.length === 0 && (
                  <div className="text-center text-muted-foreground text-sm py-8">
                    No channels yet. Create one to get started!
                  </div>
                )}
                {channels.map(ch => (
                  <div
                    key={ch.id}
                    className="flex items-center justify-between bg-secondary/30 rounded-lg p-3 hover:bg-secondary/50 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      {ch.is_public ? <Globe className="w-4 h-4 text-green-400" /> : <Lock className="w-4 h-4 text-amber-400" />}
                      <div>
                        <div className="text-sm font-medium text-foreground">{ch.name}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {ch.is_public ? "Public" : "Private"}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="gaming" onClick={() => joinChannel(ch.id)}>
                        <Mic className="w-3 h-3 mr-1" /> Join
                      </Button>
                      {ch.creator_id === userId && (
                        <Button size="sm" variant="destructive" onClick={() => deleteChannel(ch.id)}>
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
