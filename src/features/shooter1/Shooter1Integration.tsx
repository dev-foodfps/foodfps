import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Crosshair, Eye, Shield, TriangleAlert, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useShooterRoom, isValidRoomCode, newRoomCode } from "./multiplayer/useShooterRoom";
import { resolvePvpGun } from "./multiplayer/authority";
import { isAnniversaryActive } from "@/lib/anniversaryEvent";
import { liveEffects } from "@/lib/liveEvents";
import { getScoreMultiplier } from "@/lib/scoreEvent";
import { saveModeScore } from "@/lib/saveModeScore";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getWeapon, isWeaponEnabled, subscribeWeaponRegistry } from "@/utils/weaponRegistry";
import { GUNS, type GunDefinition } from "./weaponCatalog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Shooter1Shop, useShooterOwnedGuns } from "./Shooter1Shop";
import { Shooter1StaffPanel, useShooterAbuseActive } from "./Shooter1StaffPanel";
import { canEquipShooterWeapon, canManageShooter, toShooterWeapon } from "./weaponCompatibility";
import { type ShooterSettings } from "./Shooter1Controls";

const ImportedGame = lazy(() => import("./Shooter1Game").then(module => ({ default: module.Game })));
type Mode = "solo" | "hazard" | "spectator" | "pvp";
type Slot = "rifle" | "pistol" | "ak47";

export function Shooter1Integration({ username, userId, isAdmin, isOwner, touchMode, onBack, settings, onSettingsChange, adminAbuseEvents = [] }: {
  username: string; userId: string; isAdmin: boolean; isOwner: boolean; touchMode: boolean; onBack: () => void;
  settings: ShooterSettings; onSettingsChange: (settings: ShooterSettings) => void;
  adminAbuseEvents?: { event_type: string; expires_at: string }[];
}) {
  const scoreMultiplier = getScoreMultiplier(adminAbuseEvents);
  const scoreMultiplierRef = useRef(scoreMultiplier);
  scoreMultiplierRef.current = scoreMultiplier;
  const saveScore = async (delta: number) => {
    try {
      return await saveModeScore(userId, delta * scoreMultiplierRef.current);
    } catch (error) {
      toast.error("Couldn't save your Shooter1 score. Try returning to the menu again.");
      throw error;
    }
  };
  const role = isOwner ? "owner" : isAdmin ? "admin" : "user";
  const [mode, setMode] = useState<Mode | null>(null);
  // Gun unlocks follow only the anniversary event, which the PvP host's server check also honors.
  const anniversary = isAnniversaryActive();
  const liveGodmode = liveEffects().godmode;
  const unlockAll = anniversary || (canManageShooter(role) && settings.unlockWeapons);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [pvpLobby, setPvpLobby] = useState(false);
  const room = useShooterRoom(mode === "pvp" ? roomCode : null, { id: userId, username });
  const [managerOpen, setManagerOpen] = useState(false);
  const [ownedFoodGuns, setOwnedFoodGuns] = useState<GunDefinition[]>([]);
  const [selected, setSelected] = useState<Record<Slot, string>>({ rifle: "default", pistol: "default", ak47: "default" });
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [registryVersion, setRegistryVersion] = useState(0);
  const { owned: ownedShooterGuns, loading: ownedLoading, reload: reloadOwned } = useShooterOwnedGuns(userId);
  const [ban, setBan] = useState<{ reason: string; expires_at: string | null } | null | undefined>(undefined);
  const abuseBy = useShooterAbuseActive();
  useEffect(() => {
    supabase.from("shooter1_bans").select("reason,expires_at,lifted_at").eq("user_id", userId).is("lifted_at", null).then(({ data }) => {
      const now = Date.now();
      setBan((data || []).find(b => !b.expires_at || new Date(b.expires_at).getTime() > now) ?? null);
    });
  }, [userId]);
  useEffect(() => {
    if (!mode || !abuseBy) return;
    const audio = new Audio("https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3");
    audio.loop = true; audio.volume = 0.7; audio.play().catch(() => {});
    return () => { audio.pause(); };
  }, [mode, abuseBy]);
  useEffect(() => subscribeWeaponRegistry(() => setRegistryVersion(v => v + 1)), []);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      const { data, error } = await supabase.from("player_inventory").select("item_id").eq("user_id", userId).eq("item_type", "weapon").gt("quantity", 0);
      if (cancelled) return;
      const keys = ["pistol", ...(data || []).map(row => row.item_id)];
      setOwnedFoodGuns([...new Set(keys)].filter(isWeaponEnabled).flatMap(key => {
        const original = key.startsWith("shooter1:") ? GUNS.find(g => g.id === key.slice(9)) : undefined;
        const effective = toShooterWeapon(key, getWeapon(key));
        const converted = effective && original ? { ...original, ...effective, rarity: original.rarity, icon: original.icon, ownerOnly: original.ownerOnly } : effective;
        return converted && canEquipShooterWeapon(converted, role) ? [converted] : [];
      }));
      setLoadError(Boolean(error));
      setLoading(false);
    };
    load().catch(() => { if (!cancelled) { setLoadError(true); setLoading(false); } });
    return () => { cancelled = true; };
  }, [userId, role, registryVersion]);
  const available = useMemo(() => {
    const collected = ownedShooterGuns;
    const shooter = GUNS.filter(g => (collected.includes(g.id) || anniversary || (canManageShooter(role) && settings.unlockWeapons)) && isWeaponEnabled(`shooter1:${g.id}`) && canEquipShooterWeapon(g, role)).flatMap(g => {
      const effective = toShooterWeapon(`shooter1:${g.id}`, getWeapon(`shooter1:${g.id}`));
      return effective ? [{ ...g, ...effective, rarity: g.rarity, icon: g.icon, ownerOnly: g.ownerOnly }] : [];
    });
    return [...new Map([...shooter, ...ownedFoodGuns].map(g => [g.id, g])).values()];
  }, [ownedFoodGuns, ownedShooterGuns, role, settings.unlockWeapons, registryVersion, anniversary]);
  const loadout = useMemo(() => Object.fromEntries((["rifle", "pistol", "ak47"] as const).map(slot => [slot, available.find(g => g.id === selected[slot]) || null])) as Record<Slot, GunDefinition | null>, [available, selected]);

  // PvP uses only the unmodified Shooter1 catalog so the host and the shooter agree on stats; owner-only guns are excluded.
  const pvpLoadout = useMemo(() => Object.fromEntries((["rifle", "pistol", "ak47"] as const).map(slot => {
    const g = loadout[slot];
    return [slot, g ? resolvePvpGun(g.id.startsWith("shooter1:") ? g.id.slice(9) : g.id) : null];
  })) as Record<Slot, GunDefinition | null>, [loadout]);
  const pvpBridge = useMemo(() => mode === "pvp" && room.status === "ready" ? {
    me: room.players.find(p => p.id === userId) ?? null,
    others: room.players.filter(p => p.id !== userId),
    sendMove: room.sendMove, sendShot: room.sendShot, requestRespawn: room.requestRespawn,
  } : undefined, [mode, room.status, room.players, room.sendMove, room.sendShot, room.requestRespawn, userId]);
  const leave = () => { setMode(null); setRoomCode(null); setPvpLobby(false); };

  if (mode === "pvp" && room.status !== "ready") return <div className="fixed inset-0 z-40 flex items-center justify-center bg-background p-6 text-foreground"><Card className="max-w-md space-y-4 p-6 text-center">
    <h2 className="text-2xl font-bold">Room {roomCode}</h2>
    <p className="text-muted-foreground">{room.status === "connecting" ? "Connecting…" : room.status === "full" ? "This room is full (8 players)." : room.status === "duplicate" ? "Your account is already in this room in another tab or device." : "Could not connect to multiplayer."}</p>
    <Button variant="outline" onClick={leave}>Back</Button>
  </Card></div>;

  if (mode) return <div className="fixed inset-0 z-40 bg-background">
    <Suspense fallback={<div className="flex h-full items-center justify-center text-foreground">Loading Shooter1…</div>}>
      <ImportedGame pvp={pvpBridge} managementOpen={managerOpen} mode={mode === "pvp" ? "solo" : mode} username={username} userId={userId} isAdmin={canManageShooter(role)} playerLevel={role} isFullAdmin={isOwner} allUnlocked={unlockAll} godMode={liveGodmode && mode !== "pvp"} scoreMultiplier={scoreMultiplier} onSaveScore={saveScore} managementSettings={canManageShooter(role) ? { ...settings, unlockWeapons: unlockAll } : undefined} touchMode={touchMode} loadoutWeapons={mode === "pvp" ? pvpLoadout : loadout} initialAmmo={(() => { const l = mode === "pvp" ? pvpLoadout : loadout; return { rifle: l.rifle?.ammoCapacity ?? 12, pistol: l.pistol?.ammoCapacity ?? (unlockAll ? 20 : 0), ak47: l.ak47?.ammoCapacity ?? (unlockAll ? 50 : 0) }; })()} onBackToMenu={mode === "pvp" ? leave : onBack} />
    </Suspense>
    {mode === "pvp" && <div className="pointer-events-none fixed top-28 right-4 z-50 rounded-lg bg-card/90 p-3 text-sm text-card-foreground"><div className="mb-1 font-bold">Room {roomCode}{room.hostId === userId ? " · Host" : ""}</div>{[...room.players].sort((a, b) => b.kills - a.kills).map(p => <div key={p.id}>{p.username}: {p.kills} K / {p.deaths} D</div>)}</div>}
    {abuseBy && <div className="pointer-events-none fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-destructive px-6 py-2 text-lg font-black text-destructive-foreground animate-pulse">ADMIN ABUSE — {abuseBy}</div>}
    {canManageShooter(role) && <Button variant="outline" className="fixed bottom-4 right-4 z-50 gap-2" data-shop-button onClick={() => { if (document.pointerLockElement) document.exitPointerLock(); setManagerOpen(true); }}><Shield className="h-4 w-4" />Shooter1 controls</Button>}
    <Dialog open={managerOpen} onOpenChange={setManagerOpen}><DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>Shooter1 {isOwner ? "Owner" : "Admin"} Panel</DialogTitle></DialogHeader><Shooter1StaffPanel role={role} userId={userId} username={username} settings={settings} onSettingsChange={onSettingsChange} /></DialogContent></Dialog>
  </div>;

  return <div className="fixed inset-0 z-40 overflow-y-auto bg-background text-foreground p-6">
    <div className="mx-auto max-w-4xl space-y-8">
      <Button variant="ghost" onClick={onBack} className="gap-2"><ArrowLeft className="h-4 w-4" />Back to Menu</Button>
      <h1 className="text-4xl font-bold">Shooter1</h1>
      {ban && <p className="rounded-lg border border-destructive p-4 text-destructive">You are banned from Shooter1: {ban.reason}. {ban.expires_at ? `Ends ${new Date(ban.expires_at).toLocaleString()}.` : "This ban is permanent."}</p>}
      <div className="grid gap-4 sm:grid-cols-3">{[
        { id: "solo" as const, name: "Solo 3D", icon: Crosshair },
        { id: "hazard" as const, name: "Hazard Mayhem", icon: TriangleAlert },
        { id: "spectator" as const, name: "Spectator", icon: Eye },
        { id: "pvp" as const, name: "PvP Multiplayer", icon: Users },
      ].map(item => <Card key={item.id} className="p-5"><item.icon className="mb-4 h-8 w-8 text-primary" /><h2 className="mb-4 text-xl font-semibold">{item.name}</h2><Button disabled={loading || ownedLoading || ban !== null} onClick={() => item.id === "pvp" ? setPvpLobby(true) : setMode(item.id)}>Play</Button></Card>)}</div>
      <Dialog open={pvpLobby} onOpenChange={setPvpLobby}><DialogContent><DialogHeader><DialogTitle>PvP Multiplayer</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <Button className="w-full" onClick={() => { setRoomCode(newRoomCode()); setPvpLobby(false); setMode("pvp"); }}>Create room</Button>
          <div className="flex gap-2"><Input aria-label="Room code" inputMode="numeric" maxLength={5} placeholder="5-digit code" value={joinCode} onChange={e => setJoinCode(e.target.value.replace(/\D/g, ""))} /><Button disabled={!isValidRoomCode(joinCode)} onClick={() => { setRoomCode(joinCode); setPvpLobby(false); setMode("pvp"); }}>Join</Button></div>
          <p className="text-sm text-muted-foreground">Up to 8 players. Owner-only guns can't be used in PvP.</p>
        </div>
      </DialogContent></Dialog>
      <section className="space-y-4"><h2 className="text-xl font-semibold">Weapons</h2>{loading && <p className="text-muted-foreground">Loading inventory…</p>}{loadError && <p className="text-destructive">Inventory unavailable. Default weapons remain available.</p>}
        <div className="grid gap-4 sm:grid-cols-3">{(["rifle", "pistol", "ak47"] as const).map(slot => <div key={slot} className="space-y-2"><Label htmlFor={`shooter-slot-${slot}`}>{slot === "ak47" ? "AK-47" : slot === "rifle" ? "Rifle" : "Pistol"}</Label><Select value={selected[slot]} onValueChange={id => setSelected(previous => ({ ...previous, [slot]: id }))}><SelectTrigger id={`shooter-slot-${slot}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="default">Default</SelectItem>{available.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent></Select></div>)}</div>
      </section>
      <Tabs defaultValue="shop"><TabsList><TabsTrigger value="shop">Shop</TabsTrigger><TabsTrigger value="inventory">Inventory</TabsTrigger>{canManageShooter(role) && <TabsTrigger value="staff">{isOwner ? "Owner Panel" : "Admin Panel"}</TabsTrigger>}</TabsList>
        <TabsContent value="shop"><Shooter1Shop mode="shop" userId={userId} owned={ownedShooterGuns} onPurchased={reloadOwned} /></TabsContent>
        <TabsContent value="inventory"><Shooter1Shop mode="inventory" userId={userId} owned={ownedShooterGuns} onPurchased={reloadOwned} /></TabsContent>
        {canManageShooter(role) && <TabsContent value="staff"><Shooter1StaffPanel role={role} userId={userId} username={username} settings={settings} onSettingsChange={onSettingsChange} /></TabsContent>}
      </Tabs>
    </div>
  </div>;
}