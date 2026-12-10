import { useEffect } from 'react';
import { flushTemporarySlackReports } from '@/lib/temporarySlack';

/** Retries device-held Slack reports. It never reads an account or writes a main-server score. */
export function TemporaryScoreSync({ onUpdate }: { onUpdate?: () => void }) {
  useEffect(() => {
    let active = true;
    const sync = async () => {
      await flushTemporarySlackReports();
      if (active) onUpdate?.();
    };
    void sync();
    const timer = window.setInterval(() => void sync(), 30_000);
    const online = () => void sync();
    window.addEventListener('online', online);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('online', online);
    };
  }, [onUpdate]);
  return null;
}
