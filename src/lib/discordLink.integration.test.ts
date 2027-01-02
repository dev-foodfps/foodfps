import { describe, expect, it } from 'vitest';

// Public publishable configuration only; never use a service credential here.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

describe('Live Discord linking access', () => {
  it('denies direct public table reads', async () => {
    expect(typeof url).toBe('string');
    expect(typeof key).toBe('string');
    const response = await fetch(`${url}/rest/v1/link-account?select=username&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    expect([401, 403]).toContain(response.status);
  });
  it('requires a signed-in player to complete linking', async () => {
    const response = await fetch(`${url}/rest/v1/rpc/complete_discord_link`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ _discord_username: 'access_test', _foodfps_username: 'access_test' }),
    });
    expect([401, 403]).toContain(response.status);
  });
});