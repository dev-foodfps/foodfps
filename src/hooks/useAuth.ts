import { useState, useEffect } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { isRetryableAuthError, withAuthRetry, withTimeout } from "@/lib/authErrors";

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

    withAuthRetry(() => withTimeout(supabase.auth.getSession(), 4000, "Auth session"), 2)
      .then(({ data: { session: nextSession } }) => {
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
      })
      .catch((error) => {
        if (!isRetryableAuthError(error)) {
          console.error("Failed to load auth session:", error);
        }
        setSession(null);
        setUser(null);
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
