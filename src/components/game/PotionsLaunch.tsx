import { useEffect, useState } from "react";
import { useLocation } from "@/lib/router-compat";
import { FlaskConical, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { OPEN_POTIONS_EVENT, POTIONS_LAUNCH_ID, POTIONS_LAUNCH_KEY, shouldShowPotionsLaunch } from "@/lib/potionsLaunch";

// One-time "Potions are out!" announcement for signed-in players on the lobby.
export function PotionsLaunch() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const maybeShow = (signedIn: boolean) => {
      if (!signedIn) { setOpen(false); return; }
      try { if (!shouldShowPotionsLaunch(localStorage.getItem(POTIONS_LAUNCH_KEY))) return; } catch { return; }
      setOpen(true);
    };
    supabase.auth.getSession().then(({ data }) => maybeShow(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => maybeShow(!!session));
    return () => sub.subscription.unsubscribe();
  }, []);

  const dismiss = () => {
    setOpen(false);
    try { localStorage.setItem(POTIONS_LAUNCH_KEY, POTIONS_LAUNCH_ID); } catch { /* still dismiss */ }
  };

  if (pathname !== "/") return null;

  return (
    <Dialog open={open} onOpenChange={next => { if (!next) dismiss(); }}>
      <DialogContent className="potions-announcement w-[calc(100%-2rem)] max-w-xl overflow-hidden p-0">
        <div className="px-8 pb-8 pt-12 text-center sm:px-12 sm:pb-10">
          <p className="mb-4 inline-block rounded-full bg-primary px-4 py-1 text-sm font-black uppercase text-primary-foreground">New · Out now!</p>
          <div className="mb-6 flex items-end justify-center gap-5" aria-hidden="true">
            <FlaskConical className="potions-invisibility h-20 w-20 -rotate-12" strokeWidth={1.3} />
            <FlaskConical className="potions-strength h-28 w-28" strokeWidth={1.3} />
            <FlaskConical className="potions-regeneration h-20 w-20 rotate-12" strokeWidth={1.3} />
          </div>
          <DialogTitle className="text-5xl font-black sm:text-6xl">POTIONS ARE OUT!</DialogTitle>
          <DialogDescription className="mt-5 text-base text-foreground sm:text-lg">
            Everyone can play now. Collect materials in any mode, craft potions, and drink them mid-match.
          </DialogDescription>
          <p className="mt-3 text-sm font-semibold">
            <span className="potions-invisibility">Invisibility</span> · <span className="potions-strength">Strength</span> · <span className="potions-regeneration">Regeneration</span>
          </p>
          <Button size="lg" className="mt-6 gap-2 text-lg font-bold" onClick={() => { dismiss(); window.dispatchEvent(new Event(OPEN_POTIONS_EVENT)); }}>
            <Play className="h-5 w-5" />Try Potions now
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
