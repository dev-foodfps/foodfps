import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { fastestGameServer, isGameServerId, type GameServerId } from "./gameServerRules";

// These are publishable keys, not the US_1 / US_2 secrets. External clients
// never receive main-account credentials or persist an auth session.
const EXTERNAL_SERVERS = {
  us1: { url: "https://xwjuwhziyexaspikpamf.supabase.co", key: "sb_publishable_YVVyBcn-I76BhVpnzm8haw_auf0_avV" },
  us2: { url: "https://gcavbkwdbkucobfcklpt.supabase.co", key: "sb_publishable_vlfXg0lKNmeQVD5js5Xseg_kswBQSOW" },
} as const;
const clients = new Map<GameServerId, SupabaseClient>();
const routes = new Map<string, Promise<MatchTransport>>();
let nearest: { at: number; promise: Promise<GameServerId> } | null = null;
export interface MatchTransport { client: SupabaseClient; serverId: GameServerId }

function clientFor(id: GameServerId): SupabaseClient {
  if (id === "main") return supabase;
  const existing = clients.get(id);
  if (existing) return existing;
  const config = EXTERNAL_SERVERS[id];
  const client = createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: `foodfps-transport-${id}` },
  });
  clients.set(id, client);
  return client;
}

async function probe(id: GameServerId): Promise<number[]> {
  const client = clientFor(id);
  const channel = client.channel(`foodfps-latency-${crypto.randomUUID()}`, { config: { broadcast: { ack: true } } });
  try {
    const connected = await new Promise<boolean>(resolve => {
      const timer = setTimeout(() => resolve(false), 4000);
      channel.subscribe(status => {
        if (status === "SUBSCRIBED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          clearTimeout(timer); resolve(status === "SUBSCRIBED");
        }
      });
    });
    if (!connected) return [];
    const samples: number[] = [];
    for (let i = 0; i < 3; i++) {
      const start = performance.now();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const result = await Promise.race([
        channel.send({ type: "broadcast", event: "ping", payload: { i } }),
        new Promise<string>(resolve => { timer = setTimeout(() => resolve("timeout"), 1500); }),
      ]);
      if (timer) clearTimeout(timer);
      if (result === "ok") samples.push(performance.now() - start);
    }
    return samples;
  } catch { return []; }
  finally { await client.removeChannel(channel); }
}

function nearestServer(): Promise<GameServerId> {
  if (nearest && Date.now() - nearest.at < 5 * 60_000) return nearest.promise;
  const promise = Promise.all((["main", "us1", "us2"] as const).map(async id => ({ id, samples: await probe(id) })))
    .then(fastestGameServer);
  nearest = { at: Date.now(), promise };
  return promise;
}

/** All joiners resolve the SAME pinned room route on main, even when their
 * own nearest server differs. Never silently fail over one player mid-match. */
export async function getMatchTransport(roomKey: string): Promise<MatchTransport> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Sign in to join a match");
  const cacheKey = `${session.user.id}:${roomKey}`;
  const cached = routes.get(cacheKey);
  if (cached) return cached;
  const promise = (async () => {
    const existing = await supabase.from("live_game_routes").select("server_id").eq("room_key", roomKey).maybeSingle();
    if (existing.error) throw new Error("Could not look up the match server");
    const preferred = isGameServerId(existing.data?.server_id) ? existing.data.server_id : await nearestServer();
    const { data, error } = await supabase.rpc("resolve_live_game_server", { _room_key: roomKey, _preferred_server: preferred });
    if (error || !isGameServerId(data)) throw new Error(error?.message ?? "Could not select a match server");
    return { client: clientFor(data), serverId: data };
  })();
  routes.set(cacheKey, promise);
  try { return await promise; }
  catch (error) { routes.delete(cacheKey); throw error; }
}