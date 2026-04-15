import { useState } from "react";
import { Users, Copy, LogOut, Plus, ArrowRight, X, Crown, Play, Gamepad2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import type { PartyMember } from "@/hooks/useParty";

const PARTY_GAME_MODES = [
  { value: "survival", label: "Survival" },
  { value: "zombie", label: "Zombie" },
  { value: "boss", label: "Boss" },
  { value: "ranked", label: "Ranked" },
  { value: "arena", label: "Arena" },
  { value: "infection", label: "Infection" },
  { value: "ctf", label: "Capture the Flag" },
  { value: "koth", label: "King of the Hill" },
  { value: "gungame", label: "Gun Game" },
  { value: "vip", label: "Protect the VIP" },
  { value: "lms", label: "Last Man Standing" },
  { value: "dodgeball", label: "Dodgeball" },
  { value: "payload", label: "Payload" },
  { value: "sniper", label: "Sniper Elite" },
  { value: "tag", label: "Tag" },
  { value: "bounty", label: "Bounty Hunter" },
  { value: "demolition", label: "Demolition" },
  { value: "medic", label: "Medic" },
];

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
  selectedMode: string | null;
  onBroadcastMode: (mode: string) => void;
  onStartPartyGame: (mode: string) => void;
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
  selectedMode,
  onBroadcastMode,
  onStartPartyGame,
}: PartyModalProps) => {
  const [joinCode, setJoinCode] = useState("");
  const [chosenMode, setChosenMode] = useState<string>("");

  if (!open) return null;

  const handleCopyCode = () => {
    if (partyCode) {
      navigator.clipboard.writeText(partyCode);
      toast.success("Party code copied!");
    }
  };

  const normalizedJoinCode = joinCode.trim().toLowerCase();
  const canJoin = /^\d{5}$/.test(normalizedJoinCode) || /^auto-[a-z0-9-]+$/.test(normalizedJoinCode);

  const handleJoin = () => {
    if (!canJoin) return;
    if (onJoinParty(normalizedJoinCode)) {
      setJoinCode("");
    }
  };

  const handleSelectMode = (mode: string) => {
    setChosenMode(mode);
    onBroadcastMode(mode);
  };

  const handleStartGame = () => {
    const mode = chosenMode || selectedMode;
    if (!mode) {
      toast.error("Select a game mode first!");
      return;
    }
    onStartPartyGame(mode);
    onClose();
  };

  const displayMode = selectedMode || chosenMode;
  const modeLabel = PARTY_GAME_MODES.find(m => m.value === displayMode)?.label || displayMode;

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
                      {member.userId !== currentUserId && !isLeader && partyMembers[0]?.userId === member.userId && (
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

              {/* Leader: Game Mode Selection */}
              {isLeader ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Gamepad2 className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-semibold text-foreground">Choose Game Mode</h3>
                  </div>
                  <Select value={chosenMode || selectedMode || ""} onValueChange={handleSelectMode}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a game mode..." />
                    </SelectTrigger>
                    <SelectContent>
                      {PARTY_GAME_MODES.map((mode) => (
                        <SelectItem key={mode.value} value={mode.value}>
                          {mode.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Button
                    className="w-full gap-2"
                    onClick={handleStartGame}
                    disabled={!chosenMode && !selectedMode}
                  >
                    <Play className="w-4 h-4" />
                    Start Game{displayMode ? ` — ${modeLabel}` : ""}
                  </Button>
                </div>
              ) : (
                /* Non-leader: show selected mode */
                <div className="bg-primary/10 border border-primary/20 rounded-lg p-3">
                  {displayMode ? (
                    <p className="text-sm text-primary flex items-center gap-2">
                      <Gamepad2 className="w-4 h-4" />
                      Leader selected: <span className="font-bold">{modeLabel}</span>
                      <br />
                      <span className="text-xs text-muted-foreground">Waiting for leader to start...</span>
                    </p>
                  ) : (
                    <p className="text-xs text-primary">
                      🎮 Waiting for party leader to select a game mode...
                    </p>
                  )}
                </div>
              )}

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
                <p className="text-xs text-muted-foreground">Supports 5-digit codes or auto-partycode.</p>
                <div className="flex gap-2">
                  <Input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.slice(0, 40))}
                    placeholder="12345 or auto-partycode"
                    maxLength={40}
                    className="text-center text-lg font-mono tracking-widest"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleJoin();
                    }}
                  />
                  <Button onClick={handleJoin} disabled={!canJoin}>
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
