import { CalendarCheck, Flame, Play, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TEMP_MODE_DETAILS, TEMP_MODES, type TemporaryMatch, type TemporaryMode } from '@/lib/temporaryScores';
import { temporaryDailyStatus, temporaryLeaderboard, temporaryPlayerStats, temporaryRecentMatches } from '@/lib/temporaryStats';

/** Device-local stats, daily challenge and leaderboard; reads only matches saved in this browser. */
export function TemporaryStats({ matches, username, onPlay }: { matches: TemporaryMatch[]; username: string; onPlay: (mode: TemporaryMode) => void }) {
  const stats = temporaryPlayerStats(matches, username);
  const daily = temporaryDailyStatus(matches, username, TEMP_MODES);
  const leaderboard = temporaryLeaderboard(matches, 5);
  const recent = temporaryRecentMatches(matches, username, 5);
  const numbers: [string, string][] = [
    ['Matches', stats.matches.toLocaleString()], ['Score', stats.score.toLocaleString()],
    ['Kills', stats.kills.toLocaleString()], ['Deaths', stats.deaths.toLocaleString()],
    ['K/D', stats.kd.toLocaleString()], ['Best match', stats.bestMode ? `${stats.bestScore.toLocaleString()} · ${TEMP_MODE_DETAILS[stats.bestMode].label}` : '—'],
    ['Modes played', `${stats.modesPlayed} of ${TEMP_MODES.length}`],
  ];

  return <section aria-labelledby="temporary-stats-heading" className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/40 bg-card p-4">
      <div className="flex min-w-0 items-start gap-3"><CalendarCheck className="mt-1 h-5 w-5 shrink-0 text-primary" /><div>
        <h2 className="text-lg font-semibold">Daily challenge · {TEMP_MODE_DETAILS[daily.mode].label}</h2>
        <p className="text-sm text-muted-foreground">{daily.done ? 'Completed today.' : 'Finish one match in this mode today (UTC).'} New mode every day, no connection needed.</p>
        <p className="mt-1 flex items-center gap-1 text-sm font-medium tabular-nums"><Flame className="h-4 w-4 text-primary" />{daily.streak} day streak</p>
      </div></div>
      <Button aria-label="Play daily challenge" onClick={() => onPlay(daily.mode)}><Play className="mr-2 h-4 w-4" />{daily.done ? 'Play again' : 'Play'}</Button>
    </div>
    <div>
      <h2 id="temporary-stats-heading" className="text-lg font-semibold">Your stats on this device</h2>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {numbers.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words text-lg font-semibold tabular-nums">{value}</dd></div>)}
      </dl>
    </div>
    <details className="rounded-lg border border-border bg-card p-4">
      <summary className="cursor-pointer text-sm font-medium">Device leaderboard and recent matches</summary>
      <div className="mt-4 grid gap-6 sm:grid-cols-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold"><Trophy className="h-4 w-4 text-primary" />Top players on this device</h3>
          {leaderboard.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No finished matches saved yet.</p> : <ol className="mt-2 space-y-1">
            {leaderboard.map((row, index) => <li key={row.username} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 break-all">{index + 1}. {row.username}{row.username === username ? ' (you)' : ''}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{row.score.toLocaleString()} · {row.matches} match{row.matches === 1 ? '' : 'es'}</span>
            </li>)}
          </ol>}
        </div>
        <div>
          <h3 className="text-sm font-semibold">Your recent matches</h3>
          {recent.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No finished matches saved yet.</p> : <ul className="mt-2 space-y-1">
            {recent.map(item => <li key={item.id} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0">{TEMP_MODE_DETAILS[item.mode].label}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{item.score.toLocaleString()} score · {item.kills} K / {item.deaths} D</span>
            </li>)}
          </ul>}
        </div>
      </div>
    </details>
  </section>;
}
