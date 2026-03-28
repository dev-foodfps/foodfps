import { useState, useEffect } from "react";
import { Mic } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { VoiceTermsModal } from "./VoiceTermsModal";
import { VoiceChatModal } from "./VoiceChatModal";

interface VoiceChatButtonProps {
  userId: string;
  username: string;
}

export const VoiceChatButton = ({ userId, username }: VoiceChatButtonProps) => {
  const [voiceTermsAccepted, setVoiceTermsAccepted] = useState<boolean | null>(null);
  const [showVoiceTerms, setShowVoiceTerms] = useState(false);
  const [showVoiceChat, setShowVoiceChat] = useState(false);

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

  const handleClick = () => {
    if (voiceTermsAccepted === null) return; // still loading
    if (!voiceTermsAccepted) {
      setShowVoiceTerms(true);
    } else {
      setShowVoiceChat(true);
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
    setShowVoiceChat(true);
    toast.success("Voice chat enabled!");
  };

  const handleDenyTerms = () => {
    setShowVoiceTerms(false);
    toast("Voice chat requires accepting the terms.");
  };

  return (
    <>
      <button
        onClick={handleClick}
        className="fixed top-4 left-1/2 transform -translate-x-1/2 z-40 flex items-center gap-1.5 px-3 py-2 rounded-full bg-primary/80 hover:bg-primary text-primary-foreground transition-all hover:scale-110 shadow-lg backdrop-blur-sm"
        title="Voice Chat"
      >
        <Mic className="w-4 h-4" />
        <span className="text-xs font-bold">Voice</span>
      </button>

      <VoiceTermsModal
        open={showVoiceTerms}
        onAccept={handleAcceptTerms}
        onDeny={handleDenyTerms}
      />

      <VoiceChatModal
        open={showVoiceChat}
        onOpenChange={setShowVoiceChat}
        userId={userId}
        username={username}
      />
    </>
  );
};
