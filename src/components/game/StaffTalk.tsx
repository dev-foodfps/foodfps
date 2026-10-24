import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useDisplayRanks } from "@/hooks/useDisplayRanks";
import { RankBadge } from "@/components/RankBadge";

type StaffMessage = { id: string; user_id: string; username: string; message: string; created_at: string };

/** Staff-only chat (Moderator and above; enforced by the database). */
export const StaffTalk = () => {
  const [messages, setMessages] = useState<StaffMessage[]>([]);
  const [text, setText] = useState("");
  const [me, setMe] = useState<{ id: string; username: string } | null>(null);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const rankOf = useDisplayRanks(messages.map(m => m.user_id));

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data } = await supabase.from("staff_messages").select("id,user_id,username,message,created_at").order("created_at", { ascending: false }).limit(100);
      if (active) setMessages(((data || []) as StaffMessage[]).reverse());
    };
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: p } = await supabase.from("profiles").select("username").eq("user_id", user.id).maybeSingle();
      if (active) setMe({ id: user.id, username: p?.username || "Staff" });
    })();
    load();
    const ch = supabase.channel(`staff-talk-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "staff_messages" }, (payload) => {
        const m = payload.new as StaffMessage;
        setMessages(prev => prev.some(x => x.id === m.id) ? prev : [...prev, m].slice(-100));
      }).subscribe();
    return () => { active = false; supabase.removeChannel(ch); };
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ block: "end" }); }, [messages.length]);

  const send = async () => {
    const msg = text.trim();
    if (!msg || !me || sending) return;
    setSending(true);
    const { data, error } = await supabase.from("staff_messages").insert({ user_id: me.id, username: me.username, message: msg.slice(0, 1000) }).select("id,user_id,username,message,created_at").single();
    setSending(false);
    if (error) { toast.error("Only staff (Moderator and above) can post here"); return; }
    setText("");
    if (data) setMessages(prev => prev.some(x => x.id === data.id) ? prev : [...prev, data as StaffMessage]);
  };

  return (
    <div className="flex flex-col h-[60vh] gap-2 p-2">
      <div className="flex-1 overflow-y-auto space-y-2 rounded border border-border p-2">
        {messages.length === 0 && <p className="text-sm text-muted-foreground">No staff messages yet.</p>}
        {messages.map(m => (
          <div key={m.id} className="text-sm">
            <span className="font-medium text-primary">{m.username}<RankBadge rank={rankOf(m.user_id)} /></span>
            <span className="ml-2 text-[10px] text-muted-foreground">{new Date(m.created_at).toLocaleString()}</span>
            <div className="text-foreground break-words">{m.message}</div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="flex gap-2">
        <Input value={text} maxLength={1000} placeholder="Message staff..." onChange={e => setText(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} />
        <Button onClick={send} disabled={sending || !text.trim()}>Send</Button>
      </div>
    </div>
  );
};
