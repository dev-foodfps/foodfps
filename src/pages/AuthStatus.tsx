import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { AuthOutageControls } from '@/components/game/AuthOutageControls';
import { authOutageRequest } from '@/hooks/useAuthOutage';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';

export default function AuthStatus() {
  const queries = useQueryClient();
  const [password, setPassword] = useState('');
  const [verifiedPassword, setVerifiedPassword] = useState<string>();
  const [loading, setLoading] = useState(false);
  return <div className="min-h-screen bg-background p-6 flex items-center justify-center">
    <div className="w-full max-w-md space-y-6">
      <h1 className="text-2xl font-bold">FoodFPS sign-in status</h1>
      {verifiedPassword ? <><AuthOutageControls password={verifiedPassword} /><Button variant="outline" onClick={() => setVerifiedPassword(undefined)}>Lock</Button></> :
        <form className="space-y-4" onSubmit={async e => {
          e.preventDefault(); setLoading(true);
          try {
            const status = await authOutageRequest({ action: 'control', password });
            queries.setQueryData(['auth-outage'], status);
            setVerifiedPassword(password); setPassword('');
          }
          catch (error) { toast.error(error instanceof Error ? error.message : 'Access denied'); }
          finally { setLoading(false); }
        }}>
          <label htmlFor="status-password" className="text-sm">Status password</label>
          <Input id="status-password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required maxLength={256} disabled={loading} />
          <Button type="submit" disabled={loading}>{loading ? 'Checking…' : 'Unlock'}</Button>
        </form>}
    </div>
  </div>;
}