import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Eye } from "lucide-react";
import { isProtectedImpersonationTarget } from "../../../supabase/functions/_shared/impersonationPolicy";

/** Owner Panel tab: signs the owner in as another player (server checks admin/owner rank). */
export const ImpersonationPanel = () => {
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);

  const impersonate = async () => {
    const target = username.trim();
    if (!target) { toast.error("Enter a username"); return; }
    if (isProtectedImpersonationTarget(target)) { toast.error("The ADMIN account cannot be impersonated"); return; }
    if (!window.confirm(`Sign in as ${target}? You will be signed out of your own account.`)) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-impersonate", { body: { targetUsername: target } });
      if (error || !data?.token_hash) { toast.error(data?.error || "Impersonation failed"); return; }
      const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: "magiclink" });
      if (otpError) { toast.error("Could not sign in as that player"); return; }
      localStorage.setItem("admin_impersonating", "true");
      localStorage.setItem("admin_impersonating_username", data.username || target);
      toast.success(`Now signed in as ${data.username || target}`);
      window.location.href = "/";
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4 space-y-3 max-w-md">
      <div className="flex items-center gap-2 font-bold"><Eye className="w-4 h-4" />Impersonate Player</div>
      <p className="text-xs text-muted-foreground">Sign in as a player to see exactly what they see. A red banner lets you stop and log out.</p>
      <div>
        <Label htmlFor="imp-user">Username</Label>
        <Input id="imp-user" value={username} onChange={e => setUsername(e.target.value)} onKeyDown={e => e.key === "Enter" && impersonate()} />
      </div>
      <Button variant="destructive" onClick={impersonate} disabled={busy}>{busy ? "Signing in..." : "Impersonate"}</Button>
    </div>
  );
};
