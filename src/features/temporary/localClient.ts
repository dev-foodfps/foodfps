import type { supabase as mainClient } from '@/integrations/supabase/client';

// A local identity lets the copied game loops run while every account query stays empty.
// No method in this adapter performs network access or touches a real account.
const localUser = { id: '00000000-0000-0000-0000-000000000000', user_metadata: { username: 'Temporary' } };
const empty = { data: null, error: null, count: 0 };
export const temporaryStorage = { getItem: (_key: string): string | null => null, setItem: (_key: string, _value: string) => undefined };
const chain: unknown = new Proxy(() => undefined, {
  get: (_target, key) => key === 'then' ? Promise.resolve(empty).then.bind(Promise.resolve(empty)) : () => chain,
  apply: () => chain,
});
export const supabase = {
  auth: {
    getUser: async () => ({ data: { user: localUser }, error: null }),
    getSession: async () => ({ data: { session: { user: localUser } }, error: null }),
  },
  from: () => chain,
  rpc: async () => empty,
  channel: () => chain,
  functions: { invoke: async () => ({ data: null, error: new Error('Unavailable in Temporary mode') }) },
} as unknown as typeof mainClient;
