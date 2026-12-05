import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Play, WifiOff } from 'lucide-react';
import { TemporaryCanvas } from '@/features/temporary/TemporaryCanvas';
import { useAuthOutage } from '@/hooks/useAuthOutage';
import { readTemporaryMatches, saveTemporaryMatch, TEMP_NAME_KEY, type TemporaryMatch } from '@/lib/temporaryScores';
import { toast } from 'sonner';

const modes = [
  { id: 'solo', label: 'Solo', emoji: '🍔' }, { id: 'survival', label: 'Survival', emoji: '🛡️' },
  { id: 'zombie', label: 'Zombie', emoji: '🧟' }, { id: 'arena', label: 'Arena', emoji: '⚔️' },
  { id: 'ctf', label: 'Capture the Flag', emoji: '🚩' },
] as const;

export default function TemporaryPlay() {
  const navigate = useNavigate();
  const status = useAuthOutage();
  const [name, setName] = useState(() => { try { return sessionStorage.getItem(TEMP_NAME_KEY) || ''; } catch { return ''; } });
  const [entered, setEntered] = useState(false);
  const [touch, setTouch] = useState(() => navigator.maxTouchPoints > 0);
  const [match, setMatch] = useState<TemporaryMatch | null>(null);
  const [saved, setSaved] = useState(() => readTemporaryMatches().length);
  const lastError = useRef(false);
  const checkpoint = useCallback((score: number, kills: number, deaths: number) => {
    if (!match) return;
    try {
      saveTemporaryMatch({ ...match, score: Math.min(100000, Math.max(0, Math.round(score))), kills, deaths, finished_at: new Date().toISOString() });
      lastError.current = false;
    } catch (error) {
      if (!lastError.current) toast.error(error instanceof Error ? error.message : 'Cannot save temporary score on this device');
      lastError.current = true;
    }
  }, [match]);

  return <div className="min-h-screen bg-background px-4 py-6 sm:px-6">
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <h1 className="flex items-center gap-2 text-2xl font-bold"><WifiOff className="h-6 w-6 text-primary" />FoodFPS · Temporary play</h1>
        <Button variant="outline" onClick={() => navigate('/auth')}><ArrowLeft className="mr-2 h-4 w-4" />Normal sign-in</Button>
      </header>
      {status.data?.temporary === false && <p role="status" className="text-primary">Sign-in is back. Sign in to your account to submit saved matches for score verification.</p>}
      {!entered ? <form className="mx-auto max-w-md space-y-5 py-8" onSubmit={e => {
        e.preventDefault();
        const username = name.trim();
        if (!username || username.length > 32) return;
        try { sessionStorage.setItem(TEMP_NAME_KEY, username); } catch { /* The game still works without session storage. */ }
        setName(username); setEntered(true);
      }}>
        <h2 className="text-xl font-semibold">Temporary sign in</h2>
        <Label htmlFor="temporary-username">Username</Label>
        <Input id="temporary-username" value={name} onChange={e => setName(e.target.value)} maxLength={32} required autoComplete="username" />
        <p className="text-sm text-muted-foreground">This name does not sign you into an account. Scores stay on this device until you sign in and their results are verified.</p>
        <Button className="w-full" type="submit"><Play className="mr-2 h-4 w-4" />Enter temporary menu</Button>
      </form> : match ? <TemporaryCanvas key={match.id} mode={match.mode} username={name} roomCode="" touchscreenMode={touch}
        onCheckpoint={checkpoint} onBack={() => { setMatch(null); setSaved(readTemporaryMatches().length); }} /> : <>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><h2 className="text-xl font-semibold">{name}</h2><p className="text-sm text-muted-foreground">{saved} saved temporary matches · awaiting verified sign-in and review</p></div>
          <div className="flex items-center gap-2"><Label htmlFor="temporary-touch">Touch controls</Label><Switch id="temporary-touch" checked={touch} onCheckedChange={setTouch} /></div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modes.map(mode => <article key={mode.id} className="space-y-4 rounded-lg border border-border bg-card p-5">
            <div className="text-4xl" aria-hidden="true">{mode.emoji}</div><h3 className="text-lg font-semibold">{mode.label}</h3>
            <Button className="w-full" aria-label={`Play ${mode.label}`} onClick={() => {
              const now = new Date().toISOString();
              const next: TemporaryMatch = { id: crypto.randomUUID(), username: name, mode: mode.id, score: 0, kills: 0, deaths: 0, started_at: now, finished_at: now };
              try { saveTemporaryMatch(next); setMatch(next); } catch (error) { toast.error(error instanceof Error ? error.message : 'Cannot save temporary matches'); }
            }}><Play className="mr-2 h-4 w-4" />Play</Button>
          </article>)}
        </div>
      </>}
    </div>
  </div>;
}