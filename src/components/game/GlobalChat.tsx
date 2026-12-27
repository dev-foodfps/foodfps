import { useState, useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, MessageCircle, AlertTriangle, Shield } from "lucide-react";
import { useDisplayRanks } from "@/hooks/useDisplayRanks";
import { RankBadge } from "@/components/RankBadge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { rateLimitedAction, RATE_LIMITS } from "@/utils/rateLimiter";

interface ChatMessage {
  id: string;
  user_id: string;
  username: string;
  message: string;
  created_at: string;
}

interface GlobalChatProps {
  userId: string;
  username: string;
}

import { containsProfanity } from "@/lib/chatProfanity";
export { containsProfanity } from "@/lib/chatProfanity";

// Censor the ENTIRE message if it contains any bad words
const censorEntireMessage = (): string => {
  return "[Message censored for inappropriate language]";
};

const sanitizeCommandInput = (input: string) =>
  input.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 100).trim();

const COMMAND_RATE_LIMITS: Record<string, { count: number; windowMs: number }> = {
  "/ban": { count: 1, windowMs: 60_000 },
  "/kick": { count: 1, windowMs: 60_000 },
  "/clear": { count: 3, windowMs: 60_000 },
  "/event": { count: 1, windowMs: 60_000 },
  "/godmode": { count: 1, windowMs: 60_000 },
  "/allweapons": { count: 1, windowMs: 60_000 },
  "/rainbow": { count: 1, windowMs: 60_000 },
  "/slowmo": { count: 1, windowMs: 60_000 },
  "/doublexp": { count: 1, windowMs: 60_000 },
  "/weather": { count: 1, windowMs: 60_000 },
  "/nuke": { count: 1, windowMs: 60_000 },
  "/speed": { count: 1, windowMs: 60_000 },
};
const commandTimestamps = new Map<string, number[]>();
const ALLOWED_ADMIN_EVENT_TYPES = new Set([
  "godmode", "all_weapons", "ultimate", "slow_motion", "double_xp", "double_coins",
  "score_100x", "birthday", "godmode_all", "speed_boost",
  "weather_rain", "weather_snow", "weather_storm", "weather_clear", "weather_fog", "weather_fire",
]);
const ALLOWED_WEATHER_TYPES = new Set(["rain", "snow", "storm", "clear", "fog", "fire"]);

// Admin/Owner commands
const ADMIN_COMMANDS = [
  { cmd: "/clear", desc: "Clear chat history" },
  { cmd: "/announce <msg>", desc: "Send announcement" },
  { cmd: "/mute <username>", desc: "Mute a user" },
  { cmd: "/unmute <username>", desc: "Unmute a user" },
  { cmd: "/broadcast <msg>", desc: "Create a broadcast for all players" },
  { cmd: "/kick <username>", desc: "Kick player from chat" },
  { cmd: "/warn <username>", desc: "Add a warning to user" },
  { cmd: "/stats", desc: "Show chat statistics" },
  { cmd: "/gift <user> <coins> <gems> <gold>", desc: "Gift currency to user" },
  { cmd: "/ban <username> <hours>", desc: "Ban a user" },
  { cmd: "/unban <username>", desc: "Unban a user" },
  { cmd: "/godmode <mins>", desc: "Enable godmode for all players" },
  { cmd: "/allweapons <mins>", desc: "Give all weapons to all players" },
  { cmd: "/rainbow <mins>", desc: "Enable rainbow mode for everyone" },
  { cmd: "/online", desc: "Show online players count" },
  { cmd: "/dm <username> <msg>", desc: "Direct message a user" },
  { cmd: "/serverinfo", desc: "Show server information" },
  { cmd: "/reset <username>", desc: "Reset user's warnings" },
  { cmd: "/promote <username>", desc: "Give user command permissions" },
  { cmd: "/demote <username>", desc: "Remove user command permissions" },
  { cmd: "/leaderboard", desc: "Show top 10 players by score" },
  { cmd: "/event <type> <mins>", desc: "Start a global event" },
  { cmd: "/maintenance <on/off>", desc: "Toggle maintenance mode" },
  { cmd: "/ping", desc: "Check server responsiveness" },
  { cmd: "/whois <username>", desc: "Look up player info" },
  { cmd: "/coinflip", desc: "Flip a coin" },
  { cmd: "/roll [sides]", desc: "Roll a dice (default d6)" },
  { cmd: "/slowmo <mins>", desc: "Slow motion mode for all" },
  { cmd: "/doublexp <mins>", desc: "Double XP for all players" },
  { cmd: "/countdown <secs> <msg>", desc: "Start a countdown timer" },
  { cmd: "/roulette", desc: "Random reward or punishment" },
  { cmd: "/weather <type>", desc: "Set visual weather effect" },
  { cmd: "/tp <username>", desc: "Teleport to a player" },
  { cmd: "/heal <username>", desc: "Restore a player's health" },
  { cmd: "/nuke", desc: "Kill all enemies (abuse event)" },
  { cmd: "/speed <multiplier> <mins>", desc: "Speed boost for all" },
  { cmd: "/freeze <username>", desc: "Freeze a player temporarily" },
];


export const GlobalChat = ({ userId, username }: GlobalChatProps) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const rankOf = useDisplayRanks(messages.map(m => m.user_id));
  const [input, setInput] = useState("");
  const [isChatBanned, setIsChatBanned] = useState(false);
  const [warningCount, setWarningCount] = useState(0);
  const [isAdminOrOwner, setIsAdminOrOwner] = useState(false);
  const [showCommands, setShowCommands] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadMessages();
    checkChatBan();
    checkAdminStatus();
    
    // Subscribe to new messages
    const channel = supabase
      .channel("global-chat")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "global_chat" },
        (payload) => {
          const newMessage = payload.new as ChatMessage;
          setMessages(prev => [...prev.slice(-99), newMessage]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const checkAdminStatus = async () => {
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .in("role", ["admin", "owner"]);
    
    setIsAdminOrOwner(!!(data && data.length > 0));
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const loadMessages = async () => {
    const { data } = await supabase
      .from("global_chat")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(100);

    if (data) setMessages(data);
  };

  const checkChatBan = async () => {
    const { data } = await supabase
      .from("chat_warnings")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (data) {
      setIsChatBanned(data.is_chat_banned);
      setWarningCount(data.warning_count);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isChatBanned) return;

    // Rate limit check
    const allowed = await rateLimitedAction(userId, "chat_message", RATE_LIMITS.CHAT_MESSAGE);
    if (!allowed) return;

    const messageText = input.trim();
    setInput("");

    // Check for admin commands
    if (messageText.startsWith("/") && isAdminOrOwner) {
      await handleCommand(messageText);
      return;
    }

    // Check for profanity - censor ENTIRE message
    if (containsProfanity(messageText)) {
      // Use local state as the source of truth for the increment so the
      // counter advances even if the SELECT below races with a previous write.
      const newWarningCount = warningCount + 1;
      const shouldBan = newWarningCount >= 2;

      const { data: existingWarning } = await supabase
        .from("chat_warnings")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();

      if (existingWarning) {
        await supabase
          .from("chat_warnings")
          .update({
            warning_count: newWarningCount,
            is_chat_banned: shouldBan,
            last_warning_at: new Date().toISOString(),
          })
          .eq("user_id", userId);
      } else {
        await supabase
          .from("chat_warnings")
          .insert({
            user_id: userId,
            warning_count: newWarningCount,
            is_chat_banned: shouldBan,
            last_warning_at: new Date().toISOString(),
          });
      }

      setWarningCount(newWarningCount);

      if (shouldBan) {
        setIsChatBanned(true);
        toast.error("You have been banned from chat for using inappropriate language!");
        return;
      } else {
        toast.warning(`Warning ${newWarningCount}/2: Inappropriate language detected. One more warning and you'll be banned from chat.`);
      }

      // Send ENTIRELY censored message
      const censoredMessage = censorEntireMessage();
      await supabase.from("global_chat").insert({
        user_id: userId,
        username,
        message: censoredMessage,
      });
    } else {
      // Send normal message
      const { error } = await supabase.from("global_chat").insert({
        user_id: userId,
        username,
        message: messageText,
      });

      if (error) {
        toast.error("Failed to send message");
      }
    }
  };

  const handleCommand = async (cmd: string) => {
    const [rawCommand, ...rawArgs] = cmd.trim().split(/\s+/);
    const command = rawCommand!.toLowerCase();
    const args = sanitizeCommandInput(rawArgs.join(" "));
    const now = Date.now();
    const limit = COMMAND_RATE_LIMITS[command];
    if (limit) {
      const key = `${userId}:${command}`;
      const recent = (commandTimestamps.get(key) ?? []).filter(time => now - time < limit.windowMs);
      if (recent.length >= limit.count) {
        toast.error(`/${command.slice(1)} is rate limited. Try again later.`);
        return;
      }
      const { data: loggedCommands, error: rateLimitError } = await supabase
        .from("admin_abuse_events")
        .select("id")
        .eq("created_by", userId)
        .like("event_type", `command_audit:${command}%`)
        .gte("created_at", new Date(now - limit.windowMs).toISOString());
      if (rateLimitError) {
        toast.error("Command rate limit could not be verified");
        return;
      }
      if ((loggedCommands?.length ?? 0) >= limit.count) {
        toast.error(`/${command.slice(1)} is rate limited. Try again later.`);
        return;
      }
      recent.push(now);
      commandTimestamps.set(key, recent);
    }

    const auditCommand = async (target: string) => {
      const { error } = await supabase.from("admin_abuse_events").insert({
        event_type: `command_audit:${command}:${target.slice(0, 100)}`,
        created_by: userId,
        expires_at: new Date().toISOString(),
        is_active: false,
      });
      if (error) {
        toast.error("Command was not run because its audit entry could not be saved");
        return false;
      }
      return true;
    };
    const activateAdminEvent = async (eventType: string, durationMinutes: number, metadata?: { multiplier: number }) => {
      if (!ALLOWED_ADMIN_EVENT_TYPES.has(eventType)) {
        toast.error("Unsupported event type");
        return false;
      }
      if (!Number.isSafeInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 24 * 60) {
        toast.error("Event duration must be between 5 minutes and 24 hours");
        return false;
      }
      if (durationMinutes > 30 && !window.confirm(`Activate ${eventType} for ${durationMinutes} minutes?`)) return false;

      const nowIso = new Date().toISOString();
      const { data: activeEvents, error: activeError } = await supabase.from("admin_abuse_events")
        .select("id").eq("event_type", eventType).eq("is_active", true).gt("expires_at", nowIso).limit(1);
      if (activeError) {
        toast.error("Could not verify active events");
        return false;
      }
      if (activeEvents?.length) {
        toast.error("This event is already active");
        return false;
      }
      const { data: recentEvents, error: cooldownError } = await supabase.from("admin_abuse_events")
        .select("id").eq("event_type", eventType)
        .gt("created_at", new Date(Date.now() - 5 * 60_000).toISOString()).limit(1);
      if (cooldownError) {
        toast.error("Could not verify event cooldown");
        return false;
      }
      if (recentEvents?.length) {
        toast.error("Wait five minutes before activating this event again");
        return false;
      }
      if (!userId || !(await auditCommand(`event:${eventType}:${durationMinutes}`))) return false;

      const { error } = await supabase.from("admin_abuse_events").insert({
        event_type: eventType,
        created_by: userId,
        expires_at: new Date(Date.now() + durationMinutes * 60_000).toISOString(),
        is_active: true,
        ...(metadata ? { metadata } : {}),
      });
      if (error) {
        toast.error("Failed to activate event");
        return false;
      }
      return true;
    };

    switch (command) {
      case "/clear": {
        const { data: recentMessages, error: fetchError } = await supabase
          .from("global_chat")
          .select("id")
          .order("created_at", { ascending: false })
          .limit(100);
        if (fetchError) {
          toast.error("Failed to load recent chat messages");
          break;
        }
        if (!recentMessages?.length) {
          toast.info("There are no recent messages to clear");
          break;
        }
        if (!window.confirm(`Delete the ${recentMessages.length} most recent chat messages? This cannot be undone.`)) break;
        if (!(await auditCommand("last-100"))) break;
        const { error: clearError } = await supabase
          .from("global_chat")
          .delete()
          .in("id", recentMessages.map(message => message.id));
        if (clearError) {
          toast.error("Failed to clear chat");
          break;
        }

        await loadMessages();
        toast.success(`Cleared ${recentMessages.length} recent chat messages`);
        // Send system message
        await supabase.from("global_chat").insert({
          user_id: userId,
          username: "SYSTEM",
          message: `🛡️ Chat was cleared by ${username}`,
        });
        break;
      }

      case "/announce":
        if (args) {
          await supabase.from("global_chat").insert({
            user_id: userId,
            username: "📢 ANNOUNCEMENT",
            message: args,
          });
          toast.success("Announcement sent");
        } else {
          toast.error("Usage: /announce <message>");
        }
        break;

      case "/broadcast":
        if (args) {
          if (!(await auditCommand("broadcast"))) break;
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const expiresAt = new Date();
            expiresAt.setMinutes(expiresAt.getMinutes() + 30);
            
            await supabase.from("broadcasts").insert({
              message: args,
              created_by: user.id,
              expires_at: expiresAt.toISOString(),
            });
            toast.success("Broadcast created for 30 minutes");
          }
        } else {
          toast.error("Usage: /broadcast <message>");
        }
        break;

      case "/mute":
        if (args) {
          // Find user and mute them
          const { data: targetProfile } = await supabase
            .from("profiles")
            .select("user_id")
            .eq("username", args)
            .maybeSingle();

          if (targetProfile) {
            if (!(await auditCommand(`mute:${args}`))) break;
            await supabase.from("chat_warnings").upsert({
              user_id: targetProfile.user_id,
              is_chat_banned: true,
              warning_count: 2,
            });
            toast.success(`${args} has been muted`);
          } else {
            toast.error("User not found");
          }
        } else {
          toast.error("Usage: /mute <username>");
        }
        break;

      case "/unmute":
        if (args) {
          const { data: targetProfile } = await supabase
            .from("profiles")
            .select("user_id")
            .eq("username", args)
            .maybeSingle();

          if (targetProfile) {
            if (!(await auditCommand(`unmute:${args}`))) break;
            await supabase
              .from("chat_warnings")
              .update({ is_chat_banned: false, warning_count: 0 })
              .eq("user_id", targetProfile.user_id);
            toast.success(`${args} has been unmuted`);
          } else {
            toast.error("User not found");
          }
        } else {
          toast.error("Usage: /unmute <username>");
        }
        break;

      case "/kick":
        if (args) {
          const { data: kickProfile } = await supabase
            .from("profiles")
            .select("username")
            .eq("username", args)
            .maybeSingle();
          if (!kickProfile) {
            toast.error("User not found");
            break;
          }
          if (!(await auditCommand(kickProfile.username))) break;
          await supabase.from("global_chat").insert({
            user_id: userId,
            username: "SYSTEM",
            message: `⚠️ ${kickProfile.username} was kicked from chat by ${username}`,
          });
          toast.success(`${kickProfile.username} kicked from chat`);
        } else {
          toast.error("Usage: /kick <username>");
        }
        break;

      case "/warn":
        if (args) {
          const { data: targetProfile } = await supabase
            .from("profiles")
            .select("user_id")
            .eq("username", args)
            .maybeSingle();

          if (targetProfile) {
            if (!(await auditCommand(`warn:${args}`))) break;
            const { data: existing } = await supabase
              .from("chat_warnings")
              .select("*")
              .eq("user_id", targetProfile.user_id)
              .maybeSingle();

            const newCount = (existing?.warning_count || 0) + 1;
            await supabase.from("chat_warnings").upsert({
              user_id: targetProfile.user_id,
              warning_count: newCount,
              is_chat_banned: newCount >= 2,
              last_warning_at: new Date().toISOString(),
            });
            toast.success(`Warning added to ${args} (${newCount}/2)`);
          } else {
            toast.error("User not found");
          }
        } else {
          toast.error("Usage: /warn <username>");
        }
        break;

      case "/stats":
        const { count: msgCount } = await supabase
          .from("global_chat")
          .select("*", { count: "exact", head: true });
        
        const { count: warnCount } = await supabase
          .from("chat_warnings")
          .select("*", { count: "exact", head: true });
        
        toast.info(`📊 Chat Stats: ${msgCount || 0} messages, ${warnCount || 0} warnings issued`);
        break;

      case "/gift":
        const giftParts = args.split(" ");
        if (giftParts.length >= 2) {
          const targetUsername = giftParts[0]!;
          const amounts = giftParts.slice(1);
          if (amounts.length > 3 || amounts.some(amount => !/^\d+$/.test(amount))) {
            toast.error("Currency amounts must be positive whole numbers");
            break;
          }
          const [coins = "0", gems = "0", gold = "0"] = amounts;
          const giftAmounts = [coins, gems, gold].map(Number);
          if (giftAmounts.some(amount => !Number.isSafeInteger(amount) || amount < 0) || giftAmounts.every(amount => amount === 0)) {
            toast.error("Enter at least one positive whole-number currency amount");
            break;
          }
          if (!(await auditCommand(`gift:${targetUsername}:${giftAmounts.join(",")}`))) break;
          
          const { data: success } = await supabase.rpc("gift_currency", {
            _target_username: targetUsername,
            _coins: giftAmounts[0],
            _gems: giftAmounts[1],
            _gold: giftAmounts[2]
          });
          
          if (success) {
            toast.success(`Gifted ${giftAmounts[0]} coins, ${giftAmounts[1]} gems, ${giftAmounts[2]} gold to ${targetUsername}`);
            await supabase.from("global_chat").insert({
              user_id: userId,
              username: "SYSTEM",
              message: `🎁 ${username} gifted currency to ${targetUsername}!`,
            });
          } else {
            toast.error("Failed to gift currency. User not found or insufficient permissions.");
          }
        } else {
          toast.error("Usage: /gift <username> <coins> [gems] [gold]");
        }
        break;

      case "/ban":
        const banParts = args.split(" ");
        if (banParts.length >= 2) {
          const banUsername = banParts[0]!;
          const banHours = Number(banParts[1]);
          if (!Number.isSafeInteger(banHours) || banHours <= 0 || banParts.length !== 2) {
            toast.error("Ban duration must be a positive whole number of hours");
            break;
          }
          
          const { data: banProfile } = await supabase
            .from("profiles")
            .select("user_id")
            .eq("username", banUsername)
            .maybeSingle();

          if (banProfile) {
            if (!(await auditCommand(`ban:${banUsername}:${banHours}`))) break;
            const { data: { user } } = await supabase.auth.getUser();
            const expiresAt = new Date();
            expiresAt.setHours(expiresAt.getHours() + banHours);
            
            await supabase.from("bans").insert({
              user_id: banProfile.user_id,
              banned_by: user?.id || userId,
              hours: banHours,
              reason: `Banned via chat by ${username}`,
              expires_at: expiresAt.toISOString(),
            });
            toast.success(`${banUsername} banned for ${banHours} hours`);
          } else {
            toast.error("User not found");
          }
        } else {
          toast.error("Usage: /ban <username> <hours>");
        }
        break;

      case "/unban":
        if (args) {
          const { data: unbanProfile } = await supabase
            .from("profiles")
            .select("user_id")
            .eq("username", args)
            .maybeSingle();

          if (unbanProfile) {
            if (!(await auditCommand(`unban:${args}`))) break;
            await supabase.from("bans").delete().eq("user_id", unbanProfile.user_id);
            toast.success(`${args} has been unbanned`);
          } else {
            toast.error("User not found");
          }
        } else {
          toast.error("Usage: /unban <username>");
        }
        break;

      case "/godmode":
        const godMins = Number(args);
        if (await activateAdminEvent("godmode", godMins)) toast.success(`🛡️ Godmode activated for all players for ${godMins} minutes!`);
        break;

      case "/allweapons":
        const weaponMins = Number(args);
        if (await activateAdminEvent("all_weapons", weaponMins)) toast.success(`🔫 All weapons activated for all players for ${weaponMins} minutes!`);
        break;

      case "/rainbow":
        const rainbowMins = Number(args);
        if (await activateAdminEvent("ultimate", rainbowMins)) toast.success(`🌈 Rainbow mode activated for ${rainbowMins} minutes!`);
        break;

      case "/online":
        const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
        const { count: onlineCount } = await supabase
          .from("active_players")
          .select("id", { count: "exact", head: true })
          .gt("last_seen", fiveMinAgo);
        
        toast.info(`🟢 ${onlineCount || 0} players online right now`);
        break;

      case "/dm":
        const dmParts = args.split(" ");
        if (dmParts.length >= 2) {
          const dmTarget = dmParts[0]!;
          const dmMessage = dmParts.slice(1).join(" ");
          
          const { data: dmProfile } = await supabase
            .from("profiles")
            .select("user_id, username")
            .ilike("username", dmTarget)
            .maybeSingle();

          if (dmProfile) {
            await supabase.from("messages").insert({
              from_user_id: userId,
              from_username: username,
              to_user_id: dmProfile.user_id,
              to_username: dmProfile.username,
              subject: "Direct Message",
              content: dmMessage,
            });
            toast.success(`DM sent to ${dmProfile.username}`);
          } else {
            toast.error("User not found");
          }
        } else {
          toast.error("Usage: /dm <username> <message>");
        }
        break;

      case "/serverinfo":
        const { count: totalUsers } = await supabase
          .from("profiles")
          .select("*", { count: "exact", head: true });
        
        const { data: serverSettings } = await supabase
          .from("game_settings")
          .select("website_enabled")
          .eq("id", "00000000-0000-0000-0000-000000000001")
          .single();
        
        const now = new Date();
        toast.info(`🖥️ Server Info:\n• ${totalUsers} total users\n• Website: ${serverSettings?.website_enabled ? 'Enabled' : 'Disabled'}\n• Time: ${now.toLocaleTimeString()}`);
        break;

      case "/reset":
        if (args) {
          const { data: resetProfile } = await supabase
            .from("profiles")
            .select("user_id")
            .eq("username", args)
            .maybeSingle();

          if (resetProfile) {
            if (!(await auditCommand(`reset:${args}`))) break;
            await supabase
              .from("chat_warnings")
              .update({ warning_count: 0, is_chat_banned: false })
              .eq("user_id", resetProfile.user_id);
            toast.success(`Reset warnings for ${args}`);
          } else {
            toast.error("User not found");
          }
        } else {
          toast.error("Usage: /reset <username>");
        }
        break;

      case "/promote":
        if (args) {
          const { data: promoteProfile } = await supabase
            .from("profiles")
            .select("user_id")
            .eq("username", args)
            .maybeSingle();

          if (promoteProfile) {
            if (!(await auditCommand(`promote:${args}`))) break;
            await supabase.from("chat_permissions").upsert({
              user_id: promoteProfile.user_id,
              can_use_commands: true,
              granted_by: userId,
            });
            toast.success(`${args} can now use commands!`);
          } else {
            toast.error("User not found");
          }
        } else {
          toast.error("Usage: /promote <username>");
        }
        break;

      case "/demote":
        if (args) {
          const { data: demoteProfile } = await supabase
            .from("profiles")
            .select("user_id")
            .eq("username", args)
            .maybeSingle();

          if (demoteProfile) {
            if (!(await auditCommand(`demote:${args}`))) break;
            await supabase.from("chat_permissions")
              .delete()
              .eq("user_id", demoteProfile.user_id);
            toast.success(`${args} command access removed`);
          } else {
            toast.error("User not found");
          }
        } else {
          toast.error("Usage: /demote <username>");
        }
        break;

      case "/leaderboard":
        const { data: topPlayers } = await supabase
          .from("profiles")
          .select("username, total_score")
          .order("total_score", { ascending: false })
          .limit(10);

        if (topPlayers && topPlayers.length > 0) {
          const leaderboard = topPlayers.map((p, i) => `${i + 1}. ${p.username}: ${p.total_score}`).join("\n");
          await supabase.from("global_chat").insert({
            user_id: userId,
            username: "🏆 LEADERBOARD",
            message: leaderboard,
          });
        }
        break;

      case "/ping":
        toast.success("🏓 Pong! Server is responsive.");
        break;

      case "/event": {
        const eventParts = args.split(" ");
        if (eventParts.length === 2 && eventParts[0] && eventParts[1]) {
          const eventType = eventParts[0]!.toLowerCase();
          const eventMins = Number(eventParts[1]);
          if (await activateAdminEvent(eventType, eventMins)) {
            await supabase.from("global_chat").insert({
              user_id: userId,
              username: "🎉 EVENT",
              message: `${eventType.replace(/_/g, " ").toUpperCase()} event started for ${eventMins} minutes!`,
            });
            toast.success(`Event ${eventType} started for ${eventMins} minutes!`);
          }
        } else {
          toast.error("Usage: /event <allowed-type> <minutes>");
        }
        break;
      }

      case "/maintenance": {
        const maintenanceState = args.toLowerCase();
        if (maintenanceState === "on" || maintenanceState === "off") {
          if (!(await auditCommand(`maintenance:${maintenanceState}`))) break;
          const enabled = maintenanceState === "off"; // website_enabled = OFF means maintenance ON
          await supabase
            .from("game_settings")
            .update({ website_enabled: enabled })
            .eq("id", (await supabase.from("game_settings").select("id").limit(1).single()).data?.id || "");
          
          toast.success(`Maintenance mode ${maintenanceState === "on" ? "ENABLED" : "DISABLED"}`);
          await supabase.from("global_chat").insert({
            user_id: userId,
            username: "⚠️ SYSTEM",
            message: `Maintenance mode ${maintenanceState.toUpperCase()} by ${username}`,
          });
        } else {
          toast.error("Usage: /maintenance <on/off>");
        }
        break;
      }

      case "/whois": {
        if (args) {
          const { data: whoisProfile } = await supabase
            .from("profiles")
            .select("username, total_score, created_at, boss_level, ranked_rank")
            .ilike("username", args)
            .maybeSingle();

          if (whoisProfile) {
            const joined = new Date(whoisProfile.created_at).toLocaleDateString();
            toast.info(`👤 ${whoisProfile.username}\n• Score: ${whoisProfile.total_score}\n• Boss Level: ${whoisProfile.boss_level}\n• Rank: ${whoisProfile.ranked_rank || "Unranked"}\n• Joined: ${joined}`);
          } else {
            toast.error("User not found");
          }
        } else {
          toast.error("Usage: /whois <username>");
        }
        break;
      }

      case "/coinflip":
        const result = Math.random() < 0.5 ? "Heads" : "Tails";
        await supabase.from("global_chat").insert({
          user_id: userId,
          username: "🎲 COINFLIP",
          message: `${username} flipped a coin: ${result}!`,
        });
        break;

      case "/roll": {
        const sides = parseInt(args) || 6;
        const rollResult = Math.floor(Math.random() * sides) + 1;
        await supabase.from("global_chat").insert({
          user_id: userId,
          username: "🎲 DICE",
          message: `${username} rolled a d${sides}: ${rollResult}!`,
        });
        break;
      }

      case "/slowmo": {
        const slowMins = Number(args);
        if (await activateAdminEvent("slow_motion", slowMins)) {
          await supabase.from("global_chat").insert({
            user_id: userId, username: "🐌 EVENT",
            message: `Slow motion activated for ${slowMins} minutes!`,
          });
          toast.success(`🐌 Slow motion for ${slowMins} minutes!`);
        }
        break;
      }

      case "/doublexp": {
        const dxpMins = Number(args);
        if (await activateAdminEvent("double_xp", dxpMins)) {
          await supabase.from("global_chat").insert({
            user_id: userId, username: "⭐ EVENT",
            message: `Double XP activated for ${dxpMins} minutes!`,
          });
          toast.success(`⭐ Double XP for ${dxpMins} minutes!`);
        }
        break;
      }

      case "/countdown": {
        const countdownParts = args.split(" ");
        const countSecs = parseInt(countdownParts[0]!) || 10;
        const countMsg = countdownParts.slice(1).join(" ") || "Something is happening!";
        await supabase.from("global_chat").insert({
          user_id: userId, username: "⏱️ COUNTDOWN",
          message: `${countSecs} seconds until: ${countMsg}`,
        });
        toast.success(`Countdown started: ${countSecs}s`);
        break;
      }

      case "/roulette": {
        const outcomes = [
          { msg: "🎉 WON 50 coins!", coins: 50, gems: 0, gold: 0 },
          { msg: "💎 WON 10 gems!", coins: 0, gems: 10, gold: 0 },
          { msg: "🥇 WON 5 gold!", coins: 0, gems: 0, gold: 5 },
          { msg: "💀 Lost 20 coins!", coins: -20, gems: 0, gold: 0 },
          { msg: "🎰 WON 100 coins!", coins: 100, gems: 0, gold: 0 },
          { msg: "😱 Lost 5 gems!", coins: 0, gems: -5, gold: 0 },
        ];
        const outcome = outcomes[Math.floor(Math.random() * outcomes.length)]!;
        const { data: { user: rouletteUser } } = await supabase.auth.getUser();
        if (rouletteUser) {
          await supabase.rpc("add_player_currency", {
            _user_id: rouletteUser.id,
            _coins: outcome.coins,
            _gems: outcome.gems,
            _gold: outcome.gold,
          });
        }
        await supabase.from("global_chat").insert({
          user_id: userId, username: "🎰 ROULETTE",
          message: `${username} spun the wheel: ${outcome.msg}`,
        });
        break;
      }

      case "/weather": {
        const weatherType = args.toLowerCase();
        if (!ALLOWED_WEATHER_TYPES.has(weatherType)) {
          toast.error(`Invalid weather. Options: ${[...ALLOWED_WEATHER_TYPES].join(", ")}`);
          break;
        }
        if (await activateAdminEvent(`weather_${weatherType}`, 10)) {
          await supabase.from("global_chat").insert({
            user_id: userId, username: "🌦️ WEATHER",
            message: `Weather changed to ${weatherType}!`,
          });
          toast.success(`Weather set to ${weatherType} for 10 minutes`);
        }
        break;
      }

      case "/nuke": {
        if (args) {
          toast.error("Usage: /nuke");
          break;
        }
        if (!window.confirm("Launch the global nuke event?")) break;
        const { data: activeNukes, error: activeNukeError } = await supabase.from("admin_abuse_events")
          .select("id").eq("event_type", "nuke").eq("is_active", true).gt("expires_at", new Date().toISOString()).limit(1);
        const { data: recentNukes, error: recentNukeError } = await supabase.from("admin_abuse_events")
          .select("id").eq("event_type", "nuke").gt("created_at", new Date(Date.now() - 60_000).toISOString()).limit(1);
        if (activeNukeError || recentNukeError) {
          toast.error("Could not verify nuke event cooldown");
          break;
        }
        if (activeNukes?.length || recentNukes?.length) {
          toast.error("Nuke event is active or cooling down");
          break;
        }
        if (!userId || !(await auditCommand("event:nuke:5-seconds"))) break;
        const { error: nukeInsertError } = await supabase.from("admin_abuse_events").insert({
          event_type: "nuke",
          created_by: userId,
          expires_at: new Date(Date.now() + 5_000).toISOString(),
          is_active: true,
        });
        if (nukeInsertError) {
          toast.error("Failed to activate nuke event");
          break;
        }
          await supabase.from("global_chat").insert({
            user_id: userId, username: "☢️ NUKE",
            message: `${username} NUKED all enemies!`,
          });
          toast.success("☢️ NUKE launched!");
        break;
      }

      case "/speed": {
        const speedParts = args.split(" ");
        const speedMult = Number(speedParts[0]);
        const speedMins = Number(speedParts[1]);
        if (speedParts.length !== 2 || !Number.isFinite(speedMult) || speedMult < 0.5 || speedMult > 5 ||
          !Number.isSafeInteger(speedMins) || speedMins < 5 || speedMins > 24 * 60) {
          toast.error("Usage: /speed <0.5-5 multiplier> <5-1440 minutes>");
          break;
        }
        if (await activateAdminEvent("speed_boost", speedMins, { multiplier: speedMult })) {
          await supabase.from("global_chat").insert({
            user_id: userId, username: "💨 EVENT",
            message: `${speedMult}x speed boost for ${speedMins} minutes!`,
          });
          toast.success(`💨 ${speedMult}x speed for ${speedMins} min!`);
        }
        break;
      }

      case "/heal": {
        if (args) {
          await supabase.from("global_chat").insert({
            user_id: userId, username: "💚 HEAL",
            message: `${username} healed ${args} to full health!`,
          });
          toast.success(`Healed ${args}`);
        } else {
          toast.error("Usage: /heal <username>");
        }
        break;
      }

      case "/freeze": {
        if (args) {
          await supabase.from("global_chat").insert({
            user_id: userId, username: "🧊 FREEZE",
            message: `${args} has been frozen for 30 seconds!`,
          });
          toast.success(`Froze ${args}`);
        } else {
          toast.error("Usage: /freeze <username>");
        }
        break;
      }

      case "/tp": {
        if (args) {
          toast.info(`Teleporting to ${args}... (works in multiplayer only)`);
        } else {
          toast.error("Usage: /tp <username>");
        }
        break;
      }

      default:
        toast.error("Unknown command. Click 'Commands' to see available commands.");
    }
  };

  if (isChatBanned) {
    return (
      <Card className="p-4 bg-destructive/10 border-destructive/30">
        <div className="flex items-center gap-2 text-destructive">
          <AlertTriangle className="w-5 h-5" />
          <span className="font-medium">You are banned from chat</span>
        </div>
        <p className="text-sm text-muted-foreground mt-2">
          Contact an owner to appeal your chat ban.
        </p>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col h-80">
      <div className="p-3 border-b flex items-center gap-2">
        <MessageCircle className="w-4 h-4 text-primary" />
        <span className="font-medium text-sm">Global Chat</span>
        {isAdminOrOwner && (
          <button 
            onClick={() => setShowCommands(!showCommands)}
            className="ml-auto text-xs text-primary hover:underline flex items-center gap-1"
          >
            <Shield className="w-3 h-3" />
            {showCommands ? "Hide" : "Show"} Commands
          </button>
        )}
        {warningCount > 0 && !isAdminOrOwner && (
          <span className="text-xs text-amber-500 ml-auto">
            Warnings: {warningCount}/2
          </span>
        )}
      </div>
      
      {/* Admin Commands - Always visible when toggled */}
      {showCommands && isAdminOrOwner && (
        <div className="p-2 bg-primary/10 border-b text-xs space-y-1 max-h-40 overflow-auto">
          <p className="font-medium text-primary">📌 Admin Commands (visible to you):</p>
          <div className="grid grid-cols-2 gap-1">
            {ADMIN_COMMANDS.map((c, i) => (
              <p key={i} className="text-muted-foreground">
                <code className="bg-secondary px-1 rounded text-xs">{c.cmd}</code>
              </p>
            ))}
          </div>
          <p className="text-muted-foreground mt-1 text-[10px]">Type any command in chat to use it!</p>
        </div>
      )}
      
      <ScrollArea className="flex-1 p-3" ref={scrollRef}>
        <div className="space-y-2">
          {messages.map((msg) => (
            <div key={msg.id} className="text-sm">
              <span className="font-medium text-primary">{msg.username}<RankBadge rank={rankOf(msg.user_id)} />: </span>
              <span className="text-foreground">{msg.message}</span>
            </div>
          ))}
          {messages.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">
              No messages yet. Be the first to chat!
            </p>
          )}
        </div>
      </ScrollArea>

      <div className="p-3 border-t flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder="Type a message..."
          className="flex-1"
        />
        <Button size="icon" onClick={handleSend} disabled={!input.trim()}>
          <Send className="w-4 h-4" />
        </Button>
      </div>
    </Card>
  );
};
