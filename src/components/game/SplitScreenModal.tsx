import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Users, X } from "lucide-react";
import { enableSplitScreen, disableSplitScreen, type ControlScheme, type SlotConfig } from "@/utils/splitScreen";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface SplitScreenModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hostUsername: string;
  hostUserId: string | null;
  isMobile: boolean;
}

interface SlotForm {
  enabled: boolean;
  username: string;
  password: string;
  userId: string | null;
}

export function SplitScreenModal({ open, onOpenChange, hostUsername, hostUserId, isMobile }: SplitScreenModalProps) {
  const maxSlots = isMobile ? 2 : 4;
  const [slots, setSlots] = useState<SlotForm[]>(() =>
    Array.from({ length: 4 }, (_, i) => ({
      enabled: i === 0,
      username: i === 0 ? hostUsername : "",
      password: "",
      userId: i === 0 ? hostUserId : null,
    }))
  );
  const [signingIn, setSigningIn] = useState<number | null>(null);

  const updateSlot = (idx: number, patch: Partial<SlotForm>) => {
    setSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const handleSignIn = async (idx: number) => {
    const slot = slots[idx];
    if (!slot.username || !slot.password) {
      toast.error("Username and password required");
      return;
    }
    setSigningIn(idx);
    try {
      // Find email for username (project uses username login)
      const { data: profile } = await supabase
        .from("profiles")
        .select("user_id")
        .ilike("username", slot.username)
        .maybeSingle();
      if (!profile) {
        toast.error("User not found");
        return;
      }
      // We can't sign in P2 to a separate session in the same browser tab
      // without losing P1's session. Store the user_id locally for progression
      // routing only — actual auth stays as P1's session.
      updateSlot(idx, { userId: profile.user_id, password: "" });
      toast.success(`P${idx + 1} linked to ${slot.username} (progression only)`);
    } catch (err) {
      toast.error("Link failed");
    } finally {
      setSigningIn(null);
    }
  };

  const handleStart = () => {
    const active = slots.slice(0, maxSlots).filter((s) => s.enabled);
    if (active.length < 2) {
      toast.error("Enable at least 2 players");
      return;
    }
    const configs: SlotConfig[] = active.map((s, i) => {
      const scheme: ControlScheme = isMobile
        ? i === 0
          ? "touch_left"
          : "touch_right"
        : i === 0
          ? "wasd_mouse"
          : "arrows_tl";
      return {
        scheme,
        username: s.username || `P${i + 1}`,
        userId: s.userId,
      };
    });
    enableSplitScreen(configs);
    toast.success(`Split-screen enabled (${configs.length} players)`);
    onOpenChange(false);
  };

  const handleDisable = () => {
    disableSplitScreen();
    toast.info("Split-screen disabled");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Split-Screen Co-op
          </DialogTitle>
          <DialogDescription>
            Play with up to {maxSlots} players on one device. P1 keeps mouse + WASD; P2 uses arrow keys + T (shoot) + L (reload).
            {!isMobile && " P3/P4 keyboard support is not available — use touch devices for more than 2 players."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {slots.slice(0, maxSlots).map((slot, idx) => {
            const isP1 = idx === 0;
            const controls = isMobile
              ? idx === 0
                ? "Touch (left half of screen)"
                : "Touch (right half of screen)"
              : isP1
                ? "WASD + Mouse + R"
                : idx === 1
                  ? "Arrow Keys + T (shoot) + L (reload)"
                  : "Disabled (keyboard supports max 2)";
            const slotDisabled = !isMobile && idx >= 2;

            return (
              <div
                key={idx}
                className={`border rounded-lg p-3 ${slot.enabled ? "border-primary/50 bg-primary/5" : "border-border"} ${
                  slotDisabled ? "opacity-50" : ""
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={slot.enabled}
                      disabled={isP1 || slotDisabled}
                      onChange={(e) => updateSlot(idx, { enabled: e.target.checked })}
                      className="w-4 h-4"
                    />
                    <span className="font-bold">P{idx + 1}</span>
                    {isP1 && <span className="text-xs text-muted-foreground">(host, always on)</span>}
                  </div>
                  <span className="text-xs text-muted-foreground">{controls}</span>
                </div>

                {slot.enabled && !isP1 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
                    <Input
                      placeholder="Username (optional)"
                      value={slot.username}
                      onChange={(e) => updateSlot(idx, { username: e.target.value })}
                      disabled={slotDisabled}
                    />
                    <Input
                      type="password"
                      placeholder="Password (optional)"
                      value={slot.password}
                      onChange={(e) => updateSlot(idx, { password: e.target.value })}
                      disabled={slotDisabled}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleSignIn(idx)}
                      disabled={signingIn === idx || slotDisabled || !slot.username}
                    >
                      {slot.userId ? "✓ Linked" : signingIn === idx ? "Linking…" : "Link account"}
                    </Button>
                  </div>
                )}
                {slot.enabled && !isP1 && (
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Linking lets this player earn their own kills/score. Optional — guests play without progression.
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex gap-2 justify-end pt-2">
          <Button variant="ghost" onClick={handleDisable}>
            <X className="w-4 h-4 mr-1" />
            Turn off split-screen
          </Button>
          <Button onClick={handleStart}>
            <Users className="w-4 h-4 mr-1" />
            Enable
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
