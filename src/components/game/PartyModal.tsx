import { useState } from "react";
import { Users, Copy, LogOut, Plus, ArrowRight, X, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import type { PartyMember } from "@/hooks/useParty";

interface PartyModalProps {
  open: boolean;
  onClose: () => void;
  isInParty: boolean;
  partyCode: string | null;
  partyMembers: PartyMember[];
  isLeader: boolean;
  onCreateParty: () => string;
  onJoinParty: (code: string) => boolean;
  onLeaveParty: () => void;
  currentUserId: string;
}

export const PartyModal = ({
  open,
  onClose,
  isInParty,
  partyCode,
  partyMembers,
  isLeader,
  onCreateParty,
  onJoinParty,
  onLeaveParty,
  currentUserId,
}: PartyModalProps) => {
  const [joinCode, setJoinCode] = useState("");

  if (!open) return null;

  const handleCopyCode = () => {
    if (partyCode) {
      navigator.clipboard.writeText(partyCode);
      toast.success("Party code copied!");
    }
  };

  const handleJoin = () => {
    const trimmed = joinCode.trim();
    if (onJoinParty(trimmed)) {
      setJoinCode("");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-card/95 backdrop-blur-md rounded-2xl border border-border shadow-2xl w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">Party</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-secondary text-muted-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {isInParty ? (
            <>
              {/* Party info */}
              <div className="bg-secondary/50 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Party Code</span>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-mono font-bold text-primary tracking-widest">{partyCode}</span>
                    <button
                      onClick={handleCopyCode}
                      className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="text-sm text-muted-foreground">
                  Share this code with friends so they can join your party.
                </div>
              </div>

              {/* Members list */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">
                  Members ({partyMembers.length})
                </h3>
                <div className="space-y-1.5">
                  {partyMembers.map((member) => (
                    <div
                      key={member.userId}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary/30"
                    >
                      {member.userId === currentUserId && isLeader && (
                        <Crown className="w-4 h-4 text-yellow-500 flex-shrink-0" />
                      )}
                      <span className="text-sm font-medium text-foreground flex-1">
                        {member.username}
                        {member.userId === currentUserId && (
                          <span className="text-xs text-muted-foreground ml-1">(You)</span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Info about party gameplay */}
              <div className="bg-primary/10 border border-primary/20 rounded-lg p-3">
                <p className="text-xs text-primary">
                  🎮 Party members will be on the same team in team-based game modes like CTF, KOTH, Payload, Infection, and more!
                </p>
              </div>

              {/* Leave button */}
              <Button
                variant="destructive"
                className="w-full"
                onClick={onLeaveParty}
              >
                <LogOut className="w-4 h-4 mr-2" />
                {isLeader ? "Disband Party" : "Leave Party"}
              </Button>
            </>
          ) : (
            <>
              {/* Create party */}
              <Button
                className="w-full gap-2"
                onClick={() => onCreateParty()}
              >
                <Plus className="w-4 h-4" />
                Create Party
              </Button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">or</span>
                </div>
              </div>

              {/* Join party */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Enter Party Code</label>
                <div className="flex gap-2">
                  <Input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, "").slice(0, 5))}
                    placeholder="12345"
                    maxLength={5}
                    className="text-center text-lg font-mono tracking-widest"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleJoin();
                    }}
                  />
                  <Button onClick={handleJoin} disabled={joinCode.length !== 5}>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
