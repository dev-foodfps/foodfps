import { useState, useEffect } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const isRetryableAuthError = (error: unknown) => {
  if (!error || typeof error !== "object") return false;

  const maybeAuthError = error as {
    __isAuthError?: boolean;
    name?: string;
    status?: number;
  };

  return Boolean(
    maybeAuthError.__isAuthError &&
      (maybeAuthError.name === "AuthRetryableFetchError" || maybeAuthError.status === 503)
  );
};

export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        setLoading(false);
      }
    );

    supabase.auth
      .getSession()
      .then(({ data: { session: nextSession } }) => {
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
      })
      .catch((error) => {
      codex/fix-loading-screen-issue-i29rhk
        if (!isRetryableAuthError(error)) {
          console.error("Failed to load auth session:", error);
        }
      
 codex/fix-loading-screen-issue-uv3k3j
        if (!isRetryableAuthError(error)) {
          console.error("Failed to load auth session:", error);
        }
      
        console.error("Failed to load auth session:", error);
main
main
      })
      .finally(() => {
        setLoading(false);
      });

    return () => subscription.unsubscribe();
  }, []);

  const isGuest = () => {
    return !user && localStorage.getItem("play_as_guest") === "true";
  };

  return { user, session, loading, isGuest: isGuest() };
};
