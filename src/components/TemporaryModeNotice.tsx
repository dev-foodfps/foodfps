import { HeartHandshake } from 'lucide-react';
import { useAuthOutage } from '@/hooks/useAuthOutage';

export function TemporaryModeNotice() {
  return <aside role="status" aria-label="Temporary mode announcement" className="border-b border-primary/30 bg-card px-4 py-3 text-foreground">
    <div className="mx-auto flex max-w-6xl items-start gap-3">
      <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-semibold">Sorry for the inconvenience, everyone.</p>
        <p className="text-sm font-medium text-primary">Est. fix date: December 25, 2026 (Christmas).</p>
        <p className="text-sm text-muted-foreground">Temporary mode is on while normal sign-in is unavailable. Thank you for your patience. Your Temporary match reports stay saved on this device for manual review.</p>
      </div>
    </div>
  </aside>;
}

export function LiveTemporaryModeNotice() {
  const outage = useAuthOutage();
  return outage.data?.temporary ? <TemporaryModeNotice /> : null;
}