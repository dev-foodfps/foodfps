import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { canManageShooter } from "./weaponCompatibility";

export interface ShooterSettings { unlockWeapons: boolean; fly: boolean; extraEnemies: number }
export const DEFAULT_SHOOTER_SETTINGS: ShooterSettings = { unlockWeapons: false, fly: false, extraEnemies: 0 };

export function Shooter1Controls({ role, settings, onChange, onLaunch }: {
  role: string; settings: ShooterSettings; onChange: (settings: ShooterSettings) => void; onLaunch?: (() => void) | undefined;
}) {
  if (!canManageShooter(role)) return null;
  return <div className="space-y-5">
    <h3 className="text-lg font-semibold">Shooter1 management</h3>
    <div className="flex items-center justify-between gap-4"><Label htmlFor="shooter-unlocks">Unlock match weapons</Label><Switch id="shooter-unlocks" checked={settings.unlockWeapons} onCheckedChange={unlockWeapons => onChange({ ...settings, unlockWeapons })} /></div>
    <div className="flex items-center justify-between gap-4"><Label htmlFor="shooter-fly">Flight</Label><Switch id="shooter-fly" checked={settings.fly} onCheckedChange={fly => onChange({ ...settings, fly })} /></div>
    <div className="space-y-2"><Label htmlFor="shooter-enemies">Extra enemies</Label><Input id="shooter-enemies" type="number" min={0} max={50} value={settings.extraEnemies} onChange={e => onChange({ ...settings, extraEnemies: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })} /></div>
    {onLaunch && <Button onClick={onLaunch}>Launch Shooter1</Button>}
  </div>;
}