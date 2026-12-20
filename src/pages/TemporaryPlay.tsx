import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Play, Search, Shuffle, Star, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { TemporaryGame } from '@/features/temporary/TemporaryGame';
import { readTemporaryMatches, saveTemporaryMatch, TEMP_MODE_DETAILS, TEMP_MODES, TEMP_NAME_KEY, type TemporaryMatch, type TemporaryMode } from '@/lib/temporaryScores';
import { readTemporaryCsvFiles, saveTemporaryCsvFiles } from '@/lib/temporaryCsv';
import { TemporaryReports } from '@/features/temporary/TemporaryReports';
import { TemporaryStats } from '@/features/temporary/TemporaryStats';
import { readTemporaryFavorites, temporaryModeBests, toggleTemporaryFavorite } from '@/lib/temporaryStats';
import { modeScore } from '@/lib/modeScore';
import { toast } from 'sonner';

const modeDetails: Record<TemporaryMode, { label: string; description: string; isNew?: boolean }> = TEMP_MODE_DETAILS;

export default function TemporaryPlay() {
  const [name, setName] = useState(() => { try { return sessionStorage.getItem(TEMP_NAME_KEY) || ''; } catch { return ''; } });
  const [entered, setEntered] = useState(false);
  const [modeQuery, setModeQuery] = useState('');
  const [favorites, setFavorites] = useState<TemporaryMode[]>(() => readTemporaryFavorites(TEMP_MODES));
  const [favoritesOnly, setFavoritesOnly] = useState(false);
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
    if (current) {
      const previousBest = temporaryModeBests(readTemporaryMatches().filter(saved => saved.id !== current.id), current.username)[current.mode];
      persist({ ...current, finished_at: new Date().toISOString(), report_ready: true });
      if (!lastError.current) {
        const best = current.score > 0 && current.score > (previousBest?.best ?? 0);
        toast.success(`${TEMP_MODE_DETAILS[current.mode].label} saved · ${current.score.toLocaleString()} score${best ? ' · New personal best' : ''}`);
      }
    }
    saveTemporaryCsvFiles(readTemporaryMatches());
    matchRef.current = null;
    setMatch(null);
    refreshQueue();
  }, [persist, refreshQueue]);

  const matches = readTemporaryMatches();
  const finished = matches.filter(match => match.report_ready !== false).length;
  const reports = readTemporaryCsvFiles();
  const bests = temporaryModeBests(matches, name);
  const search = modeQuery.trim().toLowerCase();
  const visibleModes = TEMP_MODES.filter(mode => (!favoritesOnly || favorites.includes(mode)) && `${modeDetails[mode].label} ${modeDetails[mode].description}`.toLowerCase().includes(search));
  const toggleFavorite = (mode: TemporaryMode) => {
    try { setFavorites(toggleTemporaryFavorite(mode, TEMP_MODES)); }
    catch { toast.error('Cannot save favorites on this device'); }
  };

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
        <TemporaryStats matches={matches} username={name} onPlay={start} />
        <TemporaryReports files={reports} />
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Game modes <span className="text-sm font-normal text-muted-foreground tabular-nums">{visibleModes.length} of {TEMP_MODES.length}</span></h2><div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search game modes" placeholder="Search game modes" className="pl-9" value={modeQuery} onChange={event => setModeQuery(event.target.value)} /></div></div>
        <div className="flex flex-wrap gap-2">
          <Button variant={favoritesOnly ? 'default' : 'outline'} size="sm" aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly(only => !only)}><Star className="mr-2 h-4 w-4" />Favorites only ({favorites.length})</Button>
          <Button variant="outline" size="sm" disabled={visibleModes.length === 0} onClick={() => start(visibleModes[Math.floor(Math.random() * visibleModes.length)]!)}><Shuffle className="mr-2 h-4 w-4" />Play a random mode</Button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleModes.map(mode => {
            const { label, description, isNew } = modeDetails[mode];
            const favorite = favorites.includes(mode);
            const best = bests[mode];
            return <article key={mode} className="flex flex-col justify-between space-y-4 rounded-lg border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><h3 className="text-lg font-semibold">{label}{isNew && <span className="ml-2 rounded-full bg-primary px-2 py-0.5 align-middle text-xs font-semibold text-primary-foreground">New</span>}</h3><p className="text-sm text-muted-foreground">{description}</p>
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">{best ? `Best ${best.best.toLocaleString()} · played ${best.plays}` : 'Not played yet'}</p></div>
                <Button variant="ghost" size="icon" className="shrink-0" aria-pressed={favorite} aria-label={favorite ? `Remove ${label} from favorites` : `Add ${label} to favorites`} onClick={() => toggleFavorite(mode)}><Star className={favorite ? 'h-5 w-5 fill-primary text-primary' : 'h-5 w-5 text-muted-foreground'} /></Button>
              </div>
              <Button className="w-full" aria-label={`Play ${label}`} onClick={() => start(mode)}><Play className="mr-2 h-4 w-4" />Play</Button>
            </article>;
          })}
        </div>
        {visibleModes.length === 0 && <p className="text-sm text-muted-foreground">{favoritesOnly && !search ? 'No favorites yet. Tap the star on a game mode to add it.' : 'No game modes match your search.'}</p>}
      </>}
    </div>
  </div>;
}
