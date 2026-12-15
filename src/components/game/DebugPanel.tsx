import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Bug, X } from "lucide-react";
import { toast } from "sonner";
import { DEBUG_FLAG_LIST, clearDebugFlags, debugAccess, getDebugFlags, setDebugFlag, subscribeDebugFlags } from "@/lib/debugFlags";
import { isDebugPassword } from "@/lib/debugPassword";

/** Standalone Debug Panel: owners open directly; Beta Tester / Moderator / Teacher / Admin need the password. */
export const DebugPanel = ({ role }: { role: string }) => {
  const access = debugAccess(role);
  const [open, setOpen] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(false);
  const [flags, setFlags] = useState(getDebugFlags());

  useEffect(() => subscribeDebugFlags(() => setFlags(getDebugFlags())), []);
  // Losing the rank turns every overlay off.
  useEffect(() => { if (access === "none") { clearDebugFlags(); setOpen(false); setUnlocked(false); } }, [access]);

  if (access === "none") return null;
  const canUse = access === "open" || unlocked;

  const tryUnlock = async () => {
    if (checking) return;
    const entered = password;
    setPassword("");
    setChecking(true);
    let ok = false;
    try { ok = await isDebugPassword(entered); } catch { ok = false; }
    setChecking(false);
    if (ok) { setUnlocked(true); toast.success("Debug panel unlocked"); }
    else toast.error("Wrong password");
  };

  if (!open) {
    return (
      <button
        onClick={() => { if (document.pointerLockElement) document.exitPointerLock(); setOpen(true); }}
        className="fixed top-1/2 left-2 -translate-y-1/2 z-[70] rounded-lg border border-border bg-card/90 p-2 text-foreground shadow"
        title="Debug Panel"
        aria-label="Open Debug Panel"
      >
        <Bug className="h-5 w-5" />
      </button>
    );
  }

  return (
    <div className="fixed top-1/2 left-2 -translate-y-1/2 z-[70] w-80 max-h-[75vh] overflow-y-auto rounded-lg border border-border bg-card/95 p-3 text-card-foreground shadow-2xl">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold"><Bug className="h-4 w-4" />Debug Panel</div>
        <button onClick={() => setOpen(false)} aria-label="Close Debug Panel" className="rounded p-1 hover:bg-secondary"><X className="h-4 w-4" /></button>
      </div>
      {!canUse ? (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Enter the debug password.</p>
          <Input type="password" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === "Enter" && tryUnlock()} autoFocus />
          <Button className="w-full" onClick={tryUnlock} disabled={checking}>{checking ? "Checking..." : "Unlock"}</Button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-[11px] text-muted-foreground">Overlays show in Solo-style 2D modes. Only you see them.</p>
          {DEBUG_FLAG_LIST.map(f => (
            <div key={f.key} className="flex items-center justify-between gap-2">
              <div>
                <Label htmlFor={`dbg-${f.key}`} className="text-xs">{f.label}</Label>
                <p className="text-[10px] text-muted-foreground">{f.description}</p>
              </div>
              <Switch id={`dbg-${f.key}`} checked={!!flags[f.key]} onCheckedChange={v => setDebugFlag(f.key, v)} />
            </div>
          ))}
          <div className="flex gap-2 pt-1">
            <Button size="sm" variant="outline" className="flex-1" onClick={() => DEBUG_FLAG_LIST.forEach(f => setDebugFlag(f.key, true))}>All on</Button>
            <Button size="sm" variant="outline" className="flex-1" onClick={clearDebugFlags}>All off</Button>
          </div>
        </div>
      )}
    </div>
  );
};
