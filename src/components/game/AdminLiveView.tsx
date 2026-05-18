import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, MousePointer, X, Search, Play, Trash2, Users, AlertTriangle, Bot, Send, LogIn } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { toUserErrorMessage } from "@/lib/errorMessage";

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
  party_code: string | null;
}

// Parse a plain-text command into { instruction, payload }.
// Examples:
//   "say hi everyone"        -> send_chat  {message:"hi everyone"}
//   "mode arena"             -> switch_mode {mode:"arena"}
//   "tournament" / "join"    -> join_tournament
//   "give 100 5 0"           -> give_currency {coins:100,gems:5,gold:0}
//   "stop" / "idle"          -> stop
function parseCommand(text: string): { instruction: string; payload: any } | null {
  const t = text.trim();
  if (!t) return null;
  const lower = t.toLowerCase();
  const [head, ...rest] = t.split(/\s+/);
  const restStr = rest.join(" ");
  const h = head.toLowerCase();

  if (h === "say" || h === "chat" || h === "msg") {
    return { instruction: "send_chat", payload: { message: restStr || "hi" } };
  }
  if (h === "mode" || h === "switch") {
    return { instruction: "switch_mode", payload: { mode: rest[0] || "arena" } };
  }
  if (h === "tournament" || h === "join" || lower === "join tournament") {
    return { instruction: "join_tournament", payload: {} };
  }
  if (h === "give" || h === "currency") {
    const [c, g, go] = rest.map((n) => Number(n) || 0);
    return { instruction: "give_currency", payload: { coins: c, gems: g, gold: go } };
  }
  if (h === "stop" || h === "idle") {
    return { instruction: "stop", payload: {} };
  }
  // Fallback: treat the whole thing as a chat message.
  return { instruction: "send_chat", payload: { message: t } };
}

const BotsPanel = ({ onWatch }: { onWatch: (userId: string, username: string) => void }) => {
  const [bots, setBots] = useState<BotStatusRow[]>([]);
  const [selectedBot, setSelectedBot] = useState<string>("");
  const [commandText, setCommandText] = useState<string>("");
  const [screenBot, setScreenBot] = useState<BotStatusRow | null>(null);
  const navigate = useNavigate();

  const joinBot = (mode: string | null | undefined, username: string) => {
    // Force the next Arena match to fight this specific bot directly,
    // regardless of which mode the bot reports being in.
    sessionStorage.setItem("arena_force_bot_username", username);
    toast.success(`Joining ${username}'s match`);
    navigate(`/?mode=arena`);
    setTimeout(() => window.location.reload(), 50);
  };

  const joinBotParty = (partyCode: string | null, username: string) => {
    if (!partyCode) {
      toast.error(`${username} is not in a party yet — wait a few seconds.`);
      return;
    }
    // Tell the hub to auto-join this party code on next mount.
    sessionStorage.setItem("party_autojoin_code", partyCode);
    toast.success(`Joining ${username}'s party (${partyCode})`);
    navigate(`/`);
    setTimeout(() => window.location.reload(), 50);
  };

  const load = useCallback(async () => {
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
      party_code: map.get(a.user_id)?.party_code ?? null,
    }));
    setBots(rows);
    // Keep open screen synced
    setScreenBot((prev) => prev ? rows.find(r => r.user_id === prev.user_id) || prev : null);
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

  const sendCommand = async () => {
    const text = commandText.trim();
    if (!text) { toast.error("Type a command"); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error("Not authenticated"); return; }

    // Try the deterministic parser first; if it falls back to send_chat for
    // anything that doesn't start with a known keyword, ask the AI to convert
    // natural language into a proper instruction.
    let parsed = parseCommand(text)!;
    const knownHeads = ["say", "chat", "msg", "mode", "switch", "tournament", "join", "give", "currency", "stop", "idle"];
    const head = text.split(/\s+/)[0]?.toLowerCase();
    if (!knownHeads.includes(head)) {
      try {
        const { data, error } = await supabase.functions.invoke("bot-command-ai", { body: { text } });
        if (!error && data && (data as any).instruction) parsed = data as any;
      } catch (_) { /* keep fallback */ }
    }

    const { error } = await (supabase.from("bot_instructions" as any) as any).insert({
      bot_user_id: selectedBot || null,
      instruction: parsed.instruction,
      payload: parsed.payload,
      created_by: user.id,
    });
    if (error) { toast.error(toUserErrorMessage(error)); return; }
    toast.success(`Sent "${parsed.instruction}" to ${selectedBot ? "1 bot" : "ALL bots"}`);
    setCommandText("");
    supabase.functions.invoke("bot-activity").catch(() => {});
  };

  return (
    <div className="space-y-3">
      <Card className="p-3 space-y-2">
        <h4 className="font-bold text-sm flex items-center gap-2"><Send className="w-4 h-4" /> Instruct Bots (plain text)</h4>
        <div className="flex gap-2 flex-wrap">
          <select
            className="bg-background border rounded px-2 py-1 text-sm"
            value={selectedBot}
            onChange={(e) => setSelectedBot(e.target.value)}
          >
            <option value="">— ALL bots —</option>
            {bots.map(b => <option key={b.user_id} value={b.user_id}>{b.username}</option>)}
          </select>
          <Input
            placeholder='AI: "tell everyone to head to the arena" or shorthand: "say hi", "mode arena", "give 100 5 0"'
            value={commandText}
            onChange={(e) => setCommandText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") sendCommand(); }}
            className="flex-1 min-w-[240px] text-sm"
          />
          <Button size="sm" onClick={sendCommand}>
            <Send className="w-4 h-4 mr-1" /> Send
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground">
          Commands: <code>say &lt;text&gt;</code> · <code>mode &lt;name&gt;</code> · <code>tournament</code> · <code>give &lt;coins&gt; &lt;gems&gt; &lt;gold&gt;</code> · <code>stop</code>
        </p>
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
                {b.party_code && (
                  <span className="px-1.5 py-0.5 rounded bg-primary/20 text-primary text-[10px] font-mono">
                    party {b.party_code}
                  </span>
                )}
              </div>
              <div className="text-muted-foreground truncate">
                {b.current_action}
                {b.target && <span className="ml-1 text-[10px]">→ {b.target}</span>}
              </div>
              {b.last_message && <div className="italic text-[10px] truncate">"{b.last_message}"</div>}
            </div>
            <Button size="sm" variant="default" className="h-7" onClick={() => setScreenBot(b)}>
              <Eye className="w-3 h-3 mr-1" /> See Screen
            </Button>
            <Button size="sm" variant="secondary" className="h-7" onClick={() => joinBot(b.current_mode, b.username)}>
              <LogIn className="w-3 h-3 mr-1" /> Join
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7"
              disabled={!b.party_code}
              onClick={() => joinBotParty(b.party_code, b.username)}
            >
              <Users className="w-3 h-3 mr-1" /> Join Party
            </Button>
          </Card>
        ))}
      </div>

      {screenBot && (
        <BotScreenModal bot={screenBot} onClose={() => setScreenBot(null)} />
      )}
    </div>
  );
};

// Simulated "bot screen" — a fake game HUD that visualises what the bot is currently doing.
const BotScreenModal = ({ bot, onClose }: { bot: BotStatusRow; onClose: () => void }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stats, setStats] = useState<{ kills: number; deaths: number; score: number }>({ kills: 0, deaths: 0, score: 0 });
  const [recentChat, setRecentChat] = useState<string[]>([]);

  // Pull real stats so the simulated screen matches the bot's actual progress.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const [{ data: ks }, { data: prof }, { data: chats }] = await Promise.all([
        supabase.from("kill_stats").select("kills, deaths").eq("user_id", bot.user_id),
        supabase.from("profiles").select("total_score").eq("user_id", bot.user_id).maybeSingle(),
        supabase.from("global_chat").select("message").eq("user_id", bot.user_id)
          .order("created_at", { ascending: false }).limit(5),
      ]);
      if (cancelled) return;
      const k = (ks || []).reduce((a, r: any) => a + (r.kills || 0), 0);
      const d = (ks || []).reduce((a, r: any) => a + (r.deaths || 0), 0);
      setStats({ kills: k, deaths: d, score: prof?.total_score ?? 0 });
      setRecentChat((chats || []).map((c: any) => c.message));
    };
    load();
    const i = setInterval(load, 3000);
    return () => { cancelled = true; clearInterval(i); };
  }, [bot.user_id]);

  // Animate a top-down canvas with a real chasing/shooting AI.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    let raf = 0;
    let t = 0;
    const me = {
      x: W / 2, y: H / 2, vx: 0, vy: 0, angle: 0,
      hp: 100, ammo: 12, maxAmmo: 12,
      reloadUntil: 0, fireCooldown: 0,
    };
    const enemies = Array.from({ length: 8 }, () => ({
      x: 60 + Math.random() * (W - 120),
      y: 60 + Math.random() * (H - 120),
      hp: 100, hitFlash: 0, vx: 0, vy: 0,
    }));
    const bullets: Array<{ x: number; y: number; vx: number; vy: number; life: number; from: "me" | "enemy" }> = [];
    const flashes: Array<{ x: number; y: number; life: number; max: number; color: string }> = [];
    const getAct = () => (canvas as any).dataset.act || "";

    const draw = () => {
      t += 1;
      const act = getAct();
      const passive = /(loot|shop|inventory|leaderboard|chat|message|switch|received|joined|idle|said)/i.test(act);
      const retreating = me.hp < 35 || /retreat|flee|respawn/i.test(act);

      // Pick nearest alive enemy
      let target: typeof enemies[0] | null = null;
      let bd = Infinity;
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - me.x, e.y - me.y);
        if (d < bd) { bd = d; target = e; }
      }
      // Respawn enemies
      for (const e of enemies) {
        if (e.hp <= 0 && Math.random() < 0.006) {
          e.x = 40 + Math.random() * (W - 80);
          e.y = 40 + Math.random() * (H - 80);
          e.hp = 100;
        }
      }

      if (target) {
        const dx = target.x - me.x, dy = target.y - me.y;
        const d = Math.hypot(dx, dy) || 1;
        me.angle = Math.atan2(dy, dx);
        const strafe = Math.sin(t * 0.06);
        if (retreating) { me.vx = -dx / d * 1.4; me.vy = -dy / d * 1.4; }
        else if (passive) { me.vx *= 0.85; me.vy *= 0.85; }
        else if (d > 200) { me.vx = dx / d * 1.6; me.vy = dy / d * 1.6; }
        else { me.vx = -dy / d * strafe * 1.5; me.vy = dx / d * strafe * 1.5; }

        if (!passive && !retreating && t > me.reloadUntil && me.ammo > 0
            && t > me.fireCooldown && d < 340) {
          me.ammo -= 1; me.fireCooldown = t + 7;
          bullets.push({
            x: me.x + Math.cos(me.angle) * 16, y: me.y + Math.sin(me.angle) * 16,
            vx: Math.cos(me.angle) * 8, vy: Math.sin(me.angle) * 8,
            life: 70, from: "me",
          });
          flashes.push({ x: me.x + Math.cos(me.angle) * 18, y: me.y + Math.sin(me.angle) * 18,
            life: 6, max: 6, color: "#FFC857" });
        }
        if (me.ammo <= 0 && t > me.reloadUntil) me.reloadUntil = t + 55;
        if (t === me.reloadUntil) me.ammo = me.maxAmmo;

        // Enemies fire back occasionally
        if (!passive && Math.random() < 0.012 && d < 280) {
          const ang = Math.atan2(me.y - target.y, me.x - target.x);
          bullets.push({
            x: target.x + Math.cos(ang) * 14, y: target.y + Math.sin(ang) * 14,
            vx: Math.cos(ang) * 5.5, vy: Math.sin(ang) * 5.5,
            life: 80, from: "enemy",
          });
        }
      } else {
        me.vx *= 0.9; me.vy *= 0.9;
      }

      me.x = Math.max(20, Math.min(W - 20, me.x + me.vx));
      me.y = Math.max(20, Math.min(H - 20, me.y + me.vy));
      // HP regen when not shot recently
      if (me.hp < 100) me.hp = Math.min(100, me.hp + 0.05);

      // Bullet sim
      for (const b of bullets) {
        b.x += b.vx; b.y += b.vy; b.life -= 1;
        if (b.from === "me") {
          for (const e of enemies) {
            if (e.hp <= 0) continue;
            if (Math.hypot(e.x - b.x, e.y - b.y) < 12) {
              e.hp -= 25; e.hitFlash = 8; b.life = 0;
              flashes.push({ x: e.x, y: e.y, life: 8, max: 8, color: "#FF5555" });
              break;
            }
          }
        } else {
          if (Math.hypot(me.x - b.x, me.y - b.y) < 13) {
            me.hp = Math.max(0, me.hp - 6); b.life = 0;
            flashes.push({ x: me.x, y: me.y, life: 8, max: 8, color: "#FF8855" });
          }
        }
      }
      for (let i = bullets.length - 1; i >= 0; i--) if (bullets[i].life <= 0) bullets.splice(i, 1);
      if (me.hp <= 0) { me.hp = 100; me.x = W / 2; me.y = H / 2; }

      // Render
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#0a0a1a"); grad.addColorStop(1, "#1a1a2e");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(255,255,255,0.05)";
      for (let x = 0; x < W; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      for (const e of enemies) {
        if (e.hp <= 0) continue;
        ctx.fillStyle = e.hitFlash > 0 ? "#FFF" : "#FF4444";
        if (e.hitFlash > 0) e.hitFlash -= 1;
        ctx.beginPath(); ctx.arc(e.x, e.y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#000"; ctx.fillRect(e.x - 14, e.y - 20, 28, 4);
        ctx.fillStyle = "#5f5"; ctx.fillRect(e.x - 14, e.y - 20, 28 * (e.hp / 100), 4);
      }

      for (const b of bullets) {
        ctx.fillStyle = b.from === "me" ? "#FFE066" : "#FF8855";
        ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill();
      }

      ctx.save();
      ctx.translate(me.x, me.y); ctx.rotate(me.angle);
      ctx.fillStyle = "#FFB84D";
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#444"; ctx.fillRect(8, -3, 14, 6);
      ctx.restore();
      ctx.fillStyle = "#000"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("YOU", me.x, me.y + 3);

      for (const f of flashes) {
        ctx.globalAlpha = Math.max(0, f.life / f.max);
        ctx.fillStyle = f.color;
        ctx.beginPath(); ctx.arc(f.x, f.y, 6 + (f.max - f.life), 0, Math.PI * 2); ctx.fill();
        f.life -= 1;
      }
      ctx.globalAlpha = 1;
      for (let i = flashes.length - 1; i >= 0; i--) if (flashes[i].life <= 0) flashes.splice(i, 1);

      const user = (canvas as any).dataset.user || "";
      const mode = (canvas as any).dataset.mode || "—";
      ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(8, 8, 230, 74);
      ctx.fillStyle = "#fff"; ctx.font = "11px sans-serif"; ctx.textAlign = "left";
      ctx.fillText(`${user}  |  ${mode}`, 14, 24);
      ctx.fillText(`HP ${Math.round(me.hp)}   Ammo ${t < me.reloadUntil ? "RELOAD" : me.ammo + "/" + me.maxAmmo}`, 14, 40);
      ctx.fillText(`K ${stats.kills}  D ${stats.deaths}  Score ${stats.score}`, 14, 56);
      ctx.fillText(`Enemies alive: ${enemies.filter(e => e.hp > 0).length}`, 14, 72);

      ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, H - 28, W, 28);
      ctx.fillStyle = "#FFB84D"; ctx.textAlign = "center";
      ctx.fillText(act || "idle", W / 2, H - 10);

      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [stats.kills, stats.deaths, stats.score]);

  // Push live bot status into canvas dataset so the animation picks it up
  // without restarting (avoids the "yellow circle" reset on every poll).
  useEffect(() => {
    const c = canvasRef.current as any;
    if (!c) return;
    c.dataset.act = bot.current_action || "";
    c.dataset.user = bot.username || "";
    c.dataset.mode = bot.current_mode || "";
  }, [bot.current_action, bot.username, bot.current_mode]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <Card className="w-full max-w-3xl p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-2">
          <h3 className="font-bold text-sm flex items-center gap-2">
            <Bot className="w-4 h-4 text-primary" /> {bot.username}'s screen
            {bot.current_mode && <span className="text-xs text-muted-foreground">— {bot.current_mode}</span>}
          </h3>
          <Button size="sm" variant="ghost" onClick={onClose}><X className="w-4 h-4" /></Button>
        </div>
        <canvas ref={canvasRef} width={720} height={400} className="w-full bg-black rounded border border-border" />
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
          <div className="bg-secondary/30 rounded p-2">
            <div className="font-bold mb-1">Stats</div>
            <div>Kills: {stats.kills} · Deaths: {stats.deaths}</div>
            <div>Total Score: {stats.score}</div>
            <div>Action: {bot.current_action}</div>
            {bot.target && <div>Target: {bot.target}</div>}
          </div>
          <div className="bg-secondary/30 rounded p-2">
            <div className="font-bold mb-1">Recent chat</div>
            {recentChat.length === 0 ? (
              <div className="text-muted-foreground italic">no messages yet</div>
            ) : recentChat.map((m, i) => <div key={i} className="truncate">"{m}"</div>)}
          </div>
        </div>
      </Card>
    </div>
  );
};
