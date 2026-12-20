import { supabase } from '@/integrations/supabase/client';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { markTemporaryMatchReported, pendingTemporaryMatches, type TemporaryMatch } from '@/lib/temporaryScores';

export async function reportTemporaryMatch(match: TemporaryMatch): Promise<void> {
  const { data, error } = await supabase.functions.invoke('temporary-slack', {
    body: { action: 'report', match: {
      id: match.id, username: match.username, mode: match.mode, score: match.score,
      kills: match.kills, deaths: match.deaths, started_at: match.started_at, finished_at: match.finished_at,
    } },
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const details = await error.context.json().catch(() => null);
      throw new Error(details?.error || 'Slack report was not accepted');
    }
    throw new Error('Slack is unreachable. This report will stay on the device and retry.');
  }
  if (!data?.ok) throw new Error(data?.error || 'Slack report was not accepted');
  markTemporaryMatchReported(match.id);
}

let flushPromise: Promise<{ sent: number; pending: number; error?: string | undefined }> | null = null;

export function flushTemporarySlackReports(limit = 10) {
  if (flushPromise) return flushPromise;
  flushPromise = (async () => {
    let sent = 0;
    let error: string | undefined;
    const pending = pendingTemporaryMatches().slice(0, Math.max(1, Math.min(50, limit)));
    for (const match of pending) {
      try {
        await reportTemporaryMatch(match);
        sent += 1;
      } catch (cause) {
        error = cause instanceof Error ? cause.message : 'Slack report failed';
        break;
      }
    }
    return { sent, pending: pendingTemporaryMatches().length, error };
  })().finally(() => { flushPromise = null; });
  return flushPromise;
}
