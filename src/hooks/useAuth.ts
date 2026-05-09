import { useState, useEffect } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { isRetryableAuthError, withAuthRetry, withTimeout } from "@/lib/authErrors";

type AuthSnapshot = {
  user: User | null;
  session: Session | null;
  loading: boolean;
};

let authSnapshot: AuthSnapshot = { user: null, session: null, loading: true };
let authStarted = false;
const authListeners = new Set<(snapshot: AuthSnapshot) => void>();

const updateAuthSnapshot = (next: AuthSnapshot) => {
  authSnapshot = next;
  authListeners.forEach((listener) => listener(authSnapshot));
};

const startAuthOnce = () => {
  if (authStarted) return;
  authStarted = true;

  const { data: { subscription } } = supabase.auth.onAuthStateChange(
    (_event, nextSession) => {
      updateAuthSnapshot({
        session: nextSession,
        user: nextSession?.user ?? null,
        loading: false,
      });
    }
  );

  withAuthRetry(() => withTimeout(supabase.auth.getSession(), 3500, "Auth session"), 1)
    .then(({ data: { session: nextSession } }) => {
      updateAuthSnapshot({
        session: nextSession,
        user: nextSession?.user ?? null,
        loading: false,
      });
    })
    .catch((error) => {
      if (!isRetryableAuthError(error)) {
        console.error("Failed to load auth session:", error);
      }
      updateAuthSnapshot({ session: null, user: null, loading: false });
    });

  window.addEventListener("beforeunload", () => subscription.unsubscribe(), { once: true });
};

export const useAuth = () => {
  const [snapshot, setSnapshot] = useState<AuthSnapshot>(authSnapshot);

  useEffect(() => {
    startAuthOnce();
    const listener = (nextSnapshot: AuthSnapshot) => setSnapshot(nextSnapshot);
    authListeners.add(listener);
    setSnapshot(authSnapshot);
    return () => { authListeners.delete(listener); };
  }, []);

  const isGuest = () => {
    return !snapshot.user && localStorage.getItem("play_as_guest") === "true";
  };

  return { user: snapshot.user, session: snapshot.session, loading: snapshot.loading, isGuest: isGuest() };
};
