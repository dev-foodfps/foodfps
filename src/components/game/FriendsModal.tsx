import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { ArrowLeft, Check, Film, Gamepad2, Send, UserPlus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ClipPlayer, type Clip } from "./ClipsModal";

type Friendship = { id: string; requester_id: string; addressee_id: string; status: string };
type Presence = { user_id: string; mode: string; room_code: string | null; last_seen: string };
type Msg = { id: string; sender_id: string; recipient_id: string; content: string | null; clip_id: string | null; created_at: string };
type Invite = { id: string; from_user_id: string; to_user_id: string; from_username: string; mode: string; room_code: string | null; expires_at: string };

const ONLINE_MS = 45_000;

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  userId: string;
  username: string;
  currentMode: string | null;
  currentRoomCode: string | null;
  onJoin: (mode: string, roomCode: string) => void;
}

export const FriendsModal = ({ open, onOpenChange, userId, username, currentMode, currentRoomCode, onJoin }: Props) => {
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [presence, setPresence] = useState<Record<string, Presence>>({});
  const [joinAnytime, setJoinAnytime] = useState<Record<string, boolean>>({});
  const [myJoinAnytime, setMyJoinAnytime] = useState(false);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [addName, setAddName] = useState("");
  const [chatWith, setChatWith] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const { data: fr } = await supabase.from("friendships").select("id,requester_id,addressee_id,status");
    const list = (fr as Friendship[]) || [];
    setFriendships(list);
    const others = list.map((f) => (f.requester_id === userId ? f.addressee_id : f.requester_id));
    if (others.length) {
      const [{ data: profs }, { data: pres }, { data: sets }] = await Promise.all([
        supabase.from("profiles").select("user_id,username").in("user_id", others),
        supabase.from("active_players").select("user_id,mode,room_code,last_seen").in("user_id", others),
        supabase.from("friend_settings").select("user_id,allow_join_anytime").in("user_id", others),
      ]);
      setNames(Object.fromEntries((profs || []).map((p: any) => [p.user_id, p.username])));
      setPresence(Object.fromEntries((pres || []).map((p: any) => [p.user_id, p as Presence])));
      setJoinAnytime(Object.fromEntries((sets || []).map((s: any) => [s.user_id, s.allow_join_anytime])));
    }
    const { data: mine } = await supabase.from("friend_settings").select("allow_join_anytime").eq("user_id", userId).maybeSingle();
    setMyJoinAnytime(!!mine?.allow_join_anytime);
    const { data: inv } = await supabase.from("game_invites").select("*").eq("to_user_id", userId).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false });
    setInvites((inv as Invite[]) || []);
  }, [userId]);

  useEffect(() => { if (open) loadAll(); }, [open, loadAll]);

  // Always-on listener (even when the panel is closed) so invites and requests pop up.
  const onJoinRef = useRef(onJoin);
  onJoinRef.current = onJoin;
  useEffect(() => {
    const ch = supabase.channel(`friends-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "game_invites", filter: `to_user_id=eq.${userId}` }, (payload) => {
        const inv = payload.new as Invite;
        setInvites((prev) => [inv, ...prev.filter((i) => i.id !== inv.id)]);
        if (inv.room_code) {
          toast(`${inv.from_username} invited you to play ${inv.mode}`, {
            duration: 15000,
            action: { label: "Join", onClick: () => { onJoinRef.current(inv.mode, inv.room_code!); supabase.from("game_invites").delete().eq("id", inv.id).then(() => {}); } },
          });
        }
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "friendships", filter: `addressee_id=eq.${userId}` }, () => {
        toast("You have a new friend request");
        loadAll();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "friendships" }, () => { loadAll(); })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [userId, loadAll]);

  const sendRequest = async () => {
    const name = addName.trim();
    if (!name) return;
    const { data, error } = await supabase.rpc("send_friend_request", { _username: name });
    if (error) { toast.error(error.message); return; }
    const msg: Record<string, string> = {
      sent: "Friend request sent", accepted: "You are now friends!", already_friends: "You're already friends", already_sent: "Request already sent",
    };
    toast.success(msg[data as string] || "Done");
    setAddName("");
    loadAll();
  };

  const respond = async (id: string, accept: boolean) => {
    const { data, error } = await supabase.rpc("respond_friend_request", { _id: id, _accept: accept });
    if (error || !data) { toast.error(error?.message || "Request no longer exists"); }
    loadAll();
  };

  const removeFriend = async (id: string) => {
    const { error } = await supabase.from("friendships").delete().eq("id", id);
    if (error) toast.error(error.message); else toast.success("Friend removed");
    loadAll();
  };

  const toggleJoinAnytime = async (val: boolean) => {
    const { error } = await supabase.from("friend_settings").upsert({ user_id: userId, allow_join_anytime: val, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) { toast.error(error.message); return; }
    setMyJoinAnytime(val);
  };

  const sendInvite = async (friendId: string) => {
    if (!currentMode || !currentRoomCode) { toast.error("Start a game first, then invite friends from here."); return; }
    const { error } = await supabase.from("game_invites").insert({ from_user_id: userId, to_user_id: friendId, from_username: username, mode: currentMode, room_code: currentRoomCode });
    if (error) toast.error(error.message); else toast.success(`Invite sent to ${names[friendId] || "friend"}`);
  };

  const accepted = friendships.filter((f) => f.status === "accepted");
  const incoming = friendships.filter((f) => f.status === "pending" && f.addressee_id === userId);
  const outgoing = friendships.filter((f) => f.status === "pending" && f.requester_id === userId);
  const otherOf = (f: Friendship) => (f.requester_id === userId ? f.addressee_id : f.requester_id);

  const joinStatus = (friendId: string): { canJoin: boolean; label: string; mode?: string; code?: string } => {
    const p = presence[friendId];
    const online = p && Date.now() - new Date(p.last_seen).getTime() < ONLINE_MS;
    if (!online) return { canJoin: false, label: "Offline" };
    if (p.mode === "lobby") return { canJoin: false, label: "In lobby" };
    if (!p.room_code) return { canJoin: false, label: `Playing ${p.mode} (solo game)` };
    const invite = invites.find((i) => i.from_user_id === friendId && i.room_code && new Date(i.expires_at).getTime() > Date.now());
    if (invite) return { canJoin: true, label: `Invited you · ${invite.mode}`, mode: invite.mode, code: invite.room_code! };
    if (joinAnytime[friendId]) return { canJoin: true, label: `Playing ${p.mode}`, mode: p.mode, code: p.room_code };
    return { canJoin: false, label: `Playing ${p.mode} (invite only)` };
  };

  const doJoin = (friendId: string) => {
    const s = joinStatus(friendId);
    if (!s.canJoin || !s.mode || !s.code) return;
    const inv = invites.find((i) => i.from_user_id === friendId);
    if (inv) supabase.from("game_invites").delete().eq("id", inv.id).then(() => {});
    onOpenChange(false);
    onJoin(s.mode, s.code);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setChatWith(null); }}>
      <DialogContent className="max-w-2xl h-[80vh] flex flex-col p-0 gap-0">
        {chatWith ? (
          <FriendChat userId={userId} friendId={chatWith} friendName={names[chatWith] || "Friend"} onBack={() => setChatWith(null)} />
        ) : (
          <>
            <DialogHeader className="p-4 border-b border-border"><DialogTitle>Friends</DialogTitle></DialogHeader>
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              <div className="flex gap-2">
                <Input placeholder="Add friend by username" value={addName} onChange={(e) => setAddName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendRequest()} />
                <Button onClick={sendRequest} className="gap-1"><UserPlus className="w-4 h-4" />Add</Button>
              </div>
              <label className="flex items-center justify-between rounded-lg border border-border p-3 text-sm">
                <span>Friends can join my game anytime<br /><span className="text-xs text-muted-foreground">Off = invite only</span></span>
                <Switch checked={myJoinAnytime} onCheckedChange={toggleJoinAnytime} />
              </label>

              {incoming.length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase text-muted-foreground">Requests</h4>
                  {incoming.map((f) => (
                    <div key={f.id} className="flex items-center justify-between rounded-lg bg-secondary p-2">
                      <span className="font-medium">{names[otherOf(f)] || "…"}</span>
                      <div className="flex gap-1">
                        <Button size="sm" onClick={() => respond(f.id, true)}><Check className="w-4 h-4" /></Button>
                        <Button size="sm" variant="outline" onClick={() => respond(f.id, false)}><X className="w-4 h-4" /></Button>
                      </div>
                    </div>
                  ))}
                </section>
              )}

              <section className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-muted-foreground">Friends ({accepted.length})</h4>
                {accepted.length === 0 && <p className="text-sm text-muted-foreground">No friends yet. Add someone by username.</p>}
                {accepted.map((f) => {
                  const id = otherOf(f);
                  const s = joinStatus(id);
                  const online = s.label !== "Offline";
                  return (
                    <div key={f.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-secondary p-2">
                      <span className={`w-2 h-2 rounded-full ${online ? "bg-primary" : "bg-muted-foreground"}`} />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{names[id] || "…"}</div>
                        <div className="text-xs text-muted-foreground truncate">{s.label}</div>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => setChatWith(id)}>Message</Button>
                      <Button size="sm" variant="outline" onClick={() => sendInvite(id)}>Invite</Button>
                      <Button size="sm" disabled={!s.canJoin} onClick={() => doJoin(id)} className="gap-1"><Gamepad2 className="w-4 h-4" />Join</Button>
                      <Button size="sm" variant="ghost" onClick={() => removeFriend(f.id)} title="Remove friend"><X className="w-4 h-4" /></Button>
                    </div>
                  );
                })}
              </section>

              {outgoing.length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase text-muted-foreground">Sent</h4>
                  {outgoing.map((f) => (
                    <div key={f.id} className="flex items-center justify-between rounded-lg bg-secondary p-2 text-sm">
                      <span>{names[otherOf(f)] || "…"} · pending</span>
                      <Button size="sm" variant="ghost" onClick={() => removeFriend(f.id)}>Cancel</Button>
                    </div>
                  ))}
                </section>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

const FriendChat = ({ userId, friendId, friendName, onBack }: { userId: string; friendId: string; friendName: string; onBack: () => void }) => {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [clips, setClips] = useState<Record<string, Clip>>({});
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [picking, setPicking] = useState(false);
  const [myClips, setMyClips] = useState<Clip[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadClips = useCallback(async (ids: string[]) => {
    const need = ids.filter((id) => id);
    if (!need.length) return;
    const { data } = await supabase.from("game_recordings")
      .select("id,user_id,username,mode,duration_seconds,file_url,clip_start_seconds,created_at").in("id", need);
    if (data) setClips((prev) => ({ ...prev, ...Object.fromEntries((data as Clip[]).map((c) => [c.id, c])) }));
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from("friend_messages").select("*")
        .or(`and(sender_id.eq.${userId},recipient_id.eq.${friendId}),and(sender_id.eq.${friendId},recipient_id.eq.${userId})`)
        .order("created_at", { ascending: true }).limit(200);
      if (cancelled) return;
      const list = (data as Msg[]) || [];
      setMessages(list);
      loadClips(list.map((m) => m.clip_id).filter(Boolean) as string[]);
    })();
    const ch = supabase.channel(`dm-${userId}-${friendId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "friend_messages", filter: `recipient_id=eq.${userId}` }, (p) => {
        const m = p.new as Msg;
        if (m.sender_id !== friendId) return;
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        if (m.clip_id) loadClips([m.clip_id]);
      })
      .subscribe();
    return () => { cancelled = true; supabase.removeChannel(ch); };
  }, [userId, friendId, loadClips]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ block: "end" }); }, [messages.length]);

  const send = async (payload: { content?: string; clip_id?: string }) => {
    setSending(true);
    const { data, error } = await supabase.from("friend_messages")
      .insert({ sender_id: userId, recipient_id: friendId, content: payload.content ?? null, clip_id: payload.clip_id ?? null })
      .select().single();
    setSending(false);
    if (error) { toast.error(error.message.includes("row-level") ? "You can only message friends." : error.message); return false; }
    setMessages((prev) => [...prev, data as Msg]);
    if (payload.clip_id) loadClips([payload.clip_id]);
    return true;
  };

  const sendText = async () => {
    const t = text.trim();
    if (!t || sending) return;
    if (t.length > 2000) { toast.error("Message is too long (2000 max)"); return; }
    if (await send({ content: t })) setText("");
  };

  const openPicker = async () => {
    setPicking(true);
    const { data } = await supabase.from("game_recordings")
      .select("id,user_id,username,mode,duration_seconds,file_url,clip_start_seconds,created_at")
      .eq("user_id", userId).eq("is_clip", true).order("created_at", { ascending: false }).limit(30);
    setMyClips((data as Clip[]) || []);
  };

  const grouped = useMemo(() => messages, [messages]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 p-3 border-b border-border">
        <Button size="icon" variant="ghost" onClick={onBack}><ArrowLeft className="w-4 h-4" /></Button>
        <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center font-bold text-primary">{friendName.slice(0, 1).toUpperCase()}</div>
        <span className="font-semibold">{friendName}</span>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-1.5 bg-muted/30">
        {grouped.length === 0 && <p className="text-center text-sm text-muted-foreground mt-8">Say hi to {friendName} 👋</p>}
        {grouped.map((m, i) => {
          const mine = m.sender_id === userId;
          const prev = grouped[i - 1];
          const showTime = !prev || new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() > 5 * 60_000;
          const clip = m.clip_id ? clips[m.clip_id] : null;
          return (
            <div key={m.id}>
              {showTime && <div className="text-center text-[10px] text-muted-foreground my-2">{new Date(m.created_at).toLocaleString()}</div>}
              <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm shadow-sm ${mine ? "bg-primary text-primary-foreground rounded-br-md" : "bg-card text-card-foreground border border-border rounded-bl-md"}`}>
                  {m.clip_id && (clip ? <div className="w-64 max-w-full mb-1"><ClipPlayer clip={clip} /></div> : <p className="text-xs opacity-80">🎬 Clip unavailable</p>)}
                  {m.content && <p className="whitespace-pre-wrap break-words">{m.content}</p>}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      {picking && (
        <div className="border-t border-border p-3 max-h-48 overflow-y-auto space-y-1">
          <div className="flex justify-between items-center mb-1"><span className="text-xs font-semibold">Share a clip</span><Button size="sm" variant="ghost" onClick={() => setPicking(false)}><X className="w-4 h-4" /></Button></div>
          {myClips.length === 0 && <p className="text-xs text-muted-foreground">You have no clips yet.</p>}
          {myClips.map((c) => (
            <button key={c.id} className="w-full text-left text-sm rounded-md p-2 hover:bg-secondary"
              onClick={async () => { if (await send({ clip_id: c.id })) setPicking(false); }}>
              🎬 {c.mode} · {c.duration_seconds}s · {new Date(c.created_at).toLocaleString()}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2 p-3 border-t border-border">
        <Button size="icon" variant="outline" onClick={openPicker} title="Share a clip"><Film className="w-4 h-4" /></Button>
        <Input className="rounded-full" placeholder="Message" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendText()} />
        <Button size="icon" className="rounded-full" onClick={sendText} disabled={sending || !text.trim()}><Send className="w-4 h-4" /></Button>
      </div>
    </div>
  );
};
