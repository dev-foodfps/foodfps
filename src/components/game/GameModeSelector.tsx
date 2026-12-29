import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useFeatureLocks } from "@/hooks/useFeatureLocks";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  Biohazard, Bot, Circle, Crown, Crosshair, Dumbbell, Flag, FlipHorizontal, Gauge,
  Ghost, GraduationCap, Heart, Lock, Mountain, Orbit, Shield, Skull, Snowflake,
  Sparkles, Swords, Target, User, UserCheck, Users, Zap,
  Droplets, Shuffle, Star, Box, HeartPulse, Bomb, Coins, UserMinus
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { GameMode } from "@/pages/Index";
import { toast } from "sonner";

interface GameModeSelectorProps {
  username: string;
  onModeSelect: (mode: GameMode, roomCode?: string, timedMinutes?: number) => void;
  soloDisabled?: boolean;
  bossDisabled?: boolean;
  isClassMode?: boolean;
}

interface ModeCard {
  mode: Exclude<GameMode, null | "host" | "join" | "offline" | "timed-host" | "timed-join">;
  title: string;
  description: string;
  difficulty: "Easy" | "Medium" | "Hard";
  estMinutes: string;
  colorClass: string;
  icon: LucideIcon;
  disabledBy?: "solo" | "boss";
  ownerOnly?: boolean;
}

const ALL_MODES: ModeCard[] = [
  { mode: "shooter1", title: "Shooter1", description: "Solo 3D, Hazard, Spectator", difficulty: "Medium", estMinutes: "5-20m", colorClass: "group-hover:bg-primary", icon: Crosshair },
  { mode: "solo", title: "Solo", description: "Endless waves", difficulty: "Easy", estMinutes: "8-20m", colorClass: "group-hover:bg-primary", icon: User, disabledBy: "solo" },
  { mode: "boss", title: "Boss", description: "Fight bosses", difficulty: "Hard", estMinutes: "10-15m", colorClass: "group-hover:bg-destructive", icon: Skull, disabledBy: "boss" },
  { mode: "ranked", title: "Ranked", description: "7 waves, ranks", difficulty: "Hard", estMinutes: "6-10m", colorClass: "group-hover:bg-primary", icon: Swords },
  { mode: "payload", title: "Payload", description: "Escort cargo", difficulty: "Medium", estMinutes: "5-8m", colorClass: "group-hover:bg-purple-500", icon: Box },
  { mode: "sniper", title: "Sniper Elite", description: "Sniper only", difficulty: "Hard", estMinutes: "4-7m", colorClass: "group-hover:bg-teal-500", icon: Crosshair },
  { mode: "tag", title: "Tag", description: "Don't be IT", difficulty: "Easy", estMinutes: "3-5m", colorClass: "group-hover:bg-yellow-500", icon: UserMinus },
  { mode: "bounty", title: "Bounty", description: "Hunt targets", difficulty: "Medium", estMinutes: "6-10m", colorClass: "group-hover:bg-amber-500", icon: Coins },
  { mode: "demolition", title: "Demolition", description: "Plant bombs", difficulty: "Hard", estMinutes: "5-9m", colorClass: "group-hover:bg-red-500", icon: Bomb },
  { mode: "medic", title: "Medic", description: "Save allies", difficulty: "Hard", estMinutes: "5-8m", colorClass: "group-hover:bg-cyan-500", icon: HeartPulse },
  { mode: "youvsme", title: "You vs Me", description: "1v1 AI duel", difficulty: "Medium", estMinutes: "4-7m", colorClass: "group-hover:bg-accent", icon: Bot },
  { mode: "school", title: "School", description: "Elemental powers", difficulty: "Easy", estMinutes: "6-10m", colorClass: "group-hover:bg-green-500", icon: GraduationCap },
  { mode: "survival", title: "Survival", description: "Wave-based", difficulty: "Medium", estMinutes: "8-14m", colorClass: "group-hover:bg-orange-500", icon: Heart },
  { mode: "zombie", title: "Zombie", description: "Horde mode", difficulty: "Medium", estMinutes: "7-12m", colorClass: "group-hover:bg-emerald-500", icon: Biohazard },
  { mode: "arena", title: "Arena", description: "25-kill win", difficulty: "Hard", estMinutes: "5-10m", colorClass: "group-hover:bg-red-500", icon: Target },
  { mode: "infection", title: "Infection", description: "Survive infected", difficulty: "Medium", estMinutes: "6-9m", colorClass: "group-hover:bg-purple-500", icon: Shield },
  { mode: "ctf", title: "CTF", description: "Capture 3 flags", difficulty: "Medium", estMinutes: "8-12m", colorClass: "group-hover:bg-cyan-500", icon: Flag },
  { mode: "koth", title: "King of Hill", description: "Hold the zone", difficulty: "Hard", estMinutes: "7-10m", colorClass: "group-hover:bg-amber-600", icon: Mountain },
  { mode: "gungame", title: "Gun Game", description: "Cycle weapons", difficulty: "Medium", estMinutes: "5-8m", colorClass: "group-hover:bg-yellow-500", icon: Crosshair },
  { mode: "vip", title: "Protect VIP", description: "Guard the VIP", difficulty: "Hard", estMinutes: "6-10m", colorClass: "group-hover:bg-blue-500", icon: UserCheck },
  { mode: "lms", title: "Last Man", description: "No respawns", difficulty: "Hard", estMinutes: "4-8m", colorClass: "group-hover:bg-rose-500", icon: Zap },
  { mode: "dodgeball", title: "Dodgeball", description: "Dodge & throw", difficulty: "Easy", estMinutes: "4-6m", colorClass: "group-hover:bg-lime-500", icon: Circle },
  { mode: "basketball", title: "Basketball", description: "Shoot hoops", difficulty: "Easy", estMinutes: "3-6m", colorClass: "group-hover:bg-orange-500", icon: Circle },
  { mode: "blitz", title: "Blitz Rush", description: "Fast short bursts", difficulty: "Medium", estMinutes: "3-5m", colorClass: "group-hover:bg-indigo-500", icon: Gauge },
  { mode: "juggernaut", title: "Juggernaut", description: "Tank build survival", difficulty: "Hard", estMinutes: "8-12m", colorClass: "group-hover:bg-amber-500", icon: Crown },
  { mode: "stealth", title: "Stealth Ops", description: "Hard hits, low profile", difficulty: "Hard", estMinutes: "5-7m", colorClass: "group-hover:bg-violet-500", icon: Ghost },
  { mode: "mirror", title: "Mirror Match", description: "Mirrored controls", difficulty: "Hard", estMinutes: "4-8m", colorClass: "group-hover:bg-sky-500", icon: FlipHorizontal },
  { mode: "lowgrav", title: "Low Gravity", description: "Floaty movement", difficulty: "Easy", estMinutes: "5-9m", colorClass: "group-hover:bg-fuchsia-500", icon: Orbit },
  { mode: "chaos", title: "Chaos", description: "Unpredictable waves", difficulty: "Hard", estMinutes: "6-10m", colorClass: "group-hover:bg-pink-500", icon: Sparkles },
  { mode: "headhunter", title: "Headhunter", description: "Precision bonus", difficulty: "Hard", estMinutes: "6-9m", colorClass: "group-hover:bg-red-600", icon: Crosshair },
  { mode: "vampire", title: "Vampire", description: "Drain health on kills", difficulty: "Medium", estMinutes: "6-9m", colorClass: "group-hover:bg-rose-600", icon: Droplets },
  { mode: "frostbite", title: "Frostbite", description: "Slow enemies", difficulty: "Medium", estMinutes: "6-10m", colorClass: "group-hover:bg-blue-300", icon: Snowflake },
  { mode: "titan", title: "Titan Arena", description: "Big units, big hits", difficulty: "Hard", estMinutes: "9-14m", colorClass: "group-hover:bg-slate-500", icon: Dumbbell },
  { mode: "quickplay" as any, title: "Quick Play", description: "Team vs Team bots", difficulty: "Medium", estMinutes: "5-10m", colorClass: "group-hover:bg-teal-500", icon: Users },
  { mode: "freezetag" as any, title: "Freeze Tag", description: "Freeze all enemies", difficulty: "Medium", estMinutes: "6-10m", colorClass: "group-hover:bg-cyan-400", icon: Snowflake },
  { mode: "battleroyale" as any, title: "Battle Royale", description: "Last one alive", difficulty: "Hard", estMinutes: "5-10m", colorClass: "group-hover:bg-orange-500", icon: Crown },
  { mode: "openworld", title: "Open World", description: "Explore & discover", difficulty: "Easy", estMinutes: "10-30m", colorClass: "group-hover:bg-primary", icon: Mountain, ownerOnly: true },
  { mode: "tournament" as any, title: "Tournament", description: "Weekly 50-FFA, win a wish", difficulty: "Hard", estMinutes: "10-15m", colorClass: "group-hover:bg-yellow-500", icon: Crown },
];

const FAVORITES_KEY = "foodfps_mode_favorites";
const RECENT_KEY = "foodfps_recent_modes";

export const GameModeSelector = ({
  username,
  onModeSelect,
  soloDisabled = false,
  bossDisabled = false,
  isClassMode = false,
}: GameModeSelectorProps) => {
  const [search, setSearch] = useState("");

  // Open from the final keypress so browser popup blockers recognize a
  // direct user gesture. The blob shell launches the existing local-play route.
  const openOfflineModes = () => {
    const gameUrl = new URL("/temporary", window.location.origin).href;
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>FoodFPS Offline Modes</title>
<style>html,body,iframe{width:100%;height:100%;margin:0;border:0;background:#09090b;overflow:hidden}</style>
</head>
<body><iframe title="FoodFPS temporary game modes" src="${gameUrl}"></iframe></body>
</html>`;
    const blobUrl = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const opened = window.open(blobUrl, "_blank");
    if (!opened) {
      URL.revokeObjectURL(blobUrl);
      toast.error("Allow pop-ups to open Offline Modes.");
      return;
    }
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    window.setTimeout(() => setSearch(""), 0);
  };

  const offlineShortcutBuffer = useRef("");
  const offlineShortcutLastKeyAt = useRef(0);
  const offlineShortcutOpened = useRef(false);

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.key.length !== 1) return;

      const now = Date.now();
      if (now - offlineShortcutLastKeyAt.current > 1800) {
        offlineShortcutBuffer.current = "";
        offlineShortcutOpened.current = false;
      }
      offlineShortcutLastKeyAt.current = now;
      offlineShortcutBuffer.current = (offlineShortcutBuffer.current + event.key.toLowerCase()).slice(-"debugoffline".length);

      if (offlineShortcutBuffer.current === "debugoffline" && !offlineShortcutOpened.current) {
        offlineShortcutOpened.current = true;
        openOfflineModes();
        offlineShortcutBuffer.current = "";
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [openOfflineModes]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recentModes, setRecentModes] = useState<string[]>([]);
  const { isLocked } = useFeatureLocks();
  const { user } = useAuth();
  const [isOwner, setIsOwner] = useState(false);

  // Determine user role from localStorage or default
  const userRole = localStorage.getItem("foodfps_user_role") || "user";

  useEffect(() => {
    const savedFavorites = localStorage.getItem(FAVORITES_KEY);
    const savedRecent = localStorage.getItem(RECENT_KEY);
    if (savedFavorites) setFavorites(JSON.parse(savedFavorites));
    if (savedRecent) setRecentModes(JSON.parse(savedRecent));
  }, []);

  useEffect(() => { localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites)); }, [favorites]);
  useEffect(() => { localStorage.setItem(RECENT_KEY, JSON.stringify(recentModes)); }, [recentModes]);

  useEffect(() => {
    let cancelled = false;

    const loadOwnerAccess = async () => {
      if (!user) {
        setIsOwner(false);
        return;
      }

      const { data } = await supabase.rpc("is_owner", { _user_id: user.id });
      if (!cancelled) setIsOwner(Boolean(data));
    };

    loadOwnerAccess();
    return () => { cancelled = true; };
  }, [user]);

  const dailySpotlight = useMemo(() => {
    const day = new Date().getDate();
    return ALL_MODES[day % ALL_MODES.length]!;
  }, []);

  const filteredModes = useMemo(() => {
    const text = search.trim().toLowerCase();
    const matches = ALL_MODES.filter((mode) => {
      if (mode.ownerOnly && !isOwner) return false;
      if (isLocked(`mode_${mode.mode}`, userRole)) return false;
      if (!text) return true;
      return `${mode.title} ${mode.description} ${mode.difficulty}`.toLowerCase().includes(text);
    });
    return matches.sort((a, b) => {
      const aFav = favorites.includes(a.mode) ? 1 : 0;
      const bFav = favorites.includes(b.mode) ? 1 : 0;
      if (aFav !== bFav) return bFav - aFav;
      return a.title.localeCompare(b.title);
    });
  }, [search, favorites, isOwner, isLocked]);

  const addRecentMode = (mode: string) => { setRecentModes((current) => [mode, ...current.filter((m) => m !== mode)].slice(0, 5)); };
  const isModeDisabled = (mode: ModeCard) => (mode.disabledBy === "solo" && soloDisabled) || (mode.disabledBy === "boss" && bossDisabled);
  const isModeLocked = (mode: string) => isLocked(`mode_${mode}`, userRole);
  const startMode = (mode: ModeCard["mode"]) => {
    const found = ALL_MODES.find((m) => m.mode === mode);
    if (!found || isModeDisabled(found)) { toast.error("That mode is currently disabled."); return; }
    if (found.ownerOnly && !isOwner) { toast.error("🔒 Owner only mode."); return; }
    if (isModeLocked(mode)) { toast.error("🔒 This mode is locked for your role."); return; }
    onModeSelect(mode); addRecentMode(mode);
  };
  const toggleFavorite = (mode: string) => { setFavorites((current) => current.includes(mode) ? current.filter((m) => m !== mode) : [...current, mode]); };
  const launchRandomMode = () => { const available = ALL_MODES.filter((mode) => !isModeDisabled(mode) && (!mode.ownerOnly || isOwner) && !isModeLocked(mode.mode)); if (available.length === 0) { toast.error("No modes available."); return; } const pick = available[Math.floor(Math.random() * available.length)]!; toast.success(`Random mode selected: ${pick.title}`); startMode(pick.mode); };

  useEffect(() => {
    const handleHotkeys = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (!event.shiftKey) return;
      if (event.key.toLowerCase() === "r") { launchRandomMode(); return; }
      const index = Number(event.key) - 1;
      if (index >= 0 && index < filteredModes.length) startMode(filteredModes[index]!.mode);
    };
    window.addEventListener("keydown", handleHotkeys); return () => window.removeEventListener("keydown", handleHotkeys);
  }, [filteredModes]);

  if (isClassMode) {
    return (
      <div className="w-full max-w-md space-y-4">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold bg-gradient-primary bg-clip-text text-transparent flex items-center justify-center gap-2"><GraduationCap className="w-8 h-8" /> School Mode</h1>
          <p className="text-muted-foreground">Welcome, <span className="text-primary font-semibold">{username}</span></p>
          <p className="text-xs text-muted-foreground bg-secondary/50 rounded-lg px-3 py-2">You joined via class code. Only School Mode is available.</p>
        </div>
        <Card className="p-6 bg-gradient-to-br from-green-500/20 to-emerald-500/20 border-green-500/50 hover:border-green-400 cursor-pointer group transition-all hover:scale-105" onClick={() => onModeSelect("school")}>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-lg bg-green-500/30 flex items-center justify-center transition-all group-hover:bg-green-500 group-hover:scale-110"><GraduationCap className="w-7 h-7 text-green-400 group-hover:text-white" /></div>
            <div><h3 className="text-xl font-bold">Play School Mode</h3><p className="text-sm text-muted-foreground">Use elemental powers: Fire, Water, Earth, Air</p></div>
          </div>
        </Card>
        <div className="space-y-2">
          <p className="text-xs text-center text-muted-foreground">Other modes are locked for class members</p>
          <div className="flex flex-wrap gap-2 justify-center opacity-50">
            <div className="flex items-center gap-1 text-xs bg-secondary/30 rounded px-2 py-1"><Lock className="w-3 h-3" /> Solo</div>
            <div className="flex items-center gap-1 text-xs bg-secondary/30 rounded px-2 py-1"><Lock className="w-3 h-3" /> Boss</div>
            <div className="flex items-center gap-1 text-xs bg-secondary/30 rounded px-2 py-1"><Lock className="w-3 h-3" /> Ranked</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl space-y-4">
      <div className="text-center space-y-2">
        <h1 className="text-5xl font-bold bg-gradient-primary bg-clip-text text-transparent">Food FPS</h1>
        <p className="text-muted-foreground">Welcome, <span className="text-primary font-semibold">{username}</span></p>
      </div>

      <Card className="p-3 bg-card border-border">
        <div className="flex flex-wrap gap-2 items-center">
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search modes by name, difficulty, or description" className="min-w-56 flex-1" />
          <Button variant="secondary" size="sm" onClick={launchRandomMode} className="gap-2"><Shuffle className="w-4 h-4" /> Random</Button>
          <div className="text-xs text-muted-foreground">Hotkeys: Shift+1..9 and Shift+R</div>
        </div>
      </Card>

      {!isModeLocked(dailySpotlight.mode) && !(dailySpotlight.ownerOnly && !isOwner) && <Card className="p-3 bg-card border-yellow-500/40">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div><p className="text-xs text-muted-foreground">Daily spotlight</p><p className="font-semibold">{dailySpotlight.title} · {dailySpotlight.description}</p></div>
          <Button variant="outline" size="sm" onClick={() => startMode(dailySpotlight.mode)}>Play spotlight</Button>
        </div>
      </Card>}

      {recentModes.length > 0 && (
        <Card className="p-3 bg-card border-border">
          <p className="text-xs text-muted-foreground mb-2">Recent modes</p>
          <div className="flex flex-wrap gap-2">
            {recentModes.map((mode) => {
              const found = ALL_MODES.find((entry) => entry.mode === mode);
              if (!found || isModeLocked(found.mode) || (found.ownerOnly && !isOwner)) return null;
              return <Button key={mode} variant="outline" size="sm" onClick={() => startMode(found.mode)}>{found.title}</Button>;
            })}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {filteredModes.map((mode) => {
          const Icon = mode.icon;
          const disabled = isModeDisabled(mode);
          const locked = isModeLocked(mode.mode);
          const isFavorite = favorites.includes(mode.mode);
          return (
            <Card key={mode.mode} className={`p-4 bg-card border-border transition-colors ${disabled || locked ? "opacity-50 cursor-not-allowed" : "hover:border-primary cursor-pointer group"}`} onClick={() => !disabled && !locked && startMode(mode.mode)}>
              <div className="space-y-3">
                <div className="flex justify-between items-start gap-2">
                  <div className={`w-10 h-10 rounded-lg bg-secondary flex items-center justify-center transition-all ${mode.colorClass}`}><Icon className="w-5 h-5" /></div>
                  <button type="button" className="text-muted-foreground hover:text-yellow-400" onClick={(event) => { event.stopPropagation(); toggleFavorite(mode.mode); }}><Star className={`w-4 h-4 ${isFavorite ? "fill-yellow-400 text-yellow-400" : ""}`} /></button>
                </div>
                <div><h3 className="text-lg font-bold">{mode.title}</h3><p className="text-xs text-muted-foreground">{locked ? "🔒 Locked" : disabled ? "Disabled" : mode.description}</p></div>
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wide text-muted-foreground"><span>{mode.difficulty}</span><span>{mode.estMinutes}</span></div>
              </div>
            </Card>
          );
        })}
      </div>

    </div>
  );
};
