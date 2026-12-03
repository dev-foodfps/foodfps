import { useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getMatchTransport } from "@/lib/gameServers";

const SYNC_INTERVAL_MS = 50;

export interface RemotePartyPlayer {
  id: string;
  username: string;
  x: number;
  y: number;
  angle: number;
  hp: number;
  weapon: string;
  skin: string;
  score: number;
}

export interface RemotePartyBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  color: string;
  life: number;
  ownerId: string;
  timestamp: number;
}

/**
 * Syncs player state between party members using Supabase Realtime broadcasts.
 * Works exactly like Arena's match channel but uses the party code as the channel key.
 */
export const usePartySync = (
  partyCode: string | null,
  localPlayerId: string,
  username: string,
  gameMode: string
) => {
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const remotePlayersRef = useRef<Map<string, RemotePartyPlayer>>(new Map());
  const remoteBulletsRef = useRef<RemotePartyBullet[]>([]);
  const syncIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const localStateRef = useRef<{
    x: number; y: number; angle: number; hp: number;
    weapon: string; skin: string; score: number;
  } | null>(null);

  // Set up the broadcast channel when partyCode exists
  useEffect(() => {
    if (!partyCode || !localPlayerId) return;

    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let transportClient: Awaited<ReturnType<typeof getMatchTransport>>["client"] | null = null;
    let interval: ReturnType<typeof setInterval> | null = null;
    getMatchTransport(`party:${partyCode}`).then(({ client }) => {
    if (cancelled) return;
    transportClient = client;
    const channelName = `party-game-${partyCode}-${gameMode}`;
    channel = client.channel(channelName, {
      config: { broadcast: { self: false } },
    });

    channel
      .on("broadcast", { event: "party_player_state" }, ({ payload }) => {
        if (payload.id === localPlayerId) return;
        remotePlayersRef.current.set(payload.id, {
          id: payload.id,
          username: payload.username,
          x: payload.x,
          y: payload.y,
          angle: payload.angle,
          hp: payload.hp,
          weapon: payload.weapon,
          skin: payload.skin,
          score: payload.score || 0,
        });
      })
      .on("broadcast", { event: "party_bullets_fired" }, ({ payload }) => {
        if (payload.ownerId === localPlayerId) return;
        const now = Date.now();
        for (const b of payload.bullets) {
          remoteBulletsRef.current.push({
            x: b.x, y: b.y, vx: b.vx, vy: b.vy,
            r: b.r, dmg: b.dmg, color: b.color, life: b.life,
            ownerId: payload.ownerId,
            timestamp: now,
          });
        }
      })
      .on("broadcast", { event: "party_melee_attack" }, ({ payload }) => {
        if (payload.ownerId === localPlayerId) return;
        // Store for the game loop to process
        remoteBulletsRef.current.push({
          x: payload.x, y: payload.y,
          vx: 0, vy: 0, r: 0,
          dmg: payload.damage, color: "", life: 0.1,
          ownerId: payload.ownerId,
          timestamp: Date.now(),
        });
      })
      .on("broadcast", { event: "party_player_left" }, ({ payload }) => {
        remotePlayersRef.current.delete(payload.id);
      })
      .subscribe();

    channelRef.current = channel;

    // Send local state at fixed interval
    interval = setInterval(() => {
      if (localStateRef.current && channelRef.current) {
        channelRef.current.send({
          type: "broadcast",
          event: "party_player_state",
          payload: {
            id: localPlayerId,
            username,
            ...localStateRef.current,
          },
        });
      }
    }, SYNC_INTERVAL_MS);
    syncIntervalRef.current = interval;
    }).catch(error => { if (!cancelled) console.error("Match connection failed", error); });

    return () => {
      cancelled = true;
      if (channel) {
        const leavingChannel = channel;
        const leavingClient = transportClient;
        leavingChannel.send({
          type: "broadcast",
          event: "party_player_left",
          payload: { id: localPlayerId },
        });
        setTimeout(() => {
          leavingClient?.removeChannel(leavingChannel);
        }, 100);
        if (channelRef.current === leavingChannel) channelRef.current = null;
      }
      if (interval) {
        clearInterval(interval);
        syncIntervalRef.current = null;
      }
      remotePlayersRef.current.clear();
      remoteBulletsRef.current = [];
    };
  }, [partyCode, localPlayerId, username, gameMode]);

  /** Call this every frame to update local player state that will be broadcast */
  const updateLocalState = useCallback((state: {
    x: number; y: number; angle: number; hp: number;
    weapon: string; skin: string; score: number;
  }) => {
    localStateRef.current = state;
  }, []);

  /** Call when local player fires bullets */
  const broadcastBullets = useCallback((bullets: {
    x: number; y: number; vx: number; vy: number;
    r: number; dmg: number; color: string; life: number;
  }[]) => {
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "party_bullets_fired",
        payload: { ownerId: localPlayerId, bullets },
      });
    }
  }, [localPlayerId]);

  /** Call when local player does a melee attack */
  const broadcastMelee = useCallback((x: number, y: number, angle: number, damage: number) => {
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "party_melee_attack",
        payload: { ownerId: localPlayerId, x, y, angle, damage },
      });
    }
  }, [localPlayerId]);

  /**
   * Draw remote party players on a canvas context.
   * Call this from the game loop's render section.
   */
  const drawRemotePlayers = useCallback((
    ctx: CanvasRenderingContext2D,
    playerRadius: number,
    weaponsConfig: Record<string, { color: string; isMelee: boolean }>
  ) => {
    remotePlayersRef.current.forEach((rp) => {
      // Shadow
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y + playerRadius * 0.8, playerRadius * 1.1, playerRadius * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Body
      ctx.save();
      ctx.translate(rp.x, rp.y);
      ctx.rotate(rp.angle);

      ctx.fillStyle = rp.skin || "#A6FFB3";
      ctx.beginPath();
      ctx.arc(0, 0, playerRadius, 0, Math.PI * 2);
      ctx.fill();

      // Outline to distinguish party member
      ctx.strokeStyle = "#00FF88";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, playerRadius + 3, 0, Math.PI * 2);
      ctx.stroke();

      // Eye
      ctx.fillStyle = "#2b2b2b";
      ctx.beginPath();
      ctx.arc(playerRadius * 0.45, -4, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Weapon
      const wc = weaponsConfig[rp.weapon];
      if (wc) {
        ctx.fillStyle = wc.color;
        if (wc.isMelee) {
          ctx.fillRect(playerRadius - 2, -3, 25, 6);
        } else {
          ctx.fillRect(playerRadius - 2, -6, 18, 12);
        }
      }
      ctx.restore();

      // Username + health (unrotated)
      ctx.save();
      ctx.translate(rp.x, rp.y);
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      const nameWidth = ctx.measureText(rp.username).width + 10;
      ctx.fillStyle = "rgba(0,100,0,0.6)";
      if (typeof ctx.roundRect === "function") {
        ctx.beginPath();
        ctx.roundRect(-nameWidth / 2, -playerRadius - 26, nameWidth, 14, 3);
        ctx.fill();
      } else {
        ctx.fillRect(-nameWidth / 2, -playerRadius - 26, nameWidth, 14);
      }
      ctx.fillStyle = "#90EE90";
      ctx.fillText(rp.username, 0, -playerRadius - 16);

      // Health bar
      const hpW = 36;
      ctx.fillStyle = "#222";
      ctx.fillRect(-hpW / 2 - 1, -playerRadius - 9, hpW + 2, 6);
      ctx.fillStyle = "#333";
      ctx.fillRect(-hpW / 2, -playerRadius - 8, hpW, 4);
      const hpPct = Math.max(0, rp.hp / 100);
      const healthColor = rp.hp > 60 ? "#22c55e" : rp.hp > 30 ? "#eab308" : "#ef4444";
      ctx.fillStyle = healthColor;
      ctx.fillRect(-hpW / 2, -playerRadius - 8, hpW * hpPct, 4);
      ctx.restore();
    });

    // Draw remote bullets
    const now = Date.now();
    remoteBulletsRef.current = remoteBulletsRef.current.filter((b) => {
      const age = (now - b.timestamp) / 1000;
      if (age >= b.life || !b.color) return false;
      const bx = b.x + b.vx * age;
      const by = b.y + b.vy * age;
      ctx.save();
      ctx.fillStyle = b.color;
      ctx.globalAlpha = Math.max(0.3, 1 - age / b.life);
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(bx, by, b.r * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return true;
    });
  }, []);

  /**
   * Check remote bullets for collision with local player.
   * Returns total damage dealt this frame. Call from game loop.
   */
  const checkRemoteBulletCollisions = useCallback((
    playerX: number, playerY: number, playerRadius: number
  ): number => {
    let totalDamage = 0;
    const now = Date.now();
    remoteBulletsRef.current = remoteBulletsRef.current.filter((b) => {
      const age = (now - b.timestamp) / 1000;
      if (age >= b.life) return false;
      const bx = b.x + b.vx * age;
      const by = b.y + b.vy * age;
      const dist = Math.hypot(bx - playerX, by - playerY);
      if (dist < playerRadius + b.r) {
        totalDamage += b.dmg;
        return false; // consumed
      }
      return true;
    });
    return totalDamage;
  }, []);

  return {
    remotePlayersRef,
    remoteBulletsRef,
    updateLocalState,
    broadcastBullets,
    broadcastMelee,
    drawRemotePlayers,
    checkRemoteBulletCollisions,
    isActive: !!partyCode,
  };
};
