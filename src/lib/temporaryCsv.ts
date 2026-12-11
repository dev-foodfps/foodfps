import { z } from 'zod';
import type { TemporaryMatch } from '@/lib/temporaryScores';

export const TEMP_CSV_FILES_KEY = 'foodfps_temporary_csv_files_v1';

const temporaryCsvFileSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  username: z.string().trim().min(1).max(32),
  filename: z.string().min(1).max(100),
  csv: z.string().max(2_000_000),
  match_count: z.number().int().min(0).max(500),
  total_score: z.number().int().min(0).max(50_000_000),
  updated_at: z.string().datetime(),
}).strict();

export type TemporaryCsvFile = z.infer<typeof temporaryCsvFileSchema>;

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

function utcDay(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error('Invalid report date');
  return date.toISOString().slice(0, 10);
}

function validateDay(date: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || utcDay(date) !== date) throw new Error('Invalid CSV date');
}

export function temporaryPlayerCsvFilename(date: string, username: string): string {
  validateDay(date);
  const parsedName = z.string().trim().min(1).max(32).parse(username);
  return `${date}-tempmode-${parsedName}.csv`;
}

export function temporaryCsvPath(date: string, username: string): string {
  temporaryPlayerCsvFilename(date, username);
  return `/${date}-tempmode-${encodeURIComponent(username)}.csv`;
}

export function parseTemporaryCsvPath(pathname: string): { date: string; username: string } | null {
  const match = /^\/(\d{4}-\d{2}-\d{2})-tempmode-(.+)\.csv$/.exec(pathname);
  if (!match) return null;
  try {
    const date = match[1];
    const username = decodeURIComponent(match[2]);
    temporaryPlayerCsvFilename(date, username);
    return { date, username };
  } catch {
    return null;
  }
}

export function isTemporaryCsvPath(pathname: string): boolean {
  return parseTemporaryCsvPath(pathname) !== null;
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

/** Build one persistent CSV document for every UTC day and display name. */
export function buildTemporaryCsvFiles(matches: TemporaryMatch[], now = new Date()): TemporaryCsvFile[] {
  const grouped = new Map<string, { date: string; username: string; matches: TemporaryMatch[] }>();

  for (const match of matches) {
    if (match.report_ready === false) continue;
    const date = utcDay(match.finished_at);
    const key = JSON.stringify([date, match.username]);
    const group = grouped.get(key) ?? { date, username: match.username, matches: [] };
    group.matches.push(match);
    grouped.set(key, group);
  }

  return [...grouped.values()]
    .sort((left, right) => right.date.localeCompare(left.date) || left.username.localeCompare(right.username))
    .map(group => {
      const daily = [...group.matches].sort((left, right) =>
        left.finished_at.localeCompare(right.finished_at) || left.id.localeCompare(right.id),
      );
      return {
        date: group.date,
        username: group.username,
        filename: temporaryPlayerCsvFilename(group.date, group.username),
        csv: temporaryMatchesCsv(daily),
        match_count: daily.length,
        total_score: daily.reduce((total, match) => total + match.score, 0),
        updated_at: now.toISOString(),
      };
    });
}

export function readTemporaryCsvFiles(
  storage: Pick<Storage, 'getItem'> = localStorage,
): TemporaryCsvFile[] {
  try {
    return z.array(temporaryCsvFileSchema).max(1000).parse(JSON.parse(storage.getItem(TEMP_CSV_FILES_KEY) || '[]'));
  } catch {
    return [];
  }
}

export function saveTemporaryCsvFiles(
  matches: TemporaryMatch[],
  storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage,
  now = new Date(),
): TemporaryCsvFile[] {
  const files = buildTemporaryCsvFiles(matches, now);
  storage.setItem(TEMP_CSV_FILES_KEY, JSON.stringify(files));
  return files;
}

export function getTemporaryCsvFile(
  date: string,
  username: string,
  storage: Pick<Storage, 'getItem'> = localStorage,
): TemporaryCsvFile | null {
  return readTemporaryCsvFiles(storage).find(file => file.date === date && file.username === username) ?? null;
}
