import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Mic } from "lucide-react";

interface VoiceTermsModalProps {
  open: boolean;
  onAccept: () => void;
  onDeny: () => void;
}

export const VoiceTermsModal = ({ open, onAccept, onDeny }: VoiceTermsModalProps) => {
  const [agreed, setAgreed] = useState(false);

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-lg border-border bg-card max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-center bg-gradient-primary bg-clip-text text-transparent flex items-center justify-center gap-2">
            <Mic className="w-6 h-6 text-primary" />
            Voice Chat Terms
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="flex-1 max-h-[50vh] border border-border rounded-md p-4 bg-background">
          <div className="space-y-3 text-sm text-foreground leading-relaxed">
            <h3 className="font-bold text-base">Voice Chat Code of Conduct</h3>
            <p>By using Voice Chat in Food FPS, you agree to the following rules:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li><strong>No profanity, slurs, or hate speech.</strong> This includes any discriminatory language based on race, gender, sexuality, religion, or disability.</li>
              <li><strong>No harassment or bullying.</strong> Do not target, threaten, or intimidate other players through voice.</li>
              <li><strong>No screaming, ear-rape, or disruptive audio.</strong> Keep your microphone volume at a reasonable level.</li>
              <li><strong>No sharing personal information.</strong> Do not share your own or others' personal details (addresses, phone numbers, etc.).</li>
              <li><strong>No NSFW or inappropriate content.</strong> Keep all voice communications appropriate for all ages.</li>
              <li><strong>No impersonation.</strong> Do not pretend to be moderators, admins, or other players.</li>
              <li><strong>No spam or repetitive noises.</strong> This includes playing music, sound effects, or repeating the same thing.</li>
            </ul>
            <h3 className="font-bold text-base mt-4">Enforcement</h3>
            <ul className="list-disc pl-5 space-y-2">
              <li>Other players can <strong>report</strong> you for voice chat violations.</li>
              <li>Moderators can <strong>mute</strong> you from voice chat temporarily or permanently.</li>
              <li>Severe violations may result in a <strong>full game ban</strong>.</li>
              <li>Voice audio is <strong>NOT recorded or stored</strong> — but reports from other players are taken seriously.</li>
            </ul>
            <p className="text-muted-foreground text-xs mt-4">
              These terms are in addition to the main Terms of Service. Violation of voice chat rules carries the same penalties as text chat violations.
            </p>
          </div>
        </ScrollArea>

        <div className="flex items-center gap-2 mt-2">
          <Checkbox
            id="voice-terms-agree"
            checked={agreed}
            onCheckedChange={(checked) => setAgreed(checked === true)}
          />
          <label htmlFor="voice-terms-agree" className="text-sm text-foreground cursor-pointer">
            I agree to follow the Voice Chat Code of Conduct
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-2">
          <Button variant="destructive" onClick={onDeny}>
            Deny
          </Button>
          <Button variant="gaming" disabled={!agreed} onClick={onAccept}>
            Accept & Enable Voice
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
