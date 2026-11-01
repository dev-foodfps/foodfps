import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useDisplayRanks } from "@/hooks/useDisplayRanks";
import { RankBadge } from "@/components/RankBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FunctionsHttpError } from "@supabase/supabase-js";

type SlackMessage = { ts: string; author: string; text: string };

const callSlack = async (body: Record<string, unknown>) => {
  const { data, error } = await supabase.functions.invoke("staff-slack", { body });
  if (error) {
    const details = error instanceof FunctionsHttpError ? await error.context.text() : error.message;
    throw new Error(details);
  }
  return data;
};

/** Slack #general only — messages are sent with "sent by <username>" appended by the server. */
const SlackGeneral = () => {
  const [messages, setMessages] = useState<SlackMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const load = async () => {
    try { const d = await callSlack({ action: "list" }); setMessages(d.messages || []); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load Slack"); }
  };
  useEffect(() => { void load(); const t = window.setInterval(() => void load(), 10000); return () => window.clearInterval(t); }, []);
  useEffect(() => { bottomRef.current?.scrollIntoView({ block: "end" }); }, [messages.length]);
  const send = async () => {
    const msg = text.trim();
    if (!msg || sending) return;
    setSending(true);
    try { await callSlack({ action: "send", message: msg }); setText(""); await load(); }
    catch { toast.error("Could not send to Slack"); }
    finally { setSending(false); }
  };
  return (
    <div className="flex flex-col h-[55vh] gap-2">
      <div className="flex-1 overflow-y-auto space-y-2 rounded border border-border p-2">
        {error && <p className="text-sm text-destructive">Could not load Slack messages.</p>}
        {!error && messages.length === 0 && <p className="text-sm text-muted-foreground">No messages in #general yet.</p>}
        {messages.map(m => (
          <div key={m.ts} className="text-sm">
            <span className="font-medium text-primary">{m.author}</span>
            <span className="ml-2 text-[10px] text-muted-foreground">{new Date(Number(m.ts) * 1000).toLocaleString()}</span>
            <div className="text-foreground break-words whitespace-pre-wrap">{m.text}</div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="flex gap-2">
        <Input value={text} maxLength={1000} placeholder="Message #general in Slack..." onChange={e => setText(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} />
        <Button onClick={send} disabled={sending || !text.trim()}>Send</Button>
      </div>
    </div>
  );
};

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
    <Tabs defaultValue="staff" className="p-2">
      <TabsList className="grid w-full grid-cols-2"><TabsTrigger value="staff">Staff Chat</TabsTrigger><TabsTrigger value="slack">Slack #general</TabsTrigger></TabsList>
      <TabsContent value="slack"><SlackGeneral /></TabsContent>
      <TabsContent value="staff">
    <div className="flex flex-col h-[55vh] gap-2">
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
      </TabsContent>
    </Tabs>
  );
};
