import { useState } from 'react';
import { Download, FileSpreadsheet, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { deliverFile } from '@/lib/deviceDownloads';
import { temporaryCsvIndex, temporaryCsvPath, type TemporaryCsvFile } from '@/lib/temporaryCsv';
import { toast } from 'sonner';

export function TemporaryReports({ files }: { files: TemporaryCsvFile[] }) {
  const [query, setQuery] = useState('');
  const [day, setDay] = useState('');
  const visible = files.filter(file => (!day || file.date === day) && file.username.toLowerCase().includes(query.trim().toLowerCase()));
  const save = async (csv: string, filename: string) => {
    try { await deliverFile(new Blob([csv], { type: 'text/csv;charset=utf-8' }), filename); }
    catch { toast.error('Could not download this CSV. Please try again.'); }
  };

  return <section aria-labelledby="temporary-csv-heading" className="space-y-4 border-y border-border py-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3"><FileSpreadsheet className="mt-1 h-5 w-5 shrink-0 text-primary" /><div>
        <h2 id="temporary-csv-heading" className="text-lg font-semibold">Saved player reports</h2>
        <p className="text-sm text-muted-foreground">This browser only · UTC dates · manual review required</p>
      </div></div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm"><a href="/tempmode.csv">Open report index</a></Button>
        <Button variant="outline" size="sm" onClick={() => void save(temporaryCsvIndex(files), 'tempmode.csv')}><Download className="mr-2 h-4 w-4" />Save index CSV</Button>
      </div>
    </div>
    <dl className="grid grid-cols-3 gap-3 border-b border-border pb-4">
      <div><dt className="text-xs text-muted-foreground">Reports</dt><dd className="text-xl font-semibold tabular-nums">{files.length}</dd></div>
      <div><dt className="text-xs text-muted-foreground">Matches</dt><dd className="text-xl font-semibold tabular-nums">{files.reduce((sum, file) => sum + file.match_count, 0)}</dd></div>
      <div><dt className="text-xs text-muted-foreground">Total score</dt><dd className="break-words text-xl font-semibold tabular-nums">{files.reduce((sum, file) => sum + file.total_score, 0).toLocaleString()}</dd></div>
    </dl>
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-1 basis-48"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search report players" placeholder="Search players" className="pl-9" value={query} onChange={event => setQuery(event.target.value)} /></div>
      <Input className="w-auto max-w-full" aria-label="Report date (UTC)" type="date" value={day} onChange={event => setDay(event.target.value)} />
      {(query || day) && <Button variant="ghost" size="sm" onClick={() => { setQuery(''); setDay(''); }}>Clear filters</Button>}
    </div>
    <div className="max-h-96 space-y-2 overflow-y-auto">
      {visible.length === 0 ? <p className="py-3 text-sm text-muted-foreground">{files.length ? 'No reports match these filters.' : 'No finished matches saved yet.'}</p> : visible.map(file => <article key={`${file.date}-${file.username}`} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card p-3">
        <div className="min-w-0 flex-1 basis-56"><a className="break-all font-mono text-sm font-medium underline underline-offset-4" href={temporaryCsvPath(file.date, file.username)}>{file.filename}</a>
          <p className="text-xs text-muted-foreground">{file.match_count} match{file.match_count === 1 ? '' : 'es'} · {file.total_score.toLocaleString()} score</p>
          <p className="text-xs text-muted-foreground">Updated {file.updated_at.slice(0, 10)} · {file.updated_at.slice(11, 19)} UTC</p>
        </div>
        <Button variant="outline" size="sm" aria-label={`Save ${file.filename}`} onClick={() => void save(file.csv, file.filename)}><Download className="mr-2 h-4 w-4" />Save CSV</Button>
      </article>)}
    </div>
  </section>;
}