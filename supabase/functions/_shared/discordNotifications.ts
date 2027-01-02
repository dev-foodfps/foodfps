export const DISCORD_NOTIFICATION_CHANNEL = '1586888642608103465';

export function notificationMessage(kind: 'auth-outage' | 'active-players', count?: number) {
  if (kind === 'active-players' && (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0)) {
    throw new Error('Active player count unavailable');
  }
  return {
    content: kind === 'auth-outage'
      ? 'FoodFPS sign-in is unavailable. Temporary mode is available while service recovers.'
      : `FoodFPS active players in the last 5 minutes: ${count}.`,
    allowed_mentions: { parse: [] },
  };
}

export async function sendDiscordNotification(
  message: ReturnType<typeof notificationMessage>,
  credentials: { lovableKey: string | undefined; discordKey: string | undefined },
  fetcher: typeof fetch = fetch,
) {
  if (!credentials.lovableKey || !credentials.discordKey) throw new Error('Discord notifications are not configured');
  const response = await fetcher(`https://connector-gateway.lovable.dev/discord/channels/${DISCORD_NOTIFICATION_CHANNEL}/messages`, {
    method: 'POST', signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: `Bearer ${credentials.lovableKey}`,
      'X-Connection-Api-Key': credentials.discordKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(message),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Discord notification failed [${response.status}]: ${body}`);
  }
  await response.body?.cancel();
}