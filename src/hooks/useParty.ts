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
}

const generatePartyCode = () => {
  return Math.floor(10000 + Math.random() * 90000).toString();
};

export const useParty = (userId: string, username: string) => {
  const [party, setParty] = useState<PartyState>({
    code: null,
    members: [],
    isLeader: false,
  });
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const cleanup = useCallback(() => {
    if (channelRef.current) {
      channelRef.current.unsubscribe();
      channelRef.current = null;
    }
    setParty({ code: null, members: [], isLeader: false });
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
        const member = payload.payload as PartyMember;
        setParty((prev) => {
          if (prev.members.some((m) => m.userId === member.userId)) return prev;
          return { ...prev, members: [...prev.members, member] };
        });
        if (member.userId !== userId) {
          toast.success(`${member.username} joined the party!`);
        }
      })
      .on("broadcast", { event: "member_leave" }, (payload) => {
        const leftUserId = payload.payload.userId as string;
        const leftUsername = payload.payload.username as string;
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
        const members = payload.payload.members as PartyMember[];
        setParty((prev) => ({ ...prev, members }));
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          // Announce join
          channel.send({
            type: "broadcast",
            event: "member_join",
            payload: { userId, username, joinedAt: Date.now() } as PartyMember,
          });
        }
      });

    channelRef.current = channel;
    setParty({ code, members: [{ userId, username, joinedAt: Date.now() }], isLeader });
  }, [userId, username, cleanup]);

  const createParty = useCallback(() => {
    const code = generatePartyCode();
    joinChannel(code, true);
    toast.success(`Party created! Code: ${code}`);
    return code;
  }, [joinChannel]);

  const joinParty = useCallback((code: string) => {
    if (code.length !== 5 || !/^\d{5}$/.test(code)) {
      toast.error("Invalid party code. Must be 5 digits.");
      return false;
    }
    joinChannel(code, false);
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
  };
};
