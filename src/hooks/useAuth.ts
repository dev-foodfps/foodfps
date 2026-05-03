import { useState, useEffect } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const RETRYABLE_AUTH_STATUSES = new Set([502, 503, 504]);
const MAX_AUTH_SESSION_RETRIES = 3;
const AUTH_RETRY_DELAY_MS = 800;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isRetryableAuthError = (error: unknown) => {
  if (!error || typeof error !== "object") return false;

  const maybeAuthError = error as {
    __isAuthError?: boolean;
    name?: string;
    status?: number;
  };

  return Boolean(
    maybeAuthError.__isAuthError &&
      (maybeAuthError.name === "AuthRetryableFetchError" ||
        RETRYABLE_AUTH_STATUSES.has(maybeAuthError.status ?? -1))
  );
};

export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        setLoading(false);
      }
    );

    const loadSessionWithRetry = async () => {
      for (let attempt = 1; attempt <= MAX_AUTH_SESSION_RETRIES; attempt++) {
        try {
          const { data: { session: nextSession } } = await supabase.auth.getSession();

          if (!mounted) return;
          setSession(nextSession);
          setUser(nextSession?.user ?? null);
          return;
        } catch (error) {
          const shouldRetry = isRetryableAuthError(error) && attempt < MAX_AUTH_SESSION_RETRIES;

          if (!shouldRetry) {
            console.error("Failed to load auth session:", error);
            return;
          }

          await wait(AUTH_RETRY_DELAY_MS * attempt);
        }
      }
    };

    loadSessionWithRetry().finally(() => {
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const isGuest = () => {
    return !user && localStorage.getItem("play_as_guest") === "true";
  };

  return { user, session, loading, isGuest: isGuest() };
};
