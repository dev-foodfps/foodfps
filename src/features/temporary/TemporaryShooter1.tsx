import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Crosshair, Eye, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GUNS, type GunDefinition } from '@/features/shooter1/weaponCatalog';
import { toShooterWeapon } from '@/features/shooter1/weaponCompatibility';
import { DEFAULT_WEAPONS, getCustomWeaponIds, getWeapon } from '@/utils/weaponRegistry';

const Game = lazy(() => import('./modes/Shooter1Game').then(module => ({ default: module.Game })));
type Mode = 'solo' | 'hazard' | 'spectator';
type Slot = 'rifle' | 'pistol' | 'ak47';

export function TemporaryShooter1({ username, touchMode, onBack, onTemporaryCheckpoint }: {
  username: string;
  touchMode: boolean;
  onBack: () => void;
  onTemporaryCheckpoint: (score: number, kills: number, deaths: number) => void;
}) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [selected, setSelected] = useState<Record<Slot, string>>({ rifle: 'rifle_basic', pistol: 'pistol_basic', ak47: 'rifle_assault' });
  const stats = useRef({ score: 0, kills: 0 });
  const checkpointRef = useRef(onTemporaryCheckpoint);
  checkpointRef.current = onTemporaryCheckpoint;
  const available = useMemo(() => {
    const shooter = GUNS.map(gun => ({ ...gun }));
    const foodKeys = [...Object.keys(DEFAULT_WEAPONS), ...getCustomWeaponIds()];
    const food = foodKeys.flatMap(key => {
      const converted = toShooterWeapon(key, getWeapon(key));
      return converted ? [converted] : [];
    });
    return [...new Map([...shooter, ...food].map(gun => [gun.id, gun])).values()];
  }, []);
  const loadout = useMemo(() => Object.fromEntries((['rifle', 'pistol', 'ak47'] as const).map(slot => [
    slot, available.find(gun => gun.id === selected[slot]) || null,
  ])) as Record<Slot, GunDefinition | null>, [available, selected]);
  const emit = () => checkpointRef.current(stats.current.score, stats.current.kills, 0);
  const saveScore = async (delta: number) => {
    stats.current.score += Math.max(0, Math.round(delta));
    emit();
  };
  const kill = () => { stats.current.kills += 1; emit(); };

  if (mode) return <div className="fixed inset-0 z-40 bg-background">
    <Suspense fallback={<div className="flex h-full items-center justify-center">Loading Shooter1…</div>}>
      <Game mode={mode} username={username} allUnlocked touchMode={touchMode} loadoutWeapons={loadout}
        initialAmmo={{ rifle: loadout.rifle?.ammoCapacity ?? 12, pistol: loadout.pistol?.ammoCapacity ?? 20, ak47: loadout.ak47?.ammoCapacity ?? 50 }}
        onSaveScore={saveScore} onTemporaryKill={kill} onBackToMenu={() => setMode(null)} />
    </Suspense>
  </div>;

  return <div className="fixed inset-0 z-40 overflow-y-auto bg-background p-4 text-foreground sm:p-6">
    <div className="mx-auto max-w-4xl space-y-6">
      <Button variant="ghost" onClick={onBack}><ArrowLeft className="mr-2 h-4 w-4" />Back to Temporary menu</Button>
      <div><h1 className="text-3xl font-bold">Shooter1 · Temporary</h1><p className="text-muted-foreground">All weapons unlocked. Multiplayer and account purchases are off.</p></div>
      <div className="grid gap-4 sm:grid-cols-3">{[
        { id: 'solo' as const, name: 'Solo 3D', icon: Crosshair },
        { id: 'hazard' as const, name: 'Hazard Mayhem', icon: TriangleAlert },
        { id: 'spectator' as const, name: 'Spectator', icon: Eye },
      ].map(item => <Card key={item.id} className="p-5"><item.icon className="mb-4 h-8 w-8 text-primary" /><h2 className="mb-4 text-xl font-semibold">{item.name}</h2><Button className="w-full" onClick={() => setMode(item.id)}>Play</Button></Card>)}</div>
      <section className="space-y-4"><h2 className="text-xl font-semibold">Weapons · all unlocked</h2>
        <div className="grid gap-4 sm:grid-cols-3">{(['rifle', 'pistol', 'ak47'] as const).map(slot => <div key={slot} className="space-y-2">
          <Label htmlFor={`temporary-shooter-${slot}`}>{slot === 'ak47' ? 'AK-47 slot' : slot === 'rifle' ? 'Rifle slot' : 'Pistol slot'}</Label>
          <Select value={selected[slot]} onValueChange={id => setSelected(previous => ({ ...previous, [slot]: id }))}>
            <SelectTrigger id={`temporary-shooter-${slot}`}><SelectValue /></SelectTrigger>
            <SelectContent>{available.map(gun => <SelectItem key={gun.id} value={gun.id}>{gun.icon} {gun.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>)}</div>
      </section>
    </div>
  </div>;
}
