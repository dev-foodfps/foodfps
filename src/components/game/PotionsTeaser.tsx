import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useLocation } from "react-router-dom";
import { FlaskConical } from "lucide-react";
import { PotionsWatchButton } from "./PotionsWatchButton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { POTIONS_TEASER_URL, POTIONS_UPDATE_ID, potionsSeenKey, shouldShowPotionsAnnouncement } from "@/lib/potionsTeaser";

export function PotionsTeaser() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  // Show once per browser, and only to signed-in players.
  useEffect(() => {
    const maybeShow = (signedIn: boolean) => {
      if (!signedIn) { setOpen(false); return; }
      try {
        const key = potionsSeenKey(POTIONS_TEASER_URL);
        if (!shouldShowPotionsAnnouncement(localStorage.getItem(key))) return;
        localStorage.setItem(key, POTIONS_UPDATE_ID);
      } catch { return; }
      setOpen(true);
    };
    supabase.auth.getSession().then(({ data }) => maybeShow(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => maybeShow(!!session));
    return () => sub.subscription.unsubscribe();
  }, []);
  const [watching, setWatching] = useState(false);

  const dismiss = () => {
    setOpen(false);
    try {
      localStorage.setItem(potionsSeenKey(POTIONS_TEASER_URL), POTIONS_UPDATE_ID);
    } catch { /* Still dismiss when browser storage is unavailable. */ }
  };

  if (pathname !== "/") return null;

  return (
    <>
      <Dialog modal={false} open={open} onOpenChange={(next) => { if (!next && !watching) dismiss(); }}>
        <DialogContent className="potions-announcement w-[calc(100%-2rem)] max-w-xl overflow-hidden p-0">
          <div className="px-8 pb-8 pt-12 text-center sm:px-12 sm:pb-10">
            <p className="mb-6 text-xs font-bold uppercase text-primary">FoodFPS · Coming soon</p>
            <div className="potions-bottles mb-6 flex items-end justify-center gap-5" aria-hidden="true">
              <FlaskConical className="potions-invisibility h-20 w-20 -rotate-12" strokeWidth={1.3} />
              <FlaskConical className="potions-strength h-28 w-28" strokeWidth={1.3} />
              <FlaskConical className="potions-regeneration h-20 w-20 rotate-12" strokeWidth={1.3} />
            </div>
            <DialogTitle className="text-5xl font-black sm:text-6xl">Potions???</DialogTitle>
            <DialogDescription className="mt-5 text-base text-foreground sm:text-lg">watch our teaser you won’t regret it.</DialogDescription>
            <PotionsWatchButton onWatchingChange={(next) => { setWatching(next); if (!next) dismiss(); }} />
            <p className="mt-6 text-xs text-muted-foreground">Invisibility · Strength · Regeneration · More</p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}