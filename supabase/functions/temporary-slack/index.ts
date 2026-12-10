import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { temporarySlackMessage } from '../_shared/temporarySlack.ts';

const modes = [
  'solo', 'boss', 'ranked', 'payload', 'sniper', 'tag', 'bounty', 'demolition', 'medic',
  'youvsme', 'school', 'survival', 'zombie', 'arena', 'infection', 'ctf', 'koth', 'gungame',
  'vip', 'lms', 'dodgeball', 'basketball', 'blitz', 'juggernaut', 'stealth', 'mirror',
  'lowgrav', 'chaos', 'headhunter', 'vampire', 'frostbite', 'titan', 'quickplay', 'freezetag',
  'battleroyale', 'openworld', 'tournament', 'survivalnight', 'potions', 'shooter1',
] as const;
const matchSchema = z.object({
  id: z.string().uuid(),
  username: z.string().trim().min(1).max(32),
  mode: z.enum(modes),
  score: z.number().int().min(0).max(100000),
  kills: z.number().int().min(0).max(10000),
  deaths: z.number().int().min(0).max(10000),
  started_at: z.string().datetime(),
  finished_at: z.string().datetime(),
  reported_at: z.undefined().optional(),
}).strict().refine(match => Date.parse(match.finished_at) >= Date.parse(match.started_at), 'Invalid match dates');
const bodySchema = z.object({ action: z.literal('report'), match: matchSchema }).strict();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

// Best-effort protection for this intentionally unauthenticated outage reporter.
// Persistent match IDs on the caller and this instance cache prevent ordinary retries duplicating posts.
const recentMatches = new Map<string, number>();
const recentRequests = new Map<string, number[]>();
const rememberMatch = (id: string) => {
  recentMatches.set(id, Date.now());
  if (recentMatches.size > 5000) {
    const oldest = [...recentMatches.entries()].sort((a, b) => a[1] - b[1])[0];
    if (oldest) recentMatches.delete(oldest[0]);
  }
};
const rateLimited = (ip: string) => {
  const cutoff = Date.now() - 60_000;
  const requests = (recentRequests.get(ip) || []).filter(time => time >= cutoff);
  if (requests.length >= 12) return true;
  requests.push(Date.now());
  recentRequests.set(ip, requests);
  return false;
};

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Invalid temporary match' }, 400);
    const match = parsed.data.match;
    if (recentMatches.has(match.id)) return json({ ok: true, duplicate: true });
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    if (rateLimited(ip)) return json({ error: 'Too many reports. Wait one minute and retry.' }, 429);

    const lovableKey = Deno.env.get('LOVABLE_API_KEY');
    const slackKey = Deno.env.get('SLACK_API_KEY');
    if (!lovableKey || !slackKey) return json({ error: 'Slack reporting is not configured' }, 503);
    const response = await fetch('https://connector-gateway.lovable.dev/slack/api/chat.postMessage', {
      method: 'POST',
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        'X-Connection-Api-Key': slackKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ channel: 'C0B3UERF4CX', text: temporarySlackMessage(match) }),
    });
    const body = await response.text();
    let result: { ok?: boolean; error?: string } = {};
    try { result = JSON.parse(body); } catch { /* Provider error is returned below. */ }
    if (!response.ok || !result.ok) {
      console.error(`Temporary Slack report failed [${response.status}]: ${body.slice(0, 500)}`);
      return json({ error: `Slack report failed (${response.status}): ${result.error || body.slice(0, 160)}` }, 502);
    }
    rememberMatch(match.id);
    return json({ ok: true, id: match.id });
  } catch (error) {
    console.error('temporary-slack error:', error);
    return json({ error: error instanceof Error ? error.message : 'Slack report failed' }, 500);
  }
});
