import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { authOutageRequest, useAuthOutage } from '@/hooks/useAuthOutage';
import { useQueryClient } from '@tanstack/react-query';

export function AuthOutageControls({ password }: { password?: string }) {
  const queries = useQueryClient();
  const status = useAuthOutage();
  const [saving, setSaving] = useState(false);
  const change = async (enabled: boolean) => {
    setSaving(true);
    try {
      const next = await authOutageRequest({ action: 'control', password, enabled });
      queries.setQueryData(['auth-outage'], next);
      toast.success(enabled ? 'Temporary mode enabled' : 'Manual temporary mode disabled');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save setting'); }
    finally { setSaving(false); }
  };
  return <section className="space-y-5">
    <h2 className="text-xl font-semibold">Sign-in status</h2>
    <p className="text-muted-foreground" role="status">{status.isPending ? 'Checking…' : status.error ? 'Status unavailable' : status.data?.auth_down ? 'Sign-in service is down' : 'Sign-in service is available'}</p>
    <div className="flex items-center justify-between gap-4">
      <Label htmlFor="temporary-mode">Temporary mode</Label>
      <Switch id="temporary-mode" checked={status.data?.forced_temporary ?? false} disabled={saving || !status.data || Boolean(status.error)} onCheckedChange={change} />
    </div>
    {status.data?.temporary && <p className="text-sm text-muted-foreground">Normal sign-in is paused. Temporary play is available with all weapons and no multiplayer; finished scores go to Slack for manual review.</p>}
    <p className="text-sm text-muted-foreground">{status.data?.alert_sent ? 'Slack outage alert delivered to #general.' : 'No outage alert delivered for the current status.'}</p>
    <Button variant="outline" disabled={status.isFetching} onClick={() => void status.refetch()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
  </section>;
}