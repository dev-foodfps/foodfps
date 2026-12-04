import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'npm:zod@3';
import { authServiceHealthy, canControlOutage, requiresTemporaryMode } from '../_shared/authOutageRules.ts';

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('status') }).strict(),
  z.object({ action: z.literal('control'), password: z.string().min(1).max(256).optional(), enabled: z.boolean().optional() }).strict(),
]);
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Invalid request' }, 400);
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return json({ error: 'Status service unavailable' }, 503);
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    if (parsed.data.action === 'control') {
      const expected = Deno.env.get('AUTH_STATUS_PASSWORD');
      const provided = parsed.data.password;
      const digest = (s: string) => createHash('sha256').update(s, 'utf8').digest();
      const passwordVerified = Boolean(expected && provided && timingSafeEqual(digest(expected), digest(provided)));
      let owner = false;
      // A password-authenticated outage control works even when Auth itself is unavailable.
      if (!passwordVerified && !provided) {
        const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
        if (token) {
          const { data, error } = await db.auth.getUser(token);
          if (!error && data.user) {
            const role = await db.rpc('has_role', { _user_id: data.user.id, _role: 'owner' });
            owner = !role.error && role.data === true;
          }
        }
      }
      if (!canControlOutage(passwordVerified, owner)) return json({ error: 'Access denied' }, 403);
      if (typeof parsed.data.enabled === 'boolean') {
        const result = await db.from('auth_outage_status').update({ forced_temporary: parsed.data.enabled }).eq('id', true);
        if (result.error) throw new Error('Cannot save temporary-mode setting');
      }
    } else {
      // Global reservation prevents each visitor from probing or alerting independently.
      const claim = await db.rpc('claim_auth_health_probe');
      if (claim.error) throw new Error('Cannot check sign-in health');
      if (claim.data) {
        let healthy = false;
        try {
          const response = await fetch(`${url}/auth/v1/health`, { headers: { apikey: key }, signal: AbortSignal.timeout(5000) });
          healthy = authServiceHealthy(response.status);
          await response.body?.cancel();
        } catch { /* Confirm an outage only after two separate failed probes. */ }
        const complete = await db.rpc('complete_auth_health_probe', { _healthy: healthy });
        if (complete.error) throw new Error('Cannot save sign-in health');
      }
      const alert = await db.rpc('claim_auth_outage_alert');
      if (alert.error) throw new Error('Cannot check outage alert');
      if (alert.data) {
        const work = async () => {
          try {
            const apiKey = Deno.env.get('LOVABLE_API_KEY');
            const slackKey = Deno.env.get('SLACK_API_KEY');
            const base = Deno.env.get('CONNECTOR_GATEWAY_BASE_URL');
            if (!apiKey || !slackKey || !base) throw new Error('Slack alert is not configured');
            const response = await fetch(`${base.replace(/\/$/, '')}/slack/api/chat.postMessage`, {
              method: 'POST', signal: AbortSignal.timeout(10000),
              headers: { Authorization: `Bearer ${apiKey}`, 'X-Connection-Api-Key': slackKey, 'Content-Type': 'application/json' },
              body: JSON.stringify({ channel: 'C0B3UERF4CX', text: '<!everyone> alert auth is down' }),
            });
            const text = await response.text();
            if (!response.ok) throw new Error(`Slack [${response.status}]: ${text}`);
            const result = JSON.parse(text);
            if (!result.ok) throw new Error(`Slack [${response.status}]: ${result.error || 'request failed'}`);
            const saved = await db.from('auth_outage_status').update({ alert_sent: true }).eq('id', true).eq('auth_down', true);
            if (saved.error) throw new Error('Could not save Slack delivery status');
          } catch (error) { console.error('Auth outage alert failed', error instanceof Error ? error.message : 'Unknown error'); }
        };
        if (typeof EdgeRuntime !== 'undefined' && typeof EdgeRuntime.waitUntil === 'function') EdgeRuntime.waitUntil(work());
        else await work();
      }
    }
    const result = await db.from('auth_outage_status').select('auth_down,forced_temporary,checked_at,alert_sent').eq('id', true).single();
    if (result.error || !result.data) throw new Error('Sign-in status unavailable');
    return json({ ...result.data, temporary: requiresTemporaryMode(result.data) });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Status service unavailable' }, 503);
  }
});