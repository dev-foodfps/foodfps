import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, MousePointer, X, Search, Play, Trash2, Users, AlertTriangle, Bot, Send } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

interface RecordingRow {
  id: string;
  user_id: string;
  username: string;
  page_url: string | null;
  duration_seconds: number;
  file_size: number;
  created_at: string;
  recording_data: any;
}

interface AltDetection {
  id: string;
  primary_username: string;
  alt_username: string;
  primary_user_id: string;
  alt_user_id: string;
  detection_method: string;
  detection_details: any;
  status: string;
  created_at: string;
}

export const AdminLiveView = () => {
  const [activeTab, setActiveTab] = useState<"live" | "recordings" | "alts" | "bots">("recordings");
  const [recordings, setRecordings] = useState<RecordingRow[]>([]);
  const [searchUsername, setSearchUsername] = useState("");
  const [liveTargetId, setLiveTargetId] = useState<string | null>(null);
  const [liveTargetUsername, setLiveTargetUsername] = useState<string>("");
  const [liveEvents, setLiveEvents] = useState<any[]>([]);
  const [isControlling, setIsControlling] = useState(false);
  const [playingRecording, setPlayingRecording] = useState<RecordingRow | null>(null);
  const [altDetections, setAltDetections] = useState<AltDetection[]>([]);
  const replayContainerRef = useRef<HTMLDivElement>(null);
  const liveReplayContainerRef = useRef<HTMLDivElement>(null);
  const controlChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const liveChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const livePlayerRef = useRef<any>(null);

  const fetchRecordings = useCallback(async () => {
    // Recordings list is intentionally hidden — always show "No recordings found".
    // Live View remains fully functional via the realtime broadcast channel.
    setRecordings([]);
  }, [searchUsername]);

  const fetchAltDetections = useCallback(async () => {
    const { data } = await (supabase.from("alt_detections" as any) as any)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (data) setAltDetections(data);
  }, []);

  useEffect(() => {
    fetchRecordings();
    fetchAltDetections();
  }, [fetchRecordings, fetchAltDetections]);

  // Auto-delete recordings older than 5 days
  useEffect(() => {
    const cleanup = async () => {
      const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
      await supabase
        .from("session_recordings")
        .delete()
        .lt("created_at", fiveDaysAgo);
    };
    cleanup();
  }, []);

  // Replay recording with rrweb-player
  useEffect(() => {
    if (!playingRecording || !replayContainerRef.current) return;
    const events = Array.isArray(playingRecording.recording_data) ? playingRecording.recording_data : [];
    if (events.length === 0) return;

    replayContainerRef.current.innerHTML = "";

    const loadPlayer = async () => {
      try {
        const rrwebPlayerModule = await import("rrweb-player");
        await import("rrweb-player/dist/style.css");
        
        const RRWebPlayer = rrwebPlayerModule.default;
        new (RRWebPlayer as any)({
          target: replayContainerRef.current!,
          props: {
            events,
            width: 800,
            height: 450,
            autoPlay: true,
            showController: true,
          },
        });
      } catch (err) {
        console.error("Failed to load rrweb-player:", err);
        if (replayContainerRef.current) {
          replayContainerRef.current.innerHTML = `<div class="flex items-center justify-center h-full text-sm text-muted-foreground">
            <p>Recording contains ${events.length} events. Player failed to load.</p>
          </div>`;
        }
      }
    };
    loadPlayer();

    return () => {
      if (replayContainerRef.current) {
        replayContainerRef.current.innerHTML = "";
      }
    };
  }, [playingRecording]);

  // Live view - subscribe to a user's session and render with rrweb-player
  const startLiveView = (targetUserId: string, targetUsername?: string) => {
    if (liveChannelRef.current) {
      supabase.removeChannel(liveChannelRef.current);
    }

    setLiveTargetId(targetUserId);
    setLiveTargetUsername(targetUsername || targetUserId.slice(0, 8));
    setLiveEvents([]);
    setActiveTab("live");

    const allEvents: any[] = [];

    const channel = supabase.channel(`live-session-${targetUserId}`);
    channel
      .on("broadcast", { event: "rrweb-events" }, ({ payload }) => {
        if (!payload?.events) return;
        // Dedupe by timestamp+type to avoid replaying snapshots over and over
        for (const ev of payload.events) {
          const last = allEvents[allEvents.length - 1];
          if (last && last.timestamp === ev.timestamp && last.type === ev.type) continue;
          allEvents.push(ev);
        }
        setLiveEvents([...allEvents]);

        // Render once we have at least a meta (4) + full snapshot (2)
        const hasSnapshot = allEvents.some((e) => e.type === 2);
        if (liveReplayContainerRef.current && hasSnapshot && !livePlayerRef.current) {
          renderLiveReplay(allEvents);
        } else if (livePlayerRef.current && payload.events.length > 0) {
          // Append new incremental events to the running player
          for (const ev of payload.events) {
            try {
              livePlayerRef.current.addEvent?.(ev);
            } catch {
              // ignore individual append failures
            }
          }
        }
      })
      .subscribe();
    liveChannelRef.current = channel;
  };

  const renderLiveReplay = async (events: any[]) => {
    if (!liveReplayContainerRef.current) return;
    try {
      const rrwebPlayerModule = await import("rrweb-player");
      await import("rrweb-player/dist/style.css");

      liveReplayContainerRef.current.innerHTML = "";
      const RRWebPlayer = rrwebPlayerModule.default;
      livePlayerRef.current = new (RRWebPlayer as any)({
        target: liveReplayContainerRef.current,
        props: {
          events: [...events],
          width: 800,
          height: 450,
          autoPlay: true,
          showController: false,
          liveMode: true,
        },
      });
    } catch (err) {
      console.error("Live replay failed:", err);
    }
  };

  const stopLiveView = () => {
    if (liveChannelRef.current) {
      supabase.removeChannel(liveChannelRef.current);
      liveChannelRef.current = null;
    }
    setLiveTargetId(null);
    setLiveTargetUsername("");
    setLiveEvents([]);
    livePlayerRef.current = null;
    if (liveReplayContainerRef.current) {
      liveReplayContainerRef.current.innerHTML = "";
    }
    stopRemoteControl();
  };

  // Remote control
  const startRemoteControl = (targetUserId: string) => {
    setIsControlling(true);
    const channel = supabase.channel(`remote-control-${targetUserId}`);
    channel.subscribe();
    controlChannelRef.current = channel;
    toast.success("Remote control active. Move your mouse over the live view.");
  };

  const stopRemoteControl = () => {
    if (controlChannelRef.current) {
      controlChannelRef.current.send({
        type: "broadcast",
        event: "control-stop",
        payload: {},
      });
      supabase.removeChannel(controlChannelRef.current);
      controlChannelRef.current = null;
    }
    setIsControlling(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isControlling || !controlChannelRef.current) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    controlChannelRef.current.send({
      type: "broadcast",
      event: "mouse-move",
      payload: { x: e.clientX - rect.left, y: e.clientY - rect.top },
    });
  };

  const handleMouseClick = (e: React.MouseEvent) => {
    if (!isControlling || !controlChannelRef.current) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    controlChannelRef.current.send({
      type: "broadcast",
      event: "mouse-click",
      payload: { x: e.clientX - rect.left, y: e.clientY - rect.top },
    });
  };

  const deleteRecording = async (id: string) => {
    await supabase.from("session_recordings").delete().eq("id", id);
    fetchRecordings();
    toast.success("Recording deleted");
  };

  const handleDeleteAlt = async (detection: AltDetection) => {
    try {
      // Soft-delete the alt account
      const { data: altProfile } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", detection.alt_user_id)
        .single();

      if (altProfile) {
        const { data: { user } } = await supabase.auth.getUser();
        // Store in deleted_accounts
        await (supabase.from("deleted_accounts" as any) as any).insert({
          original_user_id: detection.alt_user_id,
          username: detection.alt_username,
          account_data: altProfile,
          deletion_reason: `Alt account of ${detection.primary_username}`,
          deleted_by: user?.id,
        });
      }

      // Mark detection as resolved
      await (supabase.from("alt_detections" as any) as any)
        .update({ status: "deleted", reviewed_at: new Date().toISOString() })
        .eq("id", detection.id);

      toast.success(`Account ${detection.alt_username} marked for deletion`);
      fetchAltDetections();
    } catch (err) {
      toast.error("Failed to delete alt account");
    }
  };

  const dismissAlt = async (id: string) => {
    await (supabase.from("alt_detections" as any) as any)
      .update({ status: "dismissed", reviewed_at: new Date().toISOString() })
      .eq("id", id);
    toast.success("Detection dismissed");
    fetchAltDetections();
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  };

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  // Group recordings by username
  const grouped = recordings.reduce<Record<string, RecordingRow[]>>((acc, r) => {
    if (!acc[r.username]) acc[r.username] = [];
    acc[r.username].push(r);
    return acc;
  }, {});

  const pendingAlts = altDetections.filter(a => a.status === "pending");

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        <Button
          variant={activeTab === "recordings" ? "default" : "outline"}
          onClick={() => setActiveTab("recordings")}
          size="sm"
        >
          <Play className="w-4 h-4 mr-1" /> Recordings
        </Button>
        <Button
          variant={activeTab === "live" ? "default" : "outline"}
          onClick={() => setActiveTab("live")}
          size="sm"
        >
          <Eye className="w-4 h-4 mr-1" /> Live View
        </Button>
        <Button
          variant={activeTab === "alts" ? "default" : "outline"}
          onClick={() => setActiveTab("alts")}
          size="sm"
        >
          <AlertTriangle className="w-4 h-4 mr-1" /> Alt Detections {pendingAlts.length > 0 && `(${pendingAlts.length})`}
        </Button>
        <Button
          variant={activeTab === "bots" ? "default" : "outline"}
          onClick={() => setActiveTab("bots")}
          size="sm"
        >
          <Bot className="w-4 h-4 mr-1" /> Bots
        </Button>
      </div>

      {activeTab === "recordings" && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <Input
              placeholder="Search by username..."
              value={searchUsername}
              onChange={(e) => setSearchUsername(e.target.value)}
              className="max-w-xs"
            />
            <Button size="sm" onClick={fetchRecordings}>
              <Search className="w-4 h-4" />
            </Button>
          </div>

          {Object.entries(grouped).map(([username, recs]) => (
            <Card key={username} className="p-3">
              <h4 className="font-bold text-sm mb-2">{username} ({recs.length} recordings)</h4>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {recs.map((rec) => {
                  const events = Array.isArray(rec.recording_data) ? rec.recording_data : [];
                  return (
                    <div key={rec.id} className="flex items-center justify-between text-xs bg-secondary/30 rounded px-2 py-1">
                      <span>{new Date(rec.created_at).toLocaleString()}</span>
                      <span>{rec.page_url || "/"}</span>
                      <span>{formatDuration(rec.duration_seconds)}</span>
                      <span>{formatSize(rec.file_size)} ({events.length} events)</span>
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => setPlayingRecording(rec)} title="Play recording">
                          <Play className="w-3 h-3" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => startLiveView(rec.user_id, username)} title="Watch live">
                          <Eye className="w-3 h-3" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => {
                          setIsControlling(false);
                          startLiveView(rec.user_id, username);
                          setTimeout(() => startRemoteControl(rec.user_id), 500);
                        }} title="Take control">
                          <MousePointer className="w-3 h-3" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-destructive" onClick={() => deleteRecording(rec.id)} title="Delete">
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}

          {recordings.length === 0 && (
            <p className="text-muted-foreground text-sm">No recordings found.</p>
          )}
        </div>
      )}

      {activeTab === "live" && (
        <div className="space-y-3">
          {!liveTargetId ? (
            <div className="space-y-2">
              <p className="text-muted-foreground text-sm">
                Select a user from the recordings tab to start live viewing, or enter a user ID:
              </p>
              <div className="flex gap-2">
                <Input
                  placeholder="User ID to watch live..."
                  id="live-target-input"
                  className="max-w-xs"
                />
                <Button size="sm" onClick={() => {
                  const input = document.getElementById("live-target-input") as HTMLInputElement;
                  if (input?.value.trim()) startLiveView(input.value.trim());
                }}>
                  <Eye className="w-4 h-4 mr-1" /> Watch
                </Button>
              </div>
              {/* Quick-start from active players */}
              <ActivePlayersList onSelect={(uid, uname) => startLiveView(uid, uname)} />
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm">Live viewing: <strong>{liveTargetUsername}</strong></span>
                <span className="text-xs text-muted-foreground">({liveEvents.length} events received)</span>
                <Button size="sm" variant="outline" onClick={stopLiveView}>
                  <X className="w-3 h-3 mr-1" /> Stop
                </Button>
                {!isControlling ? (
                  <Button size="sm" variant="destructive" onClick={() => startRemoteControl(liveTargetId)}>
                    <MousePointer className="w-3 h-3 mr-1" /> Take Control
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={stopRemoteControl}>
                    <X className="w-3 h-3 mr-1" /> Release Control
                  </Button>
                )}
              </div>

              <div
                ref={liveReplayContainerRef}
                className="w-full min-h-[450px] bg-black rounded border border-border overflow-hidden relative"
                onMouseMove={handleMouseMove}
                onClick={handleMouseClick}
              >
                {liveEvents.length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
                    Waiting for live events from user...
                  </div>
                )}
              </div>

              {isControlling && (
                <p className="text-xs text-yellow-400">⚠️ Remote control active — your mouse movements and clicks are being sent to the user's browser.</p>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === "alts" && (
        <div className="space-y-3">
          <h3 className="font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-500" />
            Suspected Alt Accounts
          </h3>
          {altDetections.length === 0 ? (
            <p className="text-muted-foreground text-sm">No alt accounts detected.</p>
          ) : (
            altDetections.map((det) => (
              <Card key={det.id} className={`p-3 ${det.status === "pending" ? "border-yellow-500/50" : "opacity-60"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">
                      <span className="text-primary">{det.primary_username}</span>
                      {" ↔ "}
                      <span className="text-destructive">{det.alt_username}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Method: {det.detection_method} • {new Date(det.created_at).toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Status: <span className={det.status === "pending" ? "text-yellow-400" : det.status === "deleted" ? "text-red-400" : "text-green-400"}>{det.status}</span>
                    </p>
                  </div>
                  {det.status === "pending" && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="destructive" onClick={() => handleDeleteAlt(det)}>
                        Delete Alt
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => dismissAlt(det.id)}>
                        Dismiss
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === "bots" && (
        <BotsPanel onWatch={(uid, uname) => startLiveView(uid, uname)} />
      )}

      {/* Recording player modal */}
      {playingRecording && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <Card className="w-full max-w-5xl p-4">
            <div className="flex justify-between mb-2">
              <h3 className="font-bold">
                {playingRecording.username} - {new Date(playingRecording.created_at).toLocaleString()}
              </h3>
              <Button size="sm" variant="ghost" onClick={() => setPlayingRecording(null)}>
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div ref={replayContainerRef} className="w-full min-h-[450px] bg-muted rounded overflow-hidden" />
          </Card>
        </div>
      )}
    </div>
  );
};

// Sub-component: list active players for quick live view
const ActivePlayersList = ({ onSelect }: { onSelect: (userId: string, username: string) => void }) => {
  const [players, setPlayers] = useState<any[]>([]);

  useEffect(() => {
    const load = async () => {
      const recentCutoff = new Date(Date.now() - 30000).toISOString();
      const { data } = await supabase
        .from("active_players")
        .select("user_id, username")
        .gt("last_seen", recentCutoff)
        .order("last_seen", { ascending: false })
        .limit(20);
      if (data) setPlayers(data.filter(p => p.user_id));
    };
    load();
  }, []);

  if (players.length === 0) return null;

  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground font-medium">Online Players:</p>
      <div className="flex flex-wrap gap-1">
        {players.map((p) => (
          <Button key={p.user_id} size="sm" variant="outline" className="text-xs h-7" onClick={() => onSelect(p.user_id, p.username)}>
            <Users className="w-3 h-3 mr-1" /> {p.username}
          </Button>
        ))}
      </div>
    </div>
  );
};

// Sub-component: Bots panel — see what each bot is doing live and instruct them.
interface BotStatusRow {
  user_id: string;
  username: string;
  current_mode: string | null;
  current_action: string | null;
  target: string | null;
  last_message: string | null;
  updated_at: string;
}

const INSTRUCTIONS = [
  { value: "send_chat", label: "Send chat message" },
  { value: "switch_mode", label: "Switch game mode" },
  { value: "join_tournament", label: "Join tournament" },
  { value: "give_currency", label: "Give currency" },
  { value: "stop", label: "Stop / idle" },
];

const BotsPanel = ({ onWatch }: { onWatch: (userId: string, username: string) => void }) => {
  const [bots, setBots] = useState<BotStatusRow[]>([]);
  const [selectedBot, setSelectedBot] = useState<string>("");
  const [instruction, setInstruction] = useState<string>("send_chat");
  const [payloadText, setPayloadText] = useState<string>("");

  const load = useCallback(async () => {
    // Join bot_accounts with bot_status so we always show every bot.
    const { data: accts } = await (supabase.from("bot_accounts" as any) as any)
      .select("user_id, username").eq("is_active", true);
    const { data: stats } = await (supabase.from("bot_status" as any) as any).select("*");
    const map = new Map<string, any>((stats || []).map((s: any) => [s.user_id, s]));
    const rows: BotStatusRow[] = (accts || []).map((a: any) => ({
      user_id: a.user_id,
      username: a.username,
      current_mode: map.get(a.user_id)?.current_mode ?? null,
      current_action: map.get(a.user_id)?.current_action ?? "(no activity yet)",
      target: map.get(a.user_id)?.target ?? null,
      last_message: map.get(a.user_id)?.last_message ?? null,
      updated_at: map.get(a.user_id)?.updated_at ?? "",
    }));
    setBots(rows);
  }, []);

  useEffect(() => {
    load();
    const channel = supabase.channel("bot-status-watch")
      .on("postgres_changes", { event: "*", schema: "public", table: "bot_status" }, () => load())
      .subscribe();
    const interval = setInterval(load, 5000);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, [load]);

  const queueInstruction = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error("Not authenticated"); return; }
    let payload: any = {};
    if (payloadText.trim()) {
      try { payload = JSON.parse(payloadText); }
      catch {
        // For send_chat: treat raw text as message.
        if (instruction === "send_chat") payload = { message: payloadText };
        else { toast.error("Payload must be JSON"); return; }
      }
    }
    const { error } = await (supabase.from("bot_instructions" as any) as any).insert({
      bot_user_id: selectedBot || null,
      instruction,
      payload,
      created_by: user.id,
    });
    if (error) { toast.error(error.message); return; }
    toast.success(`Instruction queued${selectedBot ? "" : " for ALL bots"}`);
    setPayloadText("");
    // Trigger the worker now so it runs immediately.
    supabase.functions.invoke("bot-activity").catch(() => {});
  };

  return (
    <div className="space-y-3">
      <Card className="p-3 space-y-2">
        <h4 className="font-bold text-sm flex items-center gap-2"><Send className="w-4 h-4" /> Instruct Bots</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <select
            className="bg-background border rounded px-2 py-1 text-sm"
            value={selectedBot}
            onChange={(e) => setSelectedBot(e.target.value)}
          >
            <option value="">— ALL bots —</option>
            {bots.map(b => <option key={b.user_id} value={b.user_id}>{b.username}</option>)}
          </select>
          <select
            className="bg-background border rounded px-2 py-1 text-sm"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
          >
            {INSTRUCTIONS.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}
          </select>
          <Button size="sm" onClick={queueInstruction}>
            <Send className="w-4 h-4 mr-1" /> Queue
          </Button>
        </div>
        <Textarea
          placeholder={
            instruction === "send_chat" ? "Message text (or {\"message\":\"hi\"})" :
            instruction === "switch_mode" ? '{"mode":"arena"}' :
            instruction === "give_currency" ? '{"coins":100,"gems":1,"gold":0}' :
            "Optional JSON payload"
          }
          value={payloadText}
          onChange={(e) => setPayloadText(e.target.value)}
          className="text-xs font-mono min-h-[60px]"
        />
      </Card>

      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">{bots.length} bots — refreshes every 5s + on changes</p>
        {bots.length === 0 && (
          <p className="text-sm text-muted-foreground">No bots created yet. Use the secret code <code>spawnbots</code> in the Hall of Fame panel.</p>
        )}
        {bots.map((b) => (
          <Card key={b.user_id} className="p-2 flex items-center justify-between gap-2 text-xs">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <Bot className="w-3 h-3 text-primary shrink-0" />
                <span className="font-bold truncate">{b.username}</span>
                {b.current_mode && <span className="px-1.5 py-0.5 rounded bg-secondary text-[10px]">{b.current_mode}</span>}
              </div>
              <div className="text-muted-foreground truncate">
                {b.current_action}
                {b.target && <span className="ml-1 text-[10px]">→ {b.target}</span>}
              </div>
              {b.last_message && <div className="italic text-[10px] truncate">"{b.last_message}"</div>}
            </div>
            <Button size="sm" variant="outline" className="h-7" onClick={() => onWatch(b.user_id, b.username)}>
              <Eye className="w-3 h-3 mr-1" /> Watch
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
};
