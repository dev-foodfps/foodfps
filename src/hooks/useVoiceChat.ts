import { useRef, useState, useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { createVoiceChanger, type VoiceChanger } from "@/lib/voiceChanger";

interface VoiceUser {
  userId: string;
  username: string;
  isMuted: boolean;
  isSpeaking: boolean;
}

// Same banned words as GlobalChat
const BANNED_WORDS = [
  "arse", "arsehead", "arsehole", "ass", "asshole",
  "bastard", "bitch", "bloody", "bollocks", "brotherfucker", "bugger", "bullshit",
  "child-fucker", "cock", "cocksucker", "crap", "cunt",
  "dammit", "damn", "damned", "dick", "dick-head", "dickhead", "dumb-ass", "dumbass", "dyke",
  "fag", "faggot", "father-fucker", "fatherfucker", "fuck", "fucked", "fucker", "fucking",
  "goddammit", "goddamn", "goddamned", "goddamnit", "godsdamn",
  "hell", "horseshit",
  "jackarse", "jack-ass", "jackass",
  "kike",
  "mother-fucker", "motherfucker",
  "nigga", "nigra",
  "pigfucker", "piss", "prick", "pussy",
  "shit", "shite", "sisterfuck", "sisterfucker", "slut", "spastic",
  "tranny", "twat",
  "wanker"
];

export const useVoiceChat = (userId: string, username: string) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isMicOn, setIsMicOn] = useState(false);
  const [currentChannel, setCurrentChannel] = useState<string | null>(null);
  const [connectedUsers, setConnectedUsers] = useState<VoiceUser[]>([]);
  const [isMuted, setIsMuted] = useState(false);

  const localStreamRef = useRef<MediaStream | null>(null);
  const changerRef = useRef<VoiceChanger | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const remoteAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const iceServers = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];

  const cleanup = useCallback(() => {
    // Stop local stream
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    localStreamRef.current = null;
    changerRef.current?.close();
    changerRef.current = null;

    // Close all peer connections
    peerConnectionsRef.current.forEach(pc => pc.close());
    peerConnectionsRef.current.clear();

    // Remove remote audio elements
    remoteAudiosRef.current.forEach(audio => {
      audio.pause();
      audio.srcObject = null;
      if (audio.parentNode) audio.parentNode.removeChild(audio);
    });
    remoteAudiosRef.current.clear();

    // Unsubscribe from realtime channel
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    setIsConnected(false);
    setIsMicOn(false);
    setCurrentChannel(null);
    setConnectedUsers([]);
  }, []);

  const createPeerConnection = useCallback((remoteUserId: string, remoteUsername: string) => {
    const pc = new RTCPeerConnection({ iceServers });

    // Add local tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate && channelRef.current) {
        channelRef.current.send({
          type: "broadcast",
          event: "ice-candidate",
          payload: {
            candidate: event.candidate,
            from: userId,
            to: remoteUserId,
          },
        });
      }
    };

    // Handle remote stream
    pc.ontrack = (event) => {
      const remoteStream = event.streams[0];
      if (remoteStream) {
        let audio = remoteAudiosRef.current.get(remoteUserId);
        if (!audio) {
          audio = new Audio();
          audio.autoplay = true;
          // Some browsers need the element in the DOM
          audio.style.display = "none";
          document.body.appendChild(audio);
          remoteAudiosRef.current.set(remoteUserId, audio);
        }
        audio.srcObject = remoteStream;
        // Explicitly play to bypass autoplay restrictions (user already clicked mic button)
        audio.play().catch(err => {
          console.warn("Audio play failed, retrying:", err);
          // Retry after a short delay
          setTimeout(() => audio!.play().catch(() => {}), 500);
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
        peerConnectionsRef.current.delete(remoteUserId);
        const remoteAudio = remoteAudiosRef.current.get(remoteUserId);
        if (remoteAudio) {
          remoteAudio.pause();
          remoteAudio.srcObject = null;
          if (remoteAudio.parentNode) remoteAudio.parentNode.removeChild(remoteAudio);
        }
        remoteAudiosRef.current.delete(remoteUserId);
        setConnectedUsers(prev => prev.filter(u => u.userId !== remoteUserId));
      }
    };

    peerConnectionsRef.current.set(remoteUserId, pc);
    
    setConnectedUsers(prev => {
      if (prev.some(u => u.userId === remoteUserId)) return prev;
      return [...prev, { userId: remoteUserId, username: remoteUsername, isMuted: false, isSpeaking: false }];
    });

    return pc;
  }, [userId]);

  const joinChannel = useCallback(async (channelId: string) => {
    try {
      // Get microphone
      const raw = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Route the mic through the voice changer so peers hear the chosen pitch
      const changer = await createVoiceChanger(raw);
      changerRef.current = changer;
      localStreamRef.current = changer.stream;

      // Subscribe to signaling channel
      const channel = supabase.channel(`voice-${channelId}`, {
        config: { broadcast: { self: false } },
      });

      channelRef.current = channel;
      setCurrentChannel(channelId);

      channel
        .on("broadcast", { event: "user-joined" }, async ({ payload }) => {
          if (payload.userId === userId) return;
          // Create offer for new user
          const pc = createPeerConnection(payload.userId, payload.username);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          channel.send({
            type: "broadcast",
            event: "offer",
            payload: { offer, from: userId, fromUsername: username, to: payload.userId },
          });
        })
        .on("broadcast", { event: "offer" }, async ({ payload }) => {
          if (payload.to !== userId) return;
          const pc = createPeerConnection(payload.from, payload.fromUsername);
          await pc.setRemoteDescription(new RTCSessionDescription(payload.offer));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          channel.send({
            type: "broadcast",
            event: "answer",
            payload: { answer, from: userId, to: payload.from },
          });
        })
        .on("broadcast", { event: "answer" }, async ({ payload }) => {
          if (payload.to !== userId) return;
          const pc = peerConnectionsRef.current.get(payload.from);
          if (pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(payload.answer));
          }
        })
        .on("broadcast", { event: "ice-candidate" }, async ({ payload }) => {
          if (payload.to !== userId) return;
          const pc = peerConnectionsRef.current.get(payload.from);
          if (pc) {
            await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
          }
        })
        .on("broadcast", { event: "user-left" }, ({ payload }) => {
          const pc = peerConnectionsRef.current.get(payload.userId);
          if (pc) {
            pc.close();
            peerConnectionsRef.current.delete(payload.userId);
          }
          remoteAudiosRef.current.get(payload.userId)?.pause();
          remoteAudiosRef.current.delete(payload.userId);
          setConnectedUsers(prev => prev.filter(u => u.userId !== payload.userId));
        })
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            setIsConnected(true);
            setIsMicOn(true);
            // Announce presence
            channel.send({
              type: "broadcast",
              event: "user-joined",
              payload: { userId, username },
            });
          }
        });
    } catch (err) {
      console.error("Failed to join voice channel:", err);
      throw err;
    }
  }, [userId, username, createPeerConnection]);

  const leaveChannel = useCallback(() => {
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "user-left",
        payload: { userId },
      });
    }
    cleanup();
  }, [userId, cleanup]);

  const toggleMic = useCallback(() => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMicOn(audioTrack.enabled);
      }
    }
  }, []);

  const muteUser = useCallback((targetUserId: string) => {
    const audio = remoteAudiosRef.current.get(targetUserId);
    if (audio) {
      audio.muted = !audio.muted;
      setConnectedUsers(prev =>
        prev.map(u => u.userId === targetUserId ? { ...u, isMuted: audio.muted } : u)
      );
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  return {
    isConnected,
    isMicOn,
    currentChannel,
    connectedUsers,
    joinChannel,
    leaveChannel,
    toggleMic,
    muteUser,
    cleanup,
  };
};
