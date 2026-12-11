import type { TemporaryMatch } from '@/lib/temporaryScores';

export interface TemporaryDailyReport {
  date: string;
  filename: string;
  matches: TemporaryMatch[];
}

const CSV_HEADERS = [
  'match_id',
  'username',
  'mode',
  'score',
  'kills',
  'deaths',
  'started_at',
  'finished_at',
  'review_status',
] as const;

function utcDay(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error('Invalid report date');
  return date.toISOString().slice(0, 10);
}

export function temporaryCsvFilename(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid CSV date');
  return `${date}-tempmode.csv`;
}

/** Finished device-local matches are grouped by their UTC completion day. */
export function dailyTemporaryReports(matches: TemporaryMatch[], now = new Date()): TemporaryDailyReport[] {
  const grouped = new Map<string, TemporaryMatch[]>();
  grouped.set(utcDay(now), []);

  for (const match of matches) {
    if (match.report_ready === false) continue;
    const date = utcDay(match.finished_at);
    const daily = grouped.get(date) ?? [];
    daily.push(match);
    grouped.set(date, daily);
  }

  return [...grouped.entries()]
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([date, daily]) => ({
      date,
      filename: temporaryCsvFilename(date),
      matches: [...daily].sort((left, right) =>
        left.finished_at.localeCompare(right.finished_at) || left.id.localeCompare(right.id),
      ),
    }));
}

function csvCell(value: string | number): string {
  let text = String(value);
  // Prevent a display name from becoming a formula when staff open the CSV.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function temporaryMatchesCsv(matches: TemporaryMatch[]): string {
  const rows = matches
    .filter(match => match.report_ready !== false)
    .map(match => [
      match.id,
      match.username,
      match.mode,
      match.score,
      match.kills,
      match.deaths,
      match.started_at,
      match.finished_at,
      'unverified_manual_review',
    ].map(csvCell).join(','));

  return [CSV_HEADERS.map(csvCell).join(','), ...rows].join('\r\n') + '\r\n';
}
