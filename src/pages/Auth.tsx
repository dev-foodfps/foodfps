import { isDesktop } from "@/desktop/links";
import { useState, useEffect } from "react";
import { useNavigate } from "@/lib/router-compat";
import { useServerFn } from "@tanstack/react-start";
import { verifyRecaptcha } from "@/lib/verifyRecaptcha.functions";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { toUserErrorMessage } from "@/lib/errorMessage";
import { isRetryableAuthError, RETRYABLE_AUTH_MESSAGE, withAuthRetry, withTimeout } from "@/lib/authErrors";
import { GraduationCap, User, KeyRound } from "lucide-react";
import { ForgotPasswordModal } from "@/components/game/ForgotPasswordModal";
import { AuthEventBanner } from "@/components/AuthEventBanner";
import { useAuth } from "@/hooks/useAuth";
import { useAuthOutage } from "@/hooks/useAuthOutage";


const RECAPTCHA_SITE_KEY = "6LfO4tUsAAAAAJMxr8foxpvQ4lLi9T063kQIZxvf";
const CAPTCHA_ATTEMPT_KEY = "foodfps_auth_attempts";
const CAPTCHA_WINDOW_MS = 60_000;
const CAPTCHA_THRESHOLD = 3;

const getAuthReturnTo = (): string => {
  const requestedPath = new URLSearchParams(window.location.search).get("redirect");
  if (!requestedPath || !requestedPath.startsWith("/") || requestedPath.startsWith("//")) return "/";

  try {
    const target = new URL(requestedPath, window.location.origin);
    if (target.origin !== window.location.origin) return "/";
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/";
  }
};

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void;
      execute: (siteKey: string, opts: { action: string }) => Promise<string>;
    };
  }
}

export const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [classCode, setClassCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [authMode, setAuthMode] = useState<"regular" | "class">("regular");
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const navigate = useNavigate();
  const postAuthPath = returnTo ?? "/";
  const verifyCaptcha = useServerFn(verifyRecaptcha);
  const { session, loading: sessionLoading } = useAuth();
  const outage = useAuthOutage();
  const signInPaused = outage.data?.temporary === true;
  const checkSignIn = async () => {
    const latest = await outage.refetch();
    if (latest.error || !latest.data) {
      toast.error("Cannot check sign-in status. Please try again shortly.");
      return false;
    }
    if (latest.data.temporary) {
      toast.error("Sign-in is temporarily unavailable while our team fixes the issue.");
      return false;
    }
    return true;
  };

  useEffect(() => {
    setReturnTo(getAuthReturnTo());
  }, []);

  useEffect(() => {
    if (!sessionLoading && session && returnTo !== null) {
      navigate(returnTo, { replace: true });
    }
  }, [session, sessionLoading, navigate, returnTo]);

  const getRecentAttempts = () => {
    const now = Date.now();
    const attempts = JSON.parse(localStorage.getItem(CAPTCHA_ATTEMPT_KEY) || "[]") as number[];
    return attempts.filter((timestamp) => now - timestamp < CAPTCHA_WINDOW_MS);
  };

  const recordAuthAttempt = () => {
    const attempts = [...getRecentAttempts(), Date.now()];
    localStorage.setItem(CAPTCHA_ATTEMPT_KEY, JSON.stringify(attempts));
    return attempts.length;
  };

  const clearAuthAttempts = () => localStorage.removeItem(CAPTCHA_ATTEMPT_KEY);

  const loadCaptchaScript = () =>
    new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-recaptcha="true"]');
      if (existing) {
        if (window.grecaptcha) resolve();
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("reCAPTCHA failed to load")), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = `https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`;
      script.async = true;
      script.defer = true;
      script.dataset["recaptcha"] = "true";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("reCAPTCHA failed to load"));
      document.head.appendChild(script);
    });

  const getCaptchaToken = async (action: string): Promise<string> => {
    if (!window.grecaptcha) return "";
    return new Promise((resolve) => {
      window.grecaptcha!.ready(async () => {
        try {
          const token = await window.grecaptcha!.execute(RECAPTCHA_SITE_KEY, { action });
          resolve(token || "");
        } catch (err) {
          console.error("reCAPTCHA execute failed", err);
          resolve("");
        }
      });
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();


    if (!(await checkSignIn())) return;
    const effectiveUsername = username.trim().toLowerCase();

    if (!effectiveUsername || !password || password.length < 6) {
      toast.error("Username and password (min 6 chars) required");
      return;
    }

    const shouldVerifyCaptcha = recordAuthAttempt() > CAPTCHA_THRESHOLD;

    if (shouldVerifyCaptcha) {
      try {
        await loadCaptchaScript();
      } catch {
        toast.error("Please wait a minute before trying again.");
        return;
      }

      const captchaToken = await getCaptchaToken(isLogin ? "login" : "signup");
      if (!captchaToken) {
        toast.error("Please wait a minute before trying again.");
        return;
      }

      try {
        const verifyData = await verifyCaptcha({
          data: { token: captchaToken, action: isLogin ? "login" : "signup" },
        });
        if (!verifyData.success) {
          toast.error("Please wait a minute before trying again.");
          return;
        }
      } catch {
        toast.error("Please wait a minute before trying again.");
        return;
      }
    }

    setLoading(true);
    try {
      if (isLogin) {
        const email = `${effectiveUsername}@foodfps.game`;
        const { error } = await withAuthRetry(async () => {
          const result = await withTimeout(supabase.auth.signInWithPassword({ email, password }), 8000, "Login");
          if (result.error && isRetryableAuthError(result.error)) throw result.error;
          return result;
        });
        if (error) throw error;
        clearAuthAttempts();
        toast.success("Welcome back!");
        navigate(postAuthPath);
      } else {
        const email = `${effectiveUsername}@foodfps.game`;
        const { error } = await withAuthRetry(async () => {
          const result = await withTimeout(
            supabase.auth.signUp({
              email,
              password,
              options: {
                data: { username: effectiveUsername },
                emailRedirectTo: `${window.location.origin}${postAuthPath}`,
              },
            }),
            8000,
            "Signup",
          );
          if (result.error && isRetryableAuthError(result.error)) throw result.error;
          return result;
        });
        if (error) throw error;
        clearAuthAttempts();

        toast.success("Account created! Logging you in...");
        navigate(postAuthPath);
      }
    } catch (error: any) {
      toast.error(
        isRetryableAuthError(error) ? RETRYABLE_AUTH_MESSAGE : toUserErrorMessage(error, "Authentication failed"),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClassJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await checkSignIn())) return;
    if (!username.trim()) {
      toast.error("Please enter a username");
      return;
    }
    if (!classCode.trim() || classCode.length !== 6) {
      toast.error("Please enter a valid 6-character class code");
      return;
    }

    setLoading(true);
    try {
      if (password.length < 6) throw new Error("Enter your own account password (minimum 6 characters)");
      const email = `${username.trim().toLowerCase()}@foodfps.game`;
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw new Error("Sign in with your regular account, or create one in the Regular tab first");
      const { data, error: joinError } = await supabase.rpc("join_class", { _code: classCode });
      if (joinError) { await supabase.auth.signOut(); throw joinError; }
      localStorage.setItem("isClassMode", "true");
      localStorage.setItem("classCode", classCode.toUpperCase());
      toast.success(`Joined ${(data as { name: string }).name}! School Mode only.`);
      navigate(postAuthPath);
    } catch (error: any) {
      console.error("Class join error:", error);
      toast.error(isRetryableAuthError(error) ? RETRYABLE_AUTH_MESSAGE : toUserErrorMessage(error, "Failed to join class"));
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: "google" | "apple" | "microsoft") => {
    if (!(await checkSignIn())) return;
    setLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: `${window.location.origin}${postAuthPath}`,
      });
      if (result.error) {
        toast.error(isRetryableAuthError(result.error) ? RETRYABLE_AUTH_MESSAGE : "Sign-in failed. Please try again.");
        return;
      }
      if (result.redirected) return;
      navigate(postAuthPath);
    } catch (error) {
      toast.error(isRetryableAuthError(error) ? RETRYABLE_AUTH_MESSAGE : "Sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-6 p-4">
      <AuthEventBanner />
      {signInPaused && <section role="alert" className="w-full max-w-md space-y-3 border border-border bg-card p-4">
        <h2 className="font-semibold">Temporary play is on</h2>
        <p className="text-sm text-muted-foreground">Normal sign-in is paused. Play every mode locally with all weapons and no multiplayer.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => window.location.assign('/temporary')}>Play Temporary mode</Button>
          <Button variant="outline" onClick={() => void outage.refetch()} disabled={outage.isFetching}>Check sign-in status</Button>
        </div>
      </section>}
      <Card className="w-full max-w-md p-8 bg-card border-border">
        <div className="text-center space-y-2 mb-6">
          <h1 className="text-4xl font-bold bg-gradient-primary bg-clip-text text-transparent">Food FPS</h1>
          <p className="text-muted-foreground">
            {authMode === "regular" ? (isLogin ? "Welcome back!" : "Create your account") : "Join your class"}
          </p>
        </div>

        <Tabs value={authMode} onValueChange={(v) => setAuthMode(v as "regular" | "class")} className="mb-6">
          <TabsList className="w-full">
            <TabsTrigger value="regular" className="flex-1 gap-2">
              <User className="w-4 h-4" />
              Regular
            </TabsTrigger>
            <TabsTrigger value="class" className="flex-1 gap-2">
              <GraduationCap className="w-4 h-4" />
              Join Class
            </TabsTrigger>
          </TabsList>

          <TabsContent value="regular" className="mt-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm text-muted-foreground">Username</label>
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  className="bg-input border-border"
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm text-muted-foreground">Password</label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="bg-input border-border"
                  disabled={loading}
                  minLength={6}
                />
              </div>

              <Button type="submit" variant="gaming" className="w-full" disabled={loading || signInPaused || outage.isPending}>
                {loading ? "Please wait..." : isLogin ? "Login" : "Sign Up"}
              </Button>
            </form>

            <div className="mt-4 space-y-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <div className="h-px flex-1 bg-border" />or continue with<div className="h-px flex-1 bg-border" />
              </div>
              {(isDesktop() ? [] : (["google", "apple", "microsoft"] as const)).map((p) => (
                <Button
                  key={p}
                  type="button"
                  variant="outline"
                  className="w-full capitalize"
                  disabled={loading || signInPaused || outage.isPending}
                  onClick={() => handleOAuth(p)}
                >
                  Continue with {p === "google" ? "Google" : p === "apple" ? "Apple" : "Microsoft"}
                </Button>
              ))}
            </div>

            <div className="mt-4 text-center space-y-2">
              <button
                onClick={() => setIsLogin(!isLogin)}
                className="text-sm text-primary hover:underline block w-full"
                disabled={loading}
              >
                {isLogin ? "Don't have an account? Sign up" : "Already have an account? Login"}
              </button>
              {isLogin && (
                <button
                  onClick={() => setForgotPasswordOpen(true)}
                  className="text-sm text-muted-foreground hover:text-primary hover:underline flex items-center justify-center gap-1 w-full"
                  disabled={loading}
                >
                  <KeyRound className="w-3 h-3" />
                  Forgot Password?
                </button>
              )}
            </div>
          </TabsContent>

          <TabsContent value="class" className="mt-4">
            <form onSubmit={handleClassJoin} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm text-muted-foreground">Your Name</label>
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your name"
                  className="bg-input border-border"
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm text-muted-foreground">Class Code</label>
                <Input
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value.toUpperCase())}
                  placeholder="Enter 6-character code"
                  className="bg-input border-border font-mono text-lg tracking-widest text-center"
                  disabled={loading}
                  maxLength={6}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm text-muted-foreground">Your Account Password</label>
                <Input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your account password" minLength={6} required disabled={loading} />
              </div>

              <div className="p-3 bg-secondary/50 rounded-lg text-sm text-muted-foreground">
                <GraduationCap className="w-4 h-4 inline mr-2" />
                Class members can only play School Mode with elemental powers.
              </div>

              <Button type="submit" variant="gaming" className="w-full" disabled={loading || signInPaused || outage.isPending}>
                {loading ? "Joining..." : "Join Class"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>

        <p className="text-center text-sm text-muted-foreground">
          Made by{" "}
          <a href="https://victories.games" target="_blank" rel="noreferrer" className="text-primary hover:underline">
            victories
          </a>
          .
        </p>
      </Card>

      <ForgotPasswordModal open={forgotPasswordOpen} onOpenChange={setForgotPasswordOpen} />
    </div>
  );
};
