import { useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useAuthOutage } from '@/hooks/useAuthOutage';
import { supabase } from '@/integrations/supabase/client';
import { readTemporaryMatches, removeSyncedMatches } from '@/lib/temporaryScores';
import { toast } from 'sonner';
export function TemporaryScoreSync() {
  const { user } = useAuth();
  const status = useAuthOutage();
  useEffect(() => {
    if (!user || status.data?.temporary !== false) return;
    let cancelled = false, busy = false;
    const sync = async () => {
      if (busy) return;
      busy = true;
      try {
        const queue = readTemporaryMatches();
        if (!queue.length) return;
        const { data: profile, error: profileError } = await supabase.from('profiles').select('username').eq('user_id', user.id).maybeSingle();
        if (cancelled || profileError || !profile?.username) return;
        const matches = queue.filter(m => m.username.toLowerCase() === profile.username.toLowerCase()).slice(0, 50);
        if (!matches.length) return;
        const { data, error } = await supabase.functions.invoke('temporary-scores', { body: { action: 'submit', matches } });
        if (error || !Array.isArray(data?.accepted_ids)) return;
        removeSyncedMatches(data.accepted_ids);
        if (!cancelled) toast.success('Temporary matches saved for score verification.');
      } finally { busy = false; }
    };
    void sync();
    const timer = window.setInterval(() => void sync(), 60000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [user?.id, status.data?.temporary]);
  return null;
}