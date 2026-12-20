import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface PartyMember {
  userId: string;
  username: string;
  joinedAt: number;
}

export interface PartyState {
  code: string | null;
  members: PartyMember[];
  isLeader: boolean;
  selectedMode: string | null;
}

const generatePartyCode = () => {
  return Math.floor(10000 + Math.random() * 90000).toString();
};

const normalizePartyCode = (code: string) => code.trim().toLowerCase();

const isValidPartyCode = (code: string) => {
  return /^\d{5}$/.test(code) || /^auto-[a-z0-9-]+$/.test(code);
};

export const useParty = (userId: string, username: string) => {
  const [party, setParty] = useState<PartyState>({
    code: null,
    members: [],
    isLeader: false,
    selectedMode: null,
  });
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const onModeChangeRef = useRef<((mode: string) => void) | null>(null);

  const cleanup = useCallback(() => {
    if (channelRef.current) {
      channelRef.current.unsubscribe();
      channelRef.current = null;
    }
    setParty({ code: null, members: [], isLeader: false, selectedMode: null });
  }, []);

  const joinChannel = useCallback((code: string, isLeader: boolean) => {
    if (channelRef.current) {
      channelRef.current.unsubscribe();
    }

    const channel = supabase.channel(`party-${code}`, {
      config: { broadcast: { self: true } },
    });

    channel
      .on("broadcast", { event: "member_join" }, (payload) => {
        const member = payload["payload"] as PartyMember;
        setParty((prev) => {
          if (prev.members.some((m) => m.userId === member.userId)) return prev;
          return { ...prev, members: [...prev.members, member] };
        });
        if (member.userId !== userId) {
          toast.success(`${member.username} joined the party!`);
        }
      })
      .on("broadcast", { event: "member_leave" }, (payload) => {
        const leftUserId = payload["payload"].userId as string;
        const leftUsername = payload["payload"].username as string;
        setParty((prev) => ({
          ...prev,
          members: prev.members.filter((m) => m.userId !== leftUserId),
        }));
        if (leftUserId !== userId) {
          toast.info(`${leftUsername} left the party.`);
        }
      })
      .on("broadcast", { event: "party_disband" }, () => {
        toast.info("Party has been disbanded.");
        cleanup();
      })
      .on("broadcast", { event: "sync_members" }, (payload) => {
        const members = payload["payload"].members as PartyMember[];
        setParty((prev) => ({ ...prev, members }));
      })
      .on("broadcast", { event: "leader_select_mode" }, (payload) => {
        const mode = payload["payload"].mode as string;
        const leaderName = payload["payload"].leaderName as string;
        setParty((prev) => ({ ...prev, selectedMode: mode }));
        // Only notify non-leaders
        if (!isLeader) {
          toast.info(`${leaderName} selected ${mode.toUpperCase()} mode!`, { duration: 3000 });
        }
      })
      .on("broadcast", { event: "leader_start_game" }, (payload) => {
        const mode = payload["payload"].mode as string;
        const leaderName = payload["payload"].leaderName as string;
        setParty((prev) => ({ ...prev, selectedMode: mode }));
        // Trigger mode change for non-leaders
        if (!isLeader && onModeChangeRef.current) {
          toast.success(`${leaderName} started ${mode.toUpperCase()}! Joining...`);
          onModeChangeRef.current(mode);
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          channel.send({
            type: "broadcast",
            event: "member_join",
            payload: { userId, username, joinedAt: Date.now() } as PartyMember,
          });
        }
      });

    channelRef.current = channel;
    setParty({ code, members: [{ userId, username, joinedAt: Date.now() }], isLeader, selectedMode: null });
  }, [userId, username, cleanup]);

  const createParty = useCallback(() => {
    const code = generatePartyCode();
    joinChannel(code, true);
    toast.success(`Party created! Code: ${code}`);
    return code;
  }, [joinChannel]);

  const joinParty = useCallback((code: string) => {
    const normalizedCode = normalizePartyCode(code);
    if (!isValidPartyCode(normalizedCode)) {
      toast.error("Invalid party code. Use 5 digits or auto-partycode.");
      return false;
    }
    joinChannel(normalizedCode, false);
    return true;
  }, [joinChannel]);

  const leaveParty = useCallback(() => {
    if (!channelRef.current || !party.code) return;

    if (party.isLeader) {
      channelRef.current.send({
        type: "broadcast",
        event: "party_disband",
        payload: {},
      });
    } else {
      channelRef.current.send({
        type: "broadcast",
        event: "member_leave",
        payload: { userId, username },
      });
    }

    setTimeout(cleanup, 200);
    toast.info("Left the party.");
  }, [party.code, party.isLeader, userId, username, cleanup]);

  /** Leader broadcasts their selected game mode to all party members */
  const broadcastMode = useCallback((mode: string) => {
    if (!channelRef.current || !party.isLeader) return;
    channelRef.current.send({
      type: "broadcast",
      event: "leader_select_mode",
      payload: { mode, leaderName: username },
    });
    setParty((prev) => ({ ...prev, selectedMode: mode }));
  }, [party.isLeader, username]);

  /** Leader starts the game — all party members get switched to the mode */
  const startPartyGame = useCallback((mode: string) => {
    if (!channelRef.current || !party.isLeader) return;
    channelRef.current.send({
      type: "broadcast",
      event: "leader_start_game",
      payload: { mode, leaderName: username },
    });
    setParty((prev) => ({ ...prev, selectedMode: mode }));
  }, [party.isLeader, username]);

  /** Register a callback for when the leader starts a game (used by non-leaders) */
  const onLeaderStartGame = useCallback((callback: (mode: string) => void) => {
    onModeChangeRef.current = callback;
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (channelRef.current) {
        channelRef.current.unsubscribe();
      }
    };
  }, []);

  return {
    party,
    createParty,
    joinParty,
    leaveParty,
    isInParty: !!party.code,
    partyMembers: party.members,
    partyCode: party.code,
    broadcastMode,
    startPartyGame,
    onLeaderStartGame,
    selectedMode: party.selectedMode,
  };
};
