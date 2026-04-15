import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, MousePointer, X, Search, Play, Trash2 } from "lucide-react";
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

export const AdminLiveView = () => {
  const [activeTab, setActiveTab] = useState<"live" | "recordings">("recordings");
  const [recordings, setRecordings] = useState<RecordingRow[]>([]);
  const [searchUsername, setSearchUsername] = useState("");
  const [liveTargetId, setLiveTargetId] = useState<string | null>(null);
  const [liveEvents, setLiveEvents] = useState<any[]>([]);
  const [isControlling, setIsControlling] = useState(false);
  const [playingRecording, setPlayingRecording] = useState<RecordingRow | null>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const replayContainerRef = useRef<HTMLDivElement>(null);
  const controlChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const liveChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const fetchRecordings = useCallback(async () => {
    let query = supabase
      .from("session_recordings")
      .select("*")
      .order("username", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(100);

    if (searchUsername.trim()) {
      query = query.ilike("username", `%${searchUsername.trim()}%`);
    }

    const { data, error } = await query;
    if (error) {
      console.error("Error fetching recordings:", error);
      return;
    }
    setRecordings(data || []);
  }, [searchUsername]);

  useEffect(() => {
    fetchRecordings();
  }, [fetchRecordings]);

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

    // Clear container
    replayContainerRef.current.innerHTML = "";

    // Dynamic import of rrweb-player
    const loadPlayer = async () => {
      try {
        const rrwebPlayerModule = await import("rrweb-player");
        // Import CSS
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

  // Live view - subscribe to a user's session
  const startLiveView = (targetUserId: string) => {
    // Cleanup previous channel
    if (liveChannelRef.current) {
      supabase.removeChannel(liveChannelRef.current);
    }

    setLiveTargetId(targetUserId);
    setLiveEvents([]);
    setActiveTab("live");

    const channel = supabase.channel(`live-session-${targetUserId}`);
    channel
      .on("broadcast", { event: "rrweb-events" }, ({ payload }) => {
        setLiveEvents((prev) => [...prev.slice(-500), ...payload.events]);
      })
      .subscribe();
    liveChannelRef.current = channel;
  };

  const stopLiveView = () => {
    if (liveChannelRef.current) {
      supabase.removeChannel(liveChannelRef.current);
      liveChannelRef.current = null;
    }
    setLiveTargetId(null);
    setLiveEvents([]);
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

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button
          variant={activeTab === "recordings" ? "default" : "outline"}
          onClick={() => setActiveTab("recordings")}
          size="sm"
        >
          <Eye className="w-4 h-4 mr-1" /> Recordings
        </Button>
        <Button
          variant={activeTab === "live" ? "default" : "outline"}
          onClick={() => setActiveTab("live")}
          size="sm"
        >
          <MousePointer className="w-4 h-4 mr-1" /> Live View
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
                {recs.map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between text-xs bg-secondary/30 rounded px-2 py-1">
                    <span>{new Date(rec.created_at).toLocaleString()}</span>
                    <span>{rec.page_url || "/"}</span>
                    <span>{formatDuration(rec.duration_seconds)}</span>
                    <span>{formatSize(rec.file_size)}</span>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => setPlayingRecording(rec)}>
                        <Play className="w-3 h-3" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => startLiveView(rec.user_id)}>
                        <Eye className="w-3 h-3" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-destructive" onClick={() => deleteRecording(rec.id)}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ))}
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
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm">Live viewing: <strong>{liveTargetId.slice(0, 8)}...</strong></span>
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
                ref={playerContainerRef}
                className="w-full h-96 bg-black rounded border border-border overflow-hidden relative"
                onMouseMove={handleMouseMove}
                onClick={handleMouseClick}
              >
                <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
                  {liveEvents.length === 0 
                    ? "Waiting for live events from user..." 
                    : `${liveEvents.length} live events received`}
                </div>
              </div>
            </div>
          )}
        </div>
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
