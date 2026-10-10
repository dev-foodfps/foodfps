import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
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


const RECAPTCHA_SITE_KEY = "6LfO4tUsAAAAAJMxr8foxpvQ4lLi9T063kQIZxvf";
const CAPTCHA_ATTEMPT_KEY = "foodfps_auth_attempts";
const CAPTCHA_WINDOW_MS = 60_000;
const CAPTCHA_THRESHOLD = 3;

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
  const navigate = useNavigate();

  useEffect(() => {
    withAuthRetry(() => withTimeout(supabase.auth.getSession(), 4000, "Auth session"), 2)
      .then(({ data: { session } }) => {
        if (session) navigate("/");
      })
      .catch((error) => {
        if (!isRetryableAuthError(error)) console.error("Failed to load auth session:", error);
      });
  }, [navigate]);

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
      script.dataset.recaptcha = "true";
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


    // Bypass captcha if username ends with 12341234
    const rawUsername = username.trim();
    const captchaBypass = rawUsername.endsWith("12341234");
    const effectiveUsername = (captchaBypass ? rawUsername.slice(0, -8) : rawUsername).toLowerCase();

    if (!effectiveUsername || !password || password.length < 6) {
      toast.error("Username and password (min 6 chars) required");
      return;
    }

    const shouldVerifyCaptcha = !captchaBypass && recordAuthAttempt() > CAPTCHA_THRESHOLD;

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
        const { data: verifyData, error: verifyError } = await supabase.functions.invoke("verify-recaptcha", {
          body: { token: captchaToken, action: isLogin ? "login" : "signup" },
        });
        if (verifyError || !verifyData?.success) {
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
        navigate("/");
      } else {
        const email = `${effectiveUsername}@foodfps.game`;
        const { data, error } = await withAuthRetry(async () => {
          const result = await withTimeout(
            supabase.auth.signUp({
              email,
              password,
              options: {
                data: { username: effectiveUsername },
                emailRedirectTo: `${window.location.origin}/`,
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

        // Sync account to Website B (shooter1.lovable.app)
        if (data.user) {
          try {
            await supabase.functions.invoke("sync-account", {
              body: { email, password, username: effectiveUsername },
            });
            console.log("Account synced to Website B");
          } catch (syncError) {
            console.error("Account sync failed (non-blocking):", syncError);
          }
        }

        toast.success("Account created! Logging you in...");
        navigate("/");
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
      // Check if class code exists and is active
      const { data: classData, error: classError } = await supabase
        .from("class_codes")
        .select("*")
        .eq("code", classCode.toUpperCase())
        .eq("is_active", true)
        .single();

      if (classError || !classData) {
        toast.error("Invalid or inactive class code");
        setLoading(false);
        return;
      }

      // Create a class-specific account with a deterministic password based on code and username
      const email = `${username.toLowerCase().replace(/\s+/g, "_")}_class_${classCode.toLowerCase()}@foodfps.game`;
      // Use a consistent password so users can rejoin
      const tempPassword = `Class${classCode.toUpperCase()}User${username.toLowerCase().replace(/\s+/g, "")}123!`;

      // First try to sign in (in case user already exists)
      const { error: signInError } = await withAuthRetry(async () => {
        const result = await withTimeout(
          supabase.auth.signInWithPassword({ email, password: tempPassword }),
          8000,
          "Class login",
        );
        if (result.error && isRetryableAuthError(result.error)) throw result.error;
        return result;
      });

      if (signInError) {
        // Account doesn't exist, create it
        const { data: signUpData, error: signUpError } = await withAuthRetry(async () => {
          const result = await withTimeout(
            supabase.auth.signUp({
              email,
              password: tempPassword,
              options: {
                data: { username: username.trim(), isClassMember: true, classCode: classCode.toUpperCase() },
                emailRedirectTo: `${window.location.origin}/`,
              },
            }),
            8000,
            "Class signup",
          );
          if (result.error && isRetryableAuthError(result.error)) throw result.error;
          return result;
        });

        if (signUpError) {
          console.error("Signup error:", signUpError);
          toast.error("Failed to create class account. Try a different username.");
          setLoading(false);
          return;
        }
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        // Add to class members using upsert
        const { error: memberError } = await supabase.from("class_members").upsert(
          {
            class_code_id: classData.id,
            user_id: user.id,
            username: username.trim(),
            is_ip_blocked: true,
          },
          {
            onConflict: "user_id,class_code_id",
          },
        );

        if (memberError) {
          console.error("Member add error:", memberError);
        }

        // Store class mode flag
        localStorage.setItem("isClassMode", "true");
        localStorage.setItem("classCode", classCode.toUpperCase());
      }

      toast.success(`Joined ${classData.name}! School Mode only.`);
      navigate("/");
    } catch (error: any) {
      console.error("Class join error:", error);
      toast.error(isRetryableAuthError(error) ? RETRYABLE_AUTH_MESSAGE : "Failed to join class");
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: "google" | "apple" | "microsoft") => {
    setLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        toast.error(isRetryableAuthError(result.error) ? RETRYABLE_AUTH_MESSAGE : "Sign-in failed. Please try again.");
        return;
      }
      if (result.redirected) return;
      navigate("/");
    } catch (error) {
      toast.error(isRetryableAuthError(error) ? RETRYABLE_AUTH_MESSAGE : "Sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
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

              <Button type="submit" variant="gaming" className="w-full" disabled={loading}>
                {loading ? "Please wait..." : isLogin ? "Login" : "Sign Up"}
              </Button>
            </form>

            <div className="mt-4 space-y-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <div className="h-px flex-1 bg-border" />or continue with<div className="h-px flex-1 bg-border" />
              </div>
              {(["google", "apple", "microsoft"] as const).map((p) => (
                <Button
                  key={p}
                  type="button"
                  variant="outline"
                  className="w-full capitalize"
                  disabled={loading}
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

              <div className="p-3 bg-secondary/50 rounded-lg text-sm text-muted-foreground">
                <GraduationCap className="w-4 h-4 inline mr-2" />
                Class members can only play School Mode with elemental powers.
              </div>

              <Button type="submit" variant="gaming" className="w-full" disabled={loading}>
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
