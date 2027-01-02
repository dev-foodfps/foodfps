import { describe, expect, it, vi } from 'vitest';
import { DISCORD_NOTIFICATION_CHANNEL, notificationMessage, sendDiscordNotification } from '../../supabase/functions/_shared/discordNotifications';

describe('Discord notifications only', () => {
  it('sends only aggregate player counts and disables mentions', () => {
    expect(notificationMessage('active-players', 0)).toEqual({
      content: 'FoodFPS active players in the last 5 minutes: 0.', allowed_mentions: { parse: [] },
    });
    expect(notificationMessage('active-players', 1500).content).toContain('1500');
    for (const count of [-1, NaN, 1.5, undefined]) expect(() => notificationMessage('active-players', count)).toThrow();
  });
  it('reports outages without credentials or mass mentions', () => {
    expect(notificationMessage('auth-outage')).toEqual({
      content: 'FoodFPS sign-in is unavailable. Temporary mode is available while service recovers.',
      allowed_mentions: { parse: [] },
    });
  });
  it('uses the connected destination and does not fall back to the direct API', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
    await sendDiscordNotification(notificationMessage('active-players', 42), { lovableKey: 'test-key', discordKey: 'test-connection' }, fetcher);
    expect(fetcher).toHaveBeenCalledWith(`https://connector-gateway.lovable.dev/discord/channels/${DISCORD_NOTIFICATION_CHANNEL}/messages`, expect.objectContaining({
      method: 'POST', body: JSON.stringify(notificationMessage('active-players', 42)),
    }));
    fetcher.mockResolvedValue(new Response('missing permission', { status: 403 }));
    await expect(sendDiscordNotification(notificationMessage('auth-outage'), { lovableKey: 'test-key', discordKey: 'test-connection' }, fetcher)).rejects.toThrow('403');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('does not send without connector credentials', async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(sendDiscordNotification(notificationMessage('auth-outage'), { lovableKey: undefined, discordKey: undefined }, fetcher)).rejects.toThrow('not configured');
    expect(fetcher).not.toHaveBeenCalled();
  });
});