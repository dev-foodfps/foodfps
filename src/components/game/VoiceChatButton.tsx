import { useState, useEffect, useCallback, useRef, useSyncExternalStore } from "react";
import { Mic, MicOff, PhoneOff, Volume2, VolumeX, Flag, ChevronUp, ChevronDown, Plus, Globe, Lock, Trash2, Users, Megaphone, Send } from "lucide-react";
import { VOICE_PRESETS, VOICE_PITCH_MIN, VOICE_PITCH_MAX, getVoicePitch, setVoicePitch } from "@/lib/voiceChanger";
import * as toAllVoice from "@/lib/toAllVoice";
import { containsProfanity } from "./GlobalChat";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { VoiceTermsModal } from "./VoiceTermsModal";
import { useVoiceChat } from "@/hooks/useVoiceChat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";

interface VoiceChatButtonProps {
  userId: string;
  username: string;
  userRole?: string;
}

interface VoiceChannel {
  id: string;
  name: string;
  creator_id: string;
  is_public: boolean;
}

const PUBLIC_CHANNEL_ID = "public-voice-lobby";

export const VoiceChatButton = ({ userId, username, userRole = "user" }: VoiceChatButtonProps) => {
  const [voiceTermsAccepted, setVoiceTermsAccepted] = useState<boolean | null>(null);
  const [showVoiceTerms, setShowVoiceTerms] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const [channels, setChannels] = useState<VoiceChannel[]>([]);
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelPublic, setNewChannelPublic] = useState(true);
  const [inviteUsername, setInviteUsername] = useState("");
  const [reportTarget, setReportTarget] = useState<{ userId: string; username: string } | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [featureLocked, setFeatureLocked] = useState(false);

  const voice = useVoiceChat(userId, username);
  const toAll = useSyncExternalStore(toAllVoice.subscribeToAll, toAllVoice.getToAllSnapshot);
  const [pitch, setPitch] = useState(getVoicePitch());
  const [targetMode, setTargetMode] = useState<"all" | "specific">("all");
  const [targetInput, setTargetInput] = useState("");
  const [ttsText, setTtsText] = useState("");

  // Stop broadcasting to everyone when this control goes away (e.g. entering a match)
  useEffect(() => () => toAllVoice.stopSpeaking(), []);

  const changePitch = (r: number) => { setVoicePitch(r); setPitch(getVoicePitch()); };

  const currentTargets = (): toAllVoice.Targets =>
    targetMode === "all" ? null : toAllVoice.normalizeTargets(targetInput);

  const joinToAll = async () => {
    if (targetMode === "specific" && !toAllVoice.normalizeTargets(targetInput)) {
      toast.error("Enter at least one username, or choose Everyone");
      return;
    }
    if (voice.isConnected) voice.leaveChannel();
    try {
      await toAllVoice.startSpeaking(currentTargets());
      toast.success("📢 Talking in To All");
    } catch (err: any) {
      toast.error(err?.name === "NotAllowedError" ? "Microphone access denied." : (err?.message || "Failed to join To All"));
    }
  };

  const applyTargets = () => {
    const t = currentTargets();
    if (targetMode === "specific" && !t) { toast.error("Enter at least one username"); return; }
    toAllVoice.setTargets(t);
    toast.success(t ? `Now talking to: ${t.join(", ")}` : "Now talking to everyone");
  };

  const sendTts = () => {
    const text = ttsText.trim();
    if (!text) return;
    if (containsProfanity(text)) { toast.error("Message blocked for inappropriate language"); return; }
    if (targetMode === "specific" && !toAllVoice.normalizeTargets(targetInput)) { toast.error("Enter at least one username"); return; }
    const res = toAllVoice.sendTts(text, currentTargets());
    if (res === "rate") toast.error("Slow down — max 5 messages every 10 seconds");
    else if (res === "offline") toast.error("To All is still connecting, try again");
    else if (res === "ok") { setTtsText(""); toast.success("🔊 Spoken"); }
  };

  const ROLE_HIERARCHY: Record<string, number> = { user: 0, beta_tester: 1, moderator: 2, teacher: 3, admin: 4, owner: 5 };

  useEffect(() => {
    checkFeatureLock();
  }, [userRole]);

  const checkFeatureLock = async () => {
    const { data } = await (supabase.from("feature_locks" as any) as any)
      .select("min_role")
      .eq("feature_key", "voice_chat")
      .maybeSingle();
    if (data) {
      const userLevel = ROLE_HIERARCHY[userRole] ?? 0;
      const requiredLevel = ROLE_HIERARCHY[data.min_role] ?? 0;
      setFeatureLocked(userLevel < requiredLevel);
    } else {
      setFeatureLocked(false);
    }
  };

  useEffect(() => {
    checkVoiceTerms();
  }, [userId]);

  const checkVoiceTerms = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("voice_terms_accepted")
      .eq("user_id", userId)
      .single();
    setVoiceTermsAccepted((data as any)?.voice_terms_accepted ?? false);
  };

  const handleMicClick = async () => {
    if (featureLocked) { toast.error("🔒 Voice chat is locked for your role."); return; }
    if (voiceTermsAccepted === null) return;
    if (!voiceTermsAccepted) {
      setShowVoiceTerms(true);
      return;
    }

    if (toAll.speaking) {
      toAllVoice.toggleToAllMic();
      return;
    }

    // If already connected, toggle mic
    if (voice.isConnected) {
      voice.toggleMic();
      return;
    }

    // Not connected yet — join public channel
    try {
      await voice.joinChannel(PUBLIC_CHANNEL_ID);
      toast.success("Voice chat connected!");
    } catch {
      toast.error("Microphone access denied. Please allow mic access in your browser settings.");
    }
  };

  const handleAcceptTerms = async () => {
    const { error } = await supabase
      .from("profiles")
      .update({
        voice_terms_accepted: true,
        voice_terms_accepted_at: new Date().toISOString(),
      } as any)
      .eq("user_id", userId);

    if (error) {
      toast.error("Failed to save agreement");
      return;
    }

    setVoiceTermsAccepted(true);
    setShowVoiceTerms(false);

    // Auto-join public channel after accepting
    try {
      await voice.joinChannel(PUBLIC_CHANNEL_ID);
      toast.success("Voice chat enabled and connected!");
    } catch {
      toast.error("Microphone access denied. Please allow mic access.");
    }
  };

  const handleDenyTerms = () => {
    setShowVoiceTerms(false);
    toast("Voice chat requires accepting the terms.");
  };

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

    const memberIds = (memberChannels || []).map(m => m.channel_id);
    let privateChannels: VoiceChannel[] = [];
    if (memberIds.length > 0) {
      const { data } = await supabase
        .from("voice_channels")
        .select("*")
        .in("id", memberIds)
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

  const togglePanel = () => {
    if (!showPanel) loadChannels();
    setShowPanel(!showPanel);
  };

  const createChannel = async () => {
    const trimmed = newChannelName.trim();
    if (!trimmed) { toast.error("Channel name required"); return; }
    if (trimmed.length > 30) { toast.error("Max 30 characters"); return; }

    const { data: authData } = await supabase.auth.getUser();
    const creatorId = authData.user?.id;
    if (!creatorId) {
      toast.error("You must be logged in to create a channel");
      return;
    }

    const { error } = await supabase
      .from("voice_channels")
      .insert({ name: trimmed, creator_id: creatorId, is_public: newChannelPublic });

    if (error) {
      console.error("voice channel create failed", error);
      toast.error(error.message || "Failed to create channel");
      return;
    }

    toast.success(`Channel "${trimmed}" created!`);
    setNewChannelName("");
    setShowCreateChannel(false);
    loadChannels();
  };

  const deleteChannel = async (channelId: string) => {
    await supabase.from("voice_channels").delete().eq("id", channelId);
    toast.success("Channel deleted");
    if (voice.currentChannel === channelId) voice.leaveChannel();
    loadChannels();
  };

  const switchToChannel = async (channelId: string) => {
    toAllVoice.stopSpeaking();
    if (voice.isConnected) voice.leaveChannel();
    try {
      await voice.joinChannel(channelId);
      toast.success("Switched channel!");
    } catch {
      toast.error("Failed to join channel");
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
      .insert({ channel_id: channelId, user_id: profile.user_id, username: profile.username, invited_by: userId });
    if (error) {
      toast.error(error.code === "23505" ? "Already invited" : "Failed to invite");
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
    toast.success("Report submitted!");
    setReportTarget(null);
    setReportReason("");
  };

  return (
    <>
      {/* Floating mic button — bottom-left to avoid currency bar */}
      <button
        onClick={handleMicClick}
        className={`fixed bottom-20 left-4 z-40 w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-all hover:scale-110 backdrop-blur-sm ${
          (voice.isConnected || toAll.speaking)
            ? (toAll.speaking ? toAll.micOn : voice.isMicOn)
              ? "bg-green-500/90 hover:bg-green-400"
              : "bg-red-500/90 hover:bg-red-400"
            : "bg-primary/80 hover:bg-primary"
        } text-primary-foreground`}
        title={(voice.isConnected || toAll.speaking) ? ((toAll.speaking ? toAll.micOn : voice.isMicOn) ? "Mute mic" : "Unmute mic") : "Open voice chat"}
      >
        {(voice.isConnected || toAll.speaking) ? (
          (toAll.speaking ? toAll.micOn : voice.isMicOn) ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />
        ) : (
          <Mic className="w-5 h-5" />
        )}
      </button>

      {/* Expand panel button when connected */}
      {(voice.isConnected || toAll.speaking) && (
        <button
          onClick={togglePanel}
          className="fixed bottom-20 left-[4.5rem] z-40 w-8 h-8 rounded-full bg-secondary/80 hover:bg-secondary text-foreground flex items-center justify-center shadow backdrop-blur-sm transition-all hover:scale-105"
          title="Voice chat panel"
        >
          {showPanel ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      )}

      {/* Non-connected: show expand for channels */}
      {!voice.isConnected && !toAll.speaking && voiceTermsAccepted && (
        <button
          onClick={togglePanel}
          className="fixed bottom-20 left-[4.5rem] z-40 w-8 h-8 rounded-full bg-secondary/80 hover:bg-secondary text-foreground flex items-center justify-center shadow backdrop-blur-sm transition-all hover:scale-105"
          title="Voice channels"
        >
          <Users className="w-3 h-3" />
        </button>
      )}

      {/* Expanded voice panel */}
      {showPanel && voiceTermsAccepted && (
        <div className="fixed bottom-36 left-4 z-40 w-72 max-h-[70vh] overflow-y-auto bg-card/95 backdrop-blur-md border border-border rounded-xl shadow-2xl">
          {/* Voice changer */}
          <div className="p-3 border-b border-border space-y-2">
            <span className="text-xs text-muted-foreground font-medium">🎭 Voice Changer</span>
            <div className="flex gap-1">
              {VOICE_PRESETS.map(p => (
                <Button key={p.id} size="sm" variant={Math.abs(pitch - p.ratio) < 0.001 ? "default" : "secondary"} className="h-6 text-[10px] flex-1 px-1" onClick={() => changePitch(p.ratio)}>
                  {p.label}
                </Button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-muted-foreground">Deep</span>
              <input type="range" aria-label="Voice pitch" min={VOICE_PITCH_MIN} max={VOICE_PITCH_MAX} step={0.05} value={pitch} onChange={e => changePitch(Number(e.target.value))} className="flex-1 accent-primary" />
              <span className="text-[10px] text-muted-foreground">Squeaky</span>
            </div>
            <div className="text-[10px] text-muted-foreground text-center">Pitch ×{pitch.toFixed(2)}</div>
          </div>

          {/* To All channel */}
          {toAll.speaking && (
            <div className="p-3 border-b border-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground font-medium">📢 To All · {toAll.listenerCount} online</span>
                <Button size="sm" variant="destructive" className="h-6 text-[10px]" onClick={() => toAllVoice.stopSpeaking()}>
                  <PhoneOff className="w-3 h-3 mr-1" /> Leave
                </Button>
              </div>
              <div className="text-[10px] text-foreground">
                Talking to: {toAll.targets ? toAll.targets.join(", ") : "everyone on the website"}
              </div>
            </div>
          )}
          {toAll.speakers.length > 0 && (
            <div className="px-3 py-2 border-b border-border text-[10px] text-muted-foreground">
              🔊 Hearing in To All: {toAll.speakers.join(", ")}
            </div>
          )}
          <div className="p-3 border-b border-border space-y-2">
            <span className="text-xs text-muted-foreground font-medium">📢 To All — send to</span>
            <div className="flex gap-1">
              <Button size="sm" variant={targetMode === "all" ? "default" : "secondary"} className="h-6 text-[10px] flex-1" onClick={() => setTargetMode("all")}>Everyone</Button>
              <Button size="sm" variant={targetMode === "specific" ? "default" : "secondary"} className="h-6 text-[10px] flex-1" onClick={() => setTargetMode("specific")}>Specific people</Button>
            </div>
            {targetMode === "specific" && (
              <Input placeholder="Usernames, comma separated" value={targetInput} onChange={e => setTargetInput(e.target.value)} className="h-7 text-[10px]" maxLength={300} />
            )}
            {toAll.speaking && (
              <Button size="sm" variant="secondary" className="w-full h-6 text-[10px]" onClick={applyTargets}>Apply</Button>
            )}
            <div className="flex gap-1">
              <Input placeholder="Text to speech..." value={ttsText} onChange={e => setTtsText(e.target.value)} onKeyDown={e => { if (e.key === "Enter") sendTts(); }} maxLength={toAllVoice.TTS_MAX_LENGTH} className="h-7 text-[10px]" />
              <Button size="sm" className="h-7 w-7 p-0" onClick={sendTts} disabled={!ttsText.trim()} title="Speak to To All">
                <Send className="w-3 h-3" />
              </Button>
            </div>
          </div>
          {/* Connected info */}
          {voice.isConnected && (
            <div className="p-3 border-b border-border">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground font-medium">
                  {voice.currentChannel === PUBLIC_CHANNEL_ID
                    ? "🌐 Public Voice"
                    : channels.find(c => c.id === voice.currentChannel)?.name || "Channel"}
                </span>
                <Button size="sm" variant="destructive" className="h-6 text-[10px]" onClick={() => { voice.leaveChannel(); }}>
                  <PhoneOff className="w-3 h-3 mr-1" /> Leave
                </Button>
              </div>

              {/* Connected users */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs py-1">
                  <span className="text-foreground font-medium">{username} (You)</span>
                  {voice.isMicOn ? <Mic className="w-3 h-3 text-green-400" /> : <MicOff className="w-3 h-3 text-red-400" />}
                </div>
                {voice.connectedUsers.map(u => (
                  <div key={u.userId} className="flex items-center justify-between text-xs py-1">
                    <span className="text-foreground">{u.username}</span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => voice.muteUser(u.userId)} className="p-0.5 rounded hover:bg-secondary" title={u.isMuted ? "Unmute" : "Mute"}>
                        {u.isMuted ? <VolumeX className="w-3 h-3 text-red-400" /> : <Volume2 className="w-3 h-3 text-green-400" />}
                      </button>
                      <button onClick={() => setReportTarget({ userId: u.userId, username: u.username })} className="p-0.5 rounded hover:bg-destructive/20">
                        <Flag className="w-3 h-3 text-muted-foreground" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Invite for private channels */}
              {voice.currentChannel && voice.currentChannel !== PUBLIC_CHANNEL_ID &&
                channels.find(c => c.id === voice.currentChannel && !c.is_public && c.creator_id === userId) && (
                <div className="flex gap-1 mt-2">
                  <Input placeholder="Invite user..." value={inviteUsername} onChange={e => setInviteUsername(e.target.value)} className="h-7 text-[10px]" maxLength={50} />
                  <Button size="sm" className="h-7 w-7 p-0" onClick={() => inviteToChannel(voice.currentChannel!)}>
                    <Plus className="w-3 h-3" />
                  </Button>
                </div>
              )}

              {/* Report panel */}
              {reportTarget && (
                <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-2 mt-2 space-y-1">
                  <div className="text-[10px] font-medium text-foreground">Report {reportTarget.username}</div>
                  <Input placeholder="Reason..." value={reportReason} onChange={e => setReportReason(e.target.value)} maxLength={200} className="h-6 text-[10px]" />
                  <div className="flex gap-1">
                    <Button size="sm" variant="destructive" className="h-6 text-[9px] flex-1" onClick={submitReport} disabled={!reportReason.trim()}>Submit</Button>
                    <Button size="sm" variant="secondary" className="h-6 text-[9px]" onClick={() => { setReportTarget(null); setReportReason(""); }}>Cancel</Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Channel list */}
          <div className="p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground font-medium">Channels</span>
              <Button size="sm" variant="secondary" className="h-6 text-[10px]" onClick={() => setShowCreateChannel(!showCreateChannel)}>
                <Plus className="w-3 h-3 mr-0.5" /> New
              </Button>
            </div>

            {showCreateChannel && (
              <div className="bg-secondary/50 rounded-lg p-2 mb-2 space-y-1">
                <Input placeholder="Channel name..." value={newChannelName} onChange={e => setNewChannelName(e.target.value)} maxLength={30} className="h-7 text-[10px]" />
                <div className="flex items-center gap-2">
                  <button onClick={() => setNewChannelPublic(true)} className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded ${newChannelPublic ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                    <Globe className="w-3 h-3" /> Public
                  </button>
                  <button onClick={() => setNewChannelPublic(false)} className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded ${!newChannelPublic ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                    <Lock className="w-3 h-3" /> Private
                  </button>
                </div>
                <Button size="sm" variant="gaming" className="w-full h-6 text-[10px]" onClick={createChannel}>Create</Button>
              </div>
            )}

            <ScrollArea className="max-h-[30vh]">
              <div className="space-y-1">
                {/* To All: default channel heard by everyone on the website */}
                <button
                  onClick={joinToAll}
                  disabled={toAll.speaking}
                  className={`w-full flex items-center justify-between p-2 rounded-lg text-left transition-colors ${
                    toAll.speaking ? "bg-primary/20 border border-primary/40" : "bg-secondary/30 hover:bg-secondary/50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Megaphone className="w-3 h-3 text-amber-400" />
                    <span className="text-xs font-medium text-foreground">To All</span>
                  </div>
                  {toAll.speaking && <span className="text-[9px] text-green-400">Active</span>}
                </button>

                {/* Public lobby always shown */}
                <button
                  onClick={() => switchToChannel(PUBLIC_CHANNEL_ID)}
                  disabled={voice.currentChannel === PUBLIC_CHANNEL_ID}
                  className={`w-full flex items-center justify-between p-2 rounded-lg text-left transition-colors ${
                    voice.currentChannel === PUBLIC_CHANNEL_ID ? "bg-primary/20 border border-primary/40" : "bg-secondary/30 hover:bg-secondary/50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Globe className="w-3 h-3 text-green-400" />
                    <span className="text-xs font-medium text-foreground">Public Lobby</span>
                  </div>
                  {voice.currentChannel === PUBLIC_CHANNEL_ID && <span className="text-[9px] text-green-400">Active</span>}
                </button>

                {channels.map(ch => (
                  <div key={ch.id} className={`flex items-center justify-between p-2 rounded-lg transition-colors ${
                    voice.currentChannel === ch.id ? "bg-primary/20 border border-primary/40" : "bg-secondary/30 hover:bg-secondary/50"
                  }`}>
                    <button onClick={() => switchToChannel(ch.id)} disabled={voice.currentChannel === ch.id} className="flex items-center gap-2 flex-1 text-left">
                      {ch.is_public ? <Globe className="w-3 h-3 text-green-400" /> : <Lock className="w-3 h-3 text-amber-400" />}
                      <span className="text-xs font-medium text-foreground">{ch.name}</span>
                    </button>
                    <div className="flex items-center gap-1">
                      {voice.currentChannel === ch.id && <span className="text-[9px] text-green-400">Active</span>}
                      {ch.creator_id === userId && (
                        <button onClick={() => deleteChannel(ch.id)} className="p-0.5 rounded hover:bg-destructive/20">
                          <Trash2 className="w-3 h-3 text-muted-foreground" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        </div>
      )}

      <VoiceTermsModal
        open={showVoiceTerms}
        onAccept={handleAcceptTerms}
        onDeny={handleDenyTerms}
      />
    </>
  );
};
