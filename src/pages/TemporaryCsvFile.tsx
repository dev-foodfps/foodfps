import { useState } from 'react';
import { ArrowLeft, Download, FileSpreadsheet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { deliverFile } from '@/lib/deviceDownloads';
import { getTemporaryCsvFile, parseTemporaryCsvPath, readTemporaryCsvFiles, saveTemporaryCsvFiles, temporaryCsvIndex } from '@/lib/temporaryCsv';
import { TemporaryReports } from '@/features/temporary/TemporaryReports';
import { readTemporaryMatches } from '@/lib/temporaryScores';
import { toast } from 'sonner';

export default function TemporaryCsvFilePage() {
  const isIndex = window.location.pathname === '/tempmode.csv';
  const [file] = useState(() => {
    saveTemporaryCsvFiles(readTemporaryMatches());
    const parsed = parseTemporaryCsvPath(window.location.pathname);
    if (!parsed) return null;
    return getTemporaryCsvFile(parsed.date, parsed.username);
  });
  const parsed = parseTemporaryCsvPath(window.location.pathname);

  const save = async () => {
    if (!file) return;
    await deliverFile(new Blob([file.csv], { type: 'text/csv;charset=utf-8' }), file.filename);
    toast.success(`${file.filename} saved`);
  };

  return <main className="min-h-screen bg-background px-4 py-6 text-foreground sm:px-6">
    <div className="mx-auto max-w-5xl space-y-5">
      <Button variant="outline" onClick={() => window.location.assign('/temporary')}><ArrowLeft className="mr-2 h-4 w-4" />Temporary play</Button>
      {isIndex ? <><h1 className="text-2xl font-semibold">Temporary mode · Report index</h1><TemporaryReports files={readTemporaryCsvFiles()} /><pre className="max-h-[45vh] overflow-auto rounded-md border border-border p-4 text-xs">{temporaryCsvIndex(readTemporaryCsvFiles())}</pre></> : !file || !parsed ? <section className="space-y-3 rounded-lg border border-border bg-card p-6">
        <h1 className="text-xl font-semibold">No saved CSV on this device</h1>
        <p className="text-sm text-muted-foreground">This browser has no finished Temporary matches for that player and UTC day.</p>
      </section> : <>
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-card p-5">
          <div className="flex min-w-0 items-start gap-3">
            <FileSpreadsheet className="mt-1 h-6 w-6 shrink-0 text-primary" />
            <div className="min-w-0"><h1 className="break-words font-mono text-lg font-semibold">{file.filename}</h1><p className="text-sm text-muted-foreground">{file.match_count} finished match{file.match_count === 1 ? '' : 'es'} · {file.total_score} total score · manual review required</p></div>
          </div>
          <Button onClick={() => void save()}><Download className="mr-2 h-4 w-4" />Save CSV to device</Button>
        </header>
        <pre className="max-h-[65vh] overflow-auto whitespace-pre-wrap break-all rounded-lg border border-border bg-card p-4 text-xs">{file.csv}</pre>
      </>}
    </div>
  </main>;
}
