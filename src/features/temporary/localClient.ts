import type { supabase as mainClient } from '@/integrations/supabase/client';

// No account access or network calls from the copied solo game, even with a cached login.
const empty = { data: null, error: null, count: 0 };
export const temporaryStorage = { getItem: (_key: string): string | null => null, setItem: (_key: string, _value: string) => undefined };
const chain: unknown = new Proxy(() => undefined, {
  get: (_target, key) => key === 'then' ? Promise.resolve(empty).then.bind(Promise.resolve(empty)) : () => chain,
  apply: () => chain,
});
export const supabase = {
  auth: {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
  },
  from: () => chain, rpc: async () => empty, channel: () => chain,
} as unknown as typeof mainClient;