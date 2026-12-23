import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { FunctionsHttpError } from '@supabase/supabase-js';

export interface AuthOutageStatus {
  auth_down: boolean;
  forced_temporary: boolean;
  temporary: boolean;
  checked_at: string | null;
  alert_sent: boolean;
}

export async function authOutageRequest(body: { action: 'status' | 'control'; password?: string | undefined; enabled?: boolean | undefined }): Promise<AuthOutageStatus> {
  const { data, error } = await supabase.functions.invoke('auth-outage', { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const details = await error.context.json().catch(() => null);
      throw new Error(details?.error || 'Cannot check sign-in status');
    }
    throw new Error('Cannot check sign-in status. Check your connection and try again.');
  }
  if (!data || typeof data.temporary !== 'boolean') throw new Error('Cannot check sign-in status');
  return data;
}

export function useAuthOutage() {
  return useQuery({ queryKey: ['auth-outage'], queryFn: async () => {
    try {
      return await authOutageRequest({ action: 'status' });
    } catch {
      // The current outage must not make Temporary play depend on the unavailable status database.
      return { auth_down: true, forced_temporary: true, temporary: true, checked_at: null, alert_sent: false } satisfies AuthOutageStatus;
    }
  }, staleTime: 30_000, refetchInterval: 60_000, retry: false });
}