import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";

const TRIGGER = "D3F4ULT";
const UNLOCK_CODE = "open";

interface SecretOpenWorldUnlockProps {
  onUnlock: () => void;
  enabled?: boolean;
}

export const SecretOpenWorldUnlock = ({ onUnlock, enabled = true }: SecretOpenWorldUnlockProps) => {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let buffer = "";
    let resetTimer: ReturnType<typeof setTimeout> | null = null;

    // Map e.code -> the logical character we expect in TRIGGER
    const codeToChar = (code: string): string => {
      if (code.startsWith("Key") && code.length === 4) return code[3].toUpperCase();
      if (code.startsWith("Digit") && code.length === 6) return code[5];
      return "";
    };

    const handler = (e: KeyboardEvent) => {
      if (!e.shiftKey) { buffer = ""; return; }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;

      const ch = codeToChar(e.code);
      if (!ch) return;

      buffer += ch;
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(() => { buffer = ""; }, 2000);

      if (!TRIGGER.startsWith(buffer)) {
        buffer = TRIGGER.startsWith(ch) ? ch : "";
      }
      if (buffer === TRIGGER) {
        buffer = "";
        setOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, [enabled]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim().toLowerCase() === UNLOCK_CODE) {
      setError(false);
      setCode("");
      setOpen(false);
      toast.success("🌍 Open World unlocked");
      onUnlock();
    } else {
      setError(true);
      toast.error("Invalid code");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-primary" />
            Enter Secret Code
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Enter code..."
            className={error ? "border-destructive" : ""}
          />
          {error && <p className="text-xs text-destructive">Invalid code.</p>}
          <Button type="submit" className="w-full">Unlock</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
