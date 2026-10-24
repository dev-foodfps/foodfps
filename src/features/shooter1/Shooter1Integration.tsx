import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Crosshair, Eye, Shield, TriangleAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getWeapon, isWeaponEnabled, subscribeWeaponRegistry } from "@/utils/weaponRegistry";
import { GUNS, type GunDefinition } from "./weaponCatalog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Shooter1Shop, useShooterOwnedGuns } from "./Shooter1Shop";
import { Shooter1StaffPanel, useShooterAbuseActive } from "./Shooter1StaffPanel";
import { canEquipShooterWeapon, canManageShooter, toShooterWeapon } from "./weaponCompatibility";
import { type ShooterSettings } from "./Shooter1Controls";

const ImportedGame = lazy(() => import("./Shooter1Game").then(module => ({ default: module.Game })));
type Mode = "solo" | "hazard" | "spectator";
type Slot = "rifle" | "pistol" | "ak47";

export function Shooter1Integration({ username, userId, isAdmin, isOwner, touchMode, onBack, settings, onSettingsChange }: {
  username: string; userId: string; isAdmin: boolean; isOwner: boolean; touchMode: boolean; onBack: () => void;
  settings: ShooterSettings; onSettingsChange: (settings: ShooterSettings) => void;
}) {
  const role = isOwner ? "owner" : isAdmin ? "admin" : "user";
  const [mode, setMode] = useState<Mode | null>(null);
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
    const shooter = GUNS.filter(g => (collected.includes(g.id) || (canManageShooter(role) && settings.unlockWeapons)) && isWeaponEnabled(`shooter1:${g.id}`) && canEquipShooterWeapon(g, role)).flatMap(g => {
      const effective = toShooterWeapon(`shooter1:${g.id}`, getWeapon(`shooter1:${g.id}`));
      return effective ? [{ ...g, ...effective, rarity: g.rarity, icon: g.icon, ownerOnly: g.ownerOnly }] : [];
    });
    return [...new Map([...shooter, ...ownedFoodGuns].map(g => [g.id, g])).values()];
  }, [ownedFoodGuns, ownedShooterGuns, role, settings.unlockWeapons, registryVersion]);
  const loadout = useMemo(() => Object.fromEntries((["rifle", "pistol", "ak47"] as const).map(slot => [slot, available.find(g => g.id === selected[slot]) || null])) as Record<Slot, GunDefinition | null>, [available, selected]);

  if (mode) return <div className="fixed inset-0 z-40 bg-background">
    <Suspense fallback={<div className="flex h-full items-center justify-center text-foreground">Loading Shooter1…</div>}>
      <ImportedGame managementOpen={managerOpen} mode={mode} username={username} userId={userId} isAdmin={canManageShooter(role)} playerLevel={role} isFullAdmin={isOwner} allUnlocked={canManageShooter(role) && settings.unlockWeapons} managementSettings={canManageShooter(role) ? settings : undefined} touchMode={touchMode} loadoutWeapons={loadout} initialAmmo={{ rifle: loadout.rifle?.ammoCapacity ?? 12, pistol: loadout.pistol?.ammoCapacity ?? (canManageShooter(role) && settings.unlockWeapons ? 20 : 0), ak47: loadout.ak47?.ammoCapacity ?? (canManageShooter(role) && settings.unlockWeapons ? 50 : 0) }} onBackToMenu={onBack} />
    </Suspense>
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
      ].map(item => <Card key={item.id} className="p-5"><item.icon className="mb-4 h-8 w-8 text-primary" /><h2 className="mb-4 text-xl font-semibold">{item.name}</h2><Button disabled={loading || ownedLoading || ban !== null} onClick={() => setMode(item.id)}>Play</Button></Card>)}</div>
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