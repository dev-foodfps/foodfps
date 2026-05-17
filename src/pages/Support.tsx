import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import {
  ArrowLeft, MessageCircle, Send, Bug, Lightbulb, HelpCircle,
  ShieldAlert, BookOpen, LifeBuoy, ChevronDown, ChevronUp
} from "lucide-react";

type ChatMessage = { role: "user" | "assistant"; content: string };

const FAQ_ITEMS = [
  { q: "How do I change my username?", a: "Go to Settings (gear icon) in the game lobby and update your username there." },
  { q: "How do I report a player?", a: "Use the Feedback button in the game sidebar or submit a bug report on this page." },
  { q: "I got banned unfairly, what do I do?", a: "Submit a ban appeal below. Include your username and explain what happened." },
  { q: "How do parties work?", a: "Click the Party button below Global Chat. Create a code to share, or enter someone else's code to join their party. The party leader picks the game mode." },
  { q: "Why can't I access a game mode?", a: "Some game modes may be locked by an admin or require a certain role (beta tester, etc). Check with an admin." },
  { q: "How do I earn coins/gems/gold?", a: "Play game modes, complete daily rewards, redeem codes, or progress through the Food Pass." },
  { q: "My game is lagging, what should I do?", a: "Close extra browser tabs, lower device load, and ensure a stable internet connection." },
];

export default function Support() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [username, setUsername] = useState("");

  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: "Hi! I'm the FoodFPS Support Bot. How can I help you today?" }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // Feedback state
  const [feedbackType, setFeedbackType] = useState("bug");
  const [feedbackContent, setFeedbackContent] = useState("");
  const [feedbackSending, setFeedbackSending] = useState(false);

  // Appeal state
  const [appealText, setAppealText] = useState("");
  const [appealSending, setAppealSending] = useState(false);

  // FAQ accordion
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Active tab
  const [tab, setTab] = useState<"chat" | "feedback" | "appeal" | "faq">("chat");

  useEffect(() => {
    if (user) {
      supabase.from("profiles").select("username").eq("user_id", user.id).single()
        .then(({ data }) => { if (data) setUsername(data.username); });
    }
  }, [user]);

  const sendChat = async () => {
    const msg = chatInput.trim();
    if (!msg || chatLoading) return;
    const newMessages: ChatMessage[] = [...chatMessages, { role: "user", content: msg }];
    setChatMessages(newMessages);
    setChatInput("");
    setChatLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke("support-agent", {
        body: { message: msg, username: username || "Guest", history: newMessages.slice(-10) },
      });
      if (error) throw error;
      setChatMessages(prev => [...prev, { role: "assistant", content: data?.reply || "Sorry, I couldn't process that. Please try again." }]);
    } catch {
      setChatMessages(prev => [...prev, { role: "assistant", content: "Support bot is temporarily unavailable. Please try the Feedback or Appeal tabs instead." }]);
    } finally {
      setChatLoading(false);
    }
  };

  const submitFeedback = async () => {
    if (!feedbackContent.trim()) { toast.error("Please enter your feedback"); return; }
    if (!user) { toast.error("Please sign in to submit feedback"); return; }
    setFeedbackSending(true);
    try {
      const { data: ownerRole } = await supabase.from("user_roles").select("user_id").eq("role", "owner").limit(1).maybeSingle();
      const { data: ownerProfile } = ownerRole
        ? await supabase.from("profiles").select("username").eq("user_id", ownerRole.user_id).single()
        : { data: null };

      if (!ownerRole || !ownerProfile) { toast.error("Could not find owner"); return; }

      const typeLabels: Record<string, string> = { bug: "🐛 Bug Report", suggestion: "💡 Suggestion", question: "❓ Question", other: "📝 Other" };

      await supabase.from("messages").insert({
        from_user_id: user.id,
        from_username: username,
        to_user_id: ownerRole.user_id,
        to_username: ownerProfile.username,
        subject: `[Support] ${typeLabels[feedbackType] || feedbackType}`,
        content: feedbackContent.trim(),
        is_feedback: true,
      });

      await supabase.from("feedback_messages").insert({
        from_user_id: user.id,
        from_username: username,
        content: feedbackContent.trim(),
        feedback_type: feedbackType,
      });

      toast.success("Feedback submitted!");
      setFeedbackContent("");
    } catch { toast.error("Failed to submit feedback"); }
    finally { setFeedbackSending(false); }
  };

  const submitAppeal = async () => {
    if (!appealText.trim()) { toast.error("Please describe your appeal"); return; }
    if (!user) { toast.error("Please sign in to submit an appeal"); return; }
    setAppealSending(true);
    try {
      const { data: ownerRole } = await supabase.from("user_roles").select("user_id").eq("role", "owner").limit(1).maybeSingle();
      const { data: ownerProfile } = ownerRole
        ? await supabase.from("profiles").select("username").eq("user_id", ownerRole.user_id).single()
        : { data: null };
      if (!ownerRole || !ownerProfile) { toast.error("Could not find owner"); return; }

      await supabase.from("messages").insert({
        from_user_id: user.id,
        from_username: username,
        to_user_id: ownerRole.user_id,
        to_username: ownerProfile.username,
        subject: "[Ban Appeal]",
        content: appealText.trim(),
        is_appeal: true,
      });
      toast.success("Appeal submitted!");
      setAppealText("");
    } catch { toast.error("Failed to submit appeal"); }
    finally { setAppealSending(false); }
  };

  const tabs = [
    { id: "chat" as const, label: "Live Chat", icon: MessageCircle },
    { id: "feedback" as const, label: "Feedback", icon: Bug },
    { id: "appeal" as const, label: "Ban Appeal", icon: ShieldAlert },
    { id: "faq" as const, label: "FAQ", icon: BookOpen },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0a0a1a] to-[#1a1a2e] text-white">
      {/* Header */}
      <div className="border-b border-white/10 bg-black/30 backdrop-blur-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")} className="text-white hover:bg-white/10">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <LifeBuoy className="w-6 h-6 text-yellow-400" />
          <h1 className="text-xl font-bold">FoodFPS Support Center</h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="mb-4 rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/80">
          Need community help? Join our Discord server at{" "}
          <a
            href="https://discord.gg/B6qQ4U3YJz"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-yellow-300 underline underline-offset-2 hover:text-yellow-200"
          >
            https://discord.gg/B6qQ4U3YJz
          </a>
          .
        </div>
        {/* Tab bar */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === t.id
                  ? "bg-yellow-500 text-black shadow-lg shadow-yellow-500/20"
                  : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              <t.icon className="w-4 h-4" />
              {t.label}
            </button>
          ))}
        </div>

        {/* Chat Tab */}
        {tab === "chat" && (
          <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden">
            <div className="p-3 bg-white/5 border-b border-white/10 flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-green-400" />
              <span className="text-sm font-medium">AI Support Chat</span>
              <span className="ml-auto text-xs text-white/40">Powered by AI</span>
            </div>
            <ScrollArea className="h-[400px] p-4">
              <div className="space-y-3">
                {chatMessages.map((m, i) => (
                  <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[80%] px-3 py-2 rounded-lg text-sm whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-yellow-500/20 text-yellow-100 border border-yellow-500/30"
                        : "bg-white/10 text-white/90 border border-white/10"
                    }`}>
                      {m.content}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-white/10 border border-white/10 px-3 py-2 rounded-lg text-sm text-white/50">
                      Typing...
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
            <div className="p-3 border-t border-white/10 flex gap-2">
              <Input
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && sendChat()}
                placeholder="Describe your issue..."
                className="bg-white/5 border-white/20 text-white placeholder:text-white/30"
              />
              <Button onClick={sendChat} disabled={chatLoading} size="icon" className="bg-yellow-500 hover:bg-yellow-600 text-black">
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {/* Feedback Tab */}
        {tab === "feedback" && (
          <div className="bg-white/5 border border-white/10 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Bug className="w-5 h-5 text-red-400" /> Submit Feedback
            </h2>
            {!user && <p className="text-yellow-400 text-sm">⚠️ You must be signed in to submit feedback.</p>}
            <div>
              <label className="text-sm text-white/60 mb-1 block">Type</label>
              <Select value={feedbackType} onValueChange={setFeedbackType}>
                <SelectTrigger className="bg-white/5 border-white/20 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bug">🐛 Bug Report</SelectItem>
                  <SelectItem value="suggestion">💡 Suggestion</SelectItem>
                  <SelectItem value="question">❓ Question</SelectItem>
                  <SelectItem value="other">📝 Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Textarea
              value={feedbackContent}
              onChange={e => setFeedbackContent(e.target.value)}
              placeholder="Describe the issue or suggestion in detail..."
              className="bg-white/5 border-white/20 text-white placeholder:text-white/30 min-h-[120px]"
            />
            <Button onClick={submitFeedback} disabled={feedbackSending || !user} className="bg-yellow-500 hover:bg-yellow-600 text-black font-bold">
              {feedbackSending ? "Sending..." : "Submit Feedback"}
            </Button>
          </div>
        )}

        {/* Appeal Tab */}
        {tab === "appeal" && (
          <div className="bg-white/5 border border-white/10 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-orange-400" /> Ban Appeal
            </h2>
            <p className="text-sm text-white/60">
              If you believe you were banned unfairly, explain your situation below. Include your username and any relevant details.
            </p>
            {!user && <p className="text-yellow-400 text-sm">⚠️ You must be signed in to submit an appeal.</p>}
            <Textarea
              value={appealText}
              onChange={e => setAppealText(e.target.value)}
              placeholder="Explain why you believe your ban should be lifted..."
              className="bg-white/5 border-white/20 text-white placeholder:text-white/30 min-h-[120px]"
            />
            <Button onClick={submitAppeal} disabled={appealSending || !user} className="bg-orange-500 hover:bg-orange-600 text-black font-bold">
              {appealSending ? "Sending..." : "Submit Appeal"}
            </Button>
          </div>
        )}

        {/* FAQ Tab */}
        {tab === "faq" && (
          <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden">
            <div className="p-4 bg-white/5 border-b border-white/10">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-blue-400" /> Frequently Asked Questions
              </h2>
            </div>
            <div className="divide-y divide-white/10">
              {FAQ_ITEMS.map((faq, i) => (
                <button
                  key={i}
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full text-left p-4 hover:bg-white/5 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm">{faq.q}</span>
                    {openFaq === i ? <ChevronUp className="w-4 h-4 text-white/40" /> : <ChevronDown className="w-4 h-4 text-white/40" />}
                  </div>
                  {openFaq === i && (
                    <p className="mt-2 text-sm text-white/60">{faq.a}</p>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
