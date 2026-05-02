import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const TRIGGER = "D3F4ULT";
const UNLOCK_CODE = "open";
const BOTS_CODE = "spawnbots";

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
    const openHandler = () => setOpen(true);
    window.addEventListener("openworld-secret-prompt", openHandler);
    return () => window.removeEventListener("openworld-secret-prompt", openHandler);
  }, [enabled]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = code.trim().toLowerCase();
    if (entered === UNLOCK_CODE) {
      setError(false);
      setCode("");
      setOpen(false);
      toast.success("🌍 Open World unlocked");
      onUnlock();
    } else if (entered === BOTS_CODE) {
      setError(false);
      setCode("");
      toast.loading("Spawning 15 bot accounts...", { id: "spawn-bots" });
      try {
        const { data, error: fnErr } = await supabase.functions.invoke("setup-bots");
        if (fnErr) throw fnErr;
        toast.success(`Created ${data?.created ?? 15} bot accounts`, { id: "spawn-bots" });
        setOpen(false);
      } catch (err: any) {
        toast.error(`Failed: ${err?.message ?? "unknown error"}`, { id: "spawn-bots" });
      }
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
