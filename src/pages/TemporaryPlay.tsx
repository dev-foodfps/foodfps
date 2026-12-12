import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Play, Search, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { TemporaryGame } from '@/features/temporary/TemporaryGame';
import { readTemporaryMatches, saveTemporaryMatch, TEMP_MODES, TEMP_NAME_KEY, type TemporaryMatch, type TemporaryMode } from '@/lib/temporaryScores';
import { readTemporaryCsvFiles, saveTemporaryCsvFiles } from '@/lib/temporaryCsv';
import { TemporaryReports } from '@/features/temporary/TemporaryReports';
import { modeScore } from '@/lib/modeScore';
import { toast } from 'sonner';

const modeDetails: Record<TemporaryMode, { label: string; description: string }> = {
  solo: { label: 'Solo', description: 'Endless waves' }, boss: { label: 'Boss', description: 'Fight bosses' },
  ranked: { label: 'Ranked', description: '7 waves, local results' }, payload: { label: 'Payload', description: 'Escort cargo' },
  sniper: { label: 'Sniper Elite', description: 'Sniper challenges' }, tag: { label: 'Tag', description: "Don't be IT" },
  bounty: { label: 'Bounty', description: 'Hunt targets' }, demolition: { label: 'Demolition', description: 'Plant bombs' },
  medic: { label: 'Medic', description: 'Save allies' }, youvsme: { label: 'You vs Me', description: '1v1 AI duel' },
  school: { label: 'School', description: 'Elemental powers' }, survival: { label: 'Survival', description: 'Wave-based' },
  zombie: { label: 'Zombie', description: 'Horde mode' }, arena: { label: 'Arena', description: '25-kill win' },
  infection: { label: 'Infection', description: 'Survive infected' }, ctf: { label: 'Capture the Flag', description: 'Capture 3 flags' },
  koth: { label: 'King of the Hill', description: 'Hold the zone' }, gungame: { label: 'Gun Game', description: 'Cycle weapons' },
  vip: { label: 'Protect the VIP', description: 'Guard the VIP' }, lms: { label: 'Last Man Standing', description: 'No respawns' },
  dodgeball: { label: 'Dodgeball', description: 'Dodge and throw' }, basketball: { label: 'Basketball', description: 'Shoot hoops' },
  blitz: { label: 'Blitz Rush', description: 'Fast short bursts' }, juggernaut: { label: 'Juggernaut', description: 'Tank survival' },
  stealth: { label: 'Stealth Ops', description: 'Hard hits, low profile' }, mirror: { label: 'Mirror Match', description: 'Mirrored controls' },
  lowgrav: { label: 'Low Gravity', description: 'Floaty movement' }, chaos: { label: 'Chaos Lab', description: 'Unpredictable waves' },
  headhunter: { label: 'Headhunter', description: 'Precision bonus' }, vampire: { label: 'Vampire', description: 'Drain health on kills' },
  frostbite: { label: 'Frostbite', description: 'Slow enemies' }, titan: { label: 'Titan Arena', description: 'Big units, big hits' },
  quickplay: { label: 'Quick Play', description: 'Team vs team bots' }, freezetag: { label: 'Freeze Tag', description: 'Freeze enemies' },
  battleroyale: { label: 'Battle Royale', description: 'Last one alive vs bots' }, openworld: { label: 'Open World', description: 'Explore and discover' },
  tournament: { label: 'Tournament', description: 'Local 50-player FFA bots' }, survivalnight: { label: 'Survival Night', description: 'Darkness and waves' },
  potions: { label: 'Potions', description: '3× score and potion effects' }, shooter1: { label: 'Shooter1', description: 'Solo 3D, Hazard, Spectator' },
};

export default function TemporaryPlay() {
  const [name, setName] = useState(() => { try { return sessionStorage.getItem(TEMP_NAME_KEY) || ''; } catch { return ''; } });
  const [entered, setEntered] = useState(false);
  const [modeQuery, setModeQuery] = useState('');
  const [touch, setTouch] = useState(() => navigator.maxTouchPoints > 0);
  const [match, setMatch] = useState<TemporaryMatch | null>(null);
  const matchRef = useRef<TemporaryMatch | null>(null);
  const [, setQueueVersion] = useState(0);
  const lastError = useRef(false);
  const refreshQueue = useCallback(() => setQueueVersion(version => version + 1), []);

  useEffect(() => {
    saveTemporaryCsvFiles(readTemporaryMatches());
    refreshQueue();
  }, [refreshQueue]);

  const persist = useCallback((next: TemporaryMatch) => {
    matchRef.current = next;
    try {
      saveTemporaryMatch(next);
      lastError.current = false;
    } catch (error) {
      if (!lastError.current) toast.error(error instanceof Error ? error.message : 'Cannot save this report on the device');
      lastError.current = true;
    }
  }, []);

  const checkpoint = useCallback((rawScore: number, kills: number, deaths: number) => {
    const current = matchRef.current;
    if (!current) return;
    const score = current.mode === 'potions' ? modeScore(Math.max(0, Math.round(rawScore)), 'potions') : Math.max(0, Math.round(rawScore));
    persist({ ...current, score: Math.min(100000, score), kills: Math.min(10000, Math.max(0, Math.round(kills))), deaths: Math.min(10000, Math.max(0, Math.round(deaths))), finished_at: new Date().toISOString(), report_ready: false });
  }, [persist]);

  const start = (mode: TemporaryMode) => {
    const now = new Date().toISOString();
    const next: TemporaryMatch = { id: crypto.randomUUID(), username: name, mode, score: 0, kills: 0, deaths: 0, started_at: now, finished_at: now, report_ready: false };
    persist(next);
    setMatch(next);
  };

  const finish = useCallback(() => {
    const current = matchRef.current;
    if (current) persist({ ...current, finished_at: new Date().toISOString(), report_ready: true });
    saveTemporaryCsvFiles(readTemporaryMatches());
    matchRef.current = null;
    setMatch(null);
    refreshQueue();
  }, [persist, refreshQueue]);

  const matches = readTemporaryMatches();
  const finished = matches.filter(match => match.report_ready !== false).length;
  const reports = readTemporaryCsvFiles();

  return <div className="min-h-screen bg-background px-4 py-6 sm:px-6">
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div><h1 className="flex items-center gap-2 text-2xl font-bold"><WifiOff className="h-6 w-6 text-primary" />FoodFPS · Temporary play</h1><p className="text-sm text-muted-foreground">All weapons · local solo play · no multiplayer</p></div>
        <Button variant="outline" onClick={() => window.location.assign('/auth')}><ArrowLeft className="mr-2 h-4 w-4" />Normal sign-in</Button>
      </header>
      {!entered ? <form className="mx-auto max-w-md space-y-5 py-8" onSubmit={event => {
        event.preventDefault();
        const username = name.trim();
        if (!username || username.length > 32) return;
        try { sessionStorage.setItem(TEMP_NAME_KEY, username); } catch { /* Gameplay still works without session storage. */ }
        setName(username);
        setEntered(true);
      }}>
        <h2 className="text-xl font-semibold">Temporary sign in</h2>
        <Label htmlFor="temporary-username">Display name for daily CSV reports</Label>
        <Input id="temporary-username" value={name} onChange={event => setName(event.target.value)} maxLength={32} required autoComplete="off" />
        <p className="text-sm text-muted-foreground">No account is accessed. Download a daily CSV so staff can review and manually add its scores later.</p>
        <Button className="w-full" type="submit"><Play className="mr-2 h-4 w-4" />Enter temporary menu</Button>
      </form> : match ? <TemporaryGame key={match.id} mode={match.mode} username={name} touch={touch} onCheckpoint={checkpoint} onBack={finish} /> : <>
        <section className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-semibold">{name}</h2><Button variant="ghost" size="sm" onClick={() => setEntered(false)}>Change name</Button></div><p className="text-sm text-muted-foreground">{finished} finished match{finished === 1 ? '' : 'es'} on this device · scores are never changed automatically</p></div>
          <div className="flex items-center gap-2"><Label htmlFor="temporary-touch">Touch controls</Label><Switch id="temporary-touch" checked={touch} onCheckedChange={setTouch} /></div>
        </section>
        <TemporaryReports files={reports} />
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Game modes</h2><div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search game modes" placeholder="Search game modes" className="pl-9" value={modeQuery} onChange={event => setModeQuery(event.target.value)} /></div></div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TEMP_MODES.filter(mode => `${modeDetails[mode].label} ${modeDetails[mode].description}`.toLowerCase().includes(modeQuery.trim().toLowerCase())).map(mode => <article key={mode} className="flex flex-col justify-between space-y-4 rounded-lg border border-border bg-card p-5">
            <div><h3 className="text-lg font-semibold">{modeDetails[mode].label}</h3><p className="text-sm text-muted-foreground">{modeDetails[mode].description}</p></div>
            <Button className="w-full" aria-label={`Play ${modeDetails[mode].label}`} onClick={() => start(mode)}><Play className="mr-2 h-4 w-4" />Play</Button>
          </article>)}
        </div>
        {!TEMP_MODES.some(mode => `${modeDetails[mode].label} ${modeDetails[mode].description}`.toLowerCase().includes(modeQuery.trim().toLowerCase())) && <p className="text-sm text-muted-foreground">No game modes match your search.</p>}
      </>}
    </div>
  </div>;
}
