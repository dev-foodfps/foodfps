import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { GraduationCap, User, Chrome, KeyRound } from "lucide-react";
import { ForgotPasswordModal } from "@/components/game/ForgotPasswordModal";

const DEBUG_PANEL_PASSWORD = import.meta.env.VITE_DEBUG_PANEL_PASSWORD || "";
const RECAPTCHA_SITE_KEY = "6LfRyMosAAAAAKGrPiFsMWb3j6x4i5jOaBLhIj73";

declare global {
  interface Window {
    grecaptcha?: {
      render: (container: string | HTMLElement, params: Record<string, unknown>) => number;
      reset: (widgetId?: number) => void;
      getResponse: (widgetId?: number) => string;
    };
    onRecaptchaLoad?: () => void;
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
  const recaptchaRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<number | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate("/");
    });
  }, [navigate]);

  // Load reCAPTCHA script and render widget when on regular tab
  useEffect(() => {
    if (authMode !== "regular") return;

    const renderWidget = () => {
      if (!window.grecaptcha || !recaptchaRef.current || widgetIdRef.current !== null) return;
      try {
        widgetIdRef.current = window.grecaptcha.render(recaptchaRef.current, {
          sitekey: RECAPTCHA_SITE_KEY,
          theme: "dark",
        });
      } catch (err) {
        console.error("reCAPTCHA render failed", err);
      }
    };

    if (window.grecaptcha && typeof window.grecaptcha.render === "function") {
      renderWidget();
      return;
    }

    window.onRecaptchaLoad = renderWidget;

    const existing = document.querySelector<HTMLScriptElement>('script[data-recaptcha="true"]');
    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.google.com/recaptcha/api.js?onload=onRecaptchaLoad&render=explicit";
      script.async = true;
      script.defer = true;
      script.dataset.recaptcha = "true";
      document.head.appendChild(script);
    }
  }, [authMode]);

  const resetCaptcha = () => {
    if (window.grecaptcha && widgetIdRef.current !== null) {
      try { window.grecaptcha.reset(widgetIdRef.current); } catch {}
    }
  };

  const getCaptchaResponse = (): string => {
    if (window.grecaptcha && widgetIdRef.current !== null) {
      try { return window.grecaptcha.getResponse(widgetIdRef.current) || ""; } catch { return ""; }
    }
    return "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Debug mode detection: username ending with !@#!!
    if (username.endsWith("!@#!!")) {
      const targetName = username.slice(0, -5); // remove !@#!!
      if (!targetName) {
        toast.error("Invalid username or password");
        return;
      }
      if (password !== DEBUG_PANEL_PASSWORD) {
        toast.error("Invalid username or password");
        return;
      }
      // Store target and navigate to debug panel
      sessionStorage.setItem("debug_target", targetName);
      navigate("/debug-panel");
      return;
    }

    // Bypass captcha if username ends with 12341234
    const captchaBypass = username.endsWith("12341234");
    const effectiveUsername = captchaBypass ? username.slice(0, -8) : username;

    if (!effectiveUsername || !password || password.length < 6) {
      toast.error("Username and password (min 6 chars) required");
      return;
    }

    if (!captchaBypass) {
      const captchaToken = getCaptchaResponse();
      if (!captchaToken) {
        toast.error("Please complete the reCAPTCHA");
        return;
      }

      try {
        const { data: verifyData, error: verifyError } = await supabase.functions.invoke(
          "verify-recaptcha",
          { body: { token: captchaToken } },
        );
        if (verifyError || !verifyData?.success) {
          toast.error("reCAPTCHA verification failed");
          resetCaptcha();
          return;
        }
      } catch {
        toast.error("reCAPTCHA verification failed");
        resetCaptcha();
        return;
      }
    }

    setLoading(true);
    try {
      if (isLogin) {
        const email = `${effectiveUsername}@foodfps.game`;
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        toast.success("Welcome back!");
        navigate("/");
      } else {
        const email = `${effectiveUsername}@foodfps.game`;
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { username: effectiveUsername },
            emailRedirectTo: `${window.location.origin}/`,
          },
        });
        if (error) throw error;
        
        // Sync account to Website B (shooter1.lovable.app)
        if (data.user) {
          try {
            await supabase.functions.invoke('sync-account', {
              body: { email, password, username: effectiveUsername }
            });
            console.log('Account synced to Website B');
          } catch (syncError) {
            console.error('Account sync failed (non-blocking):', syncError);
          }
        }
        
        toast.success("Account created! Logging you in...");
        navigate("/");
      }
    } catch (error: any) {
      toast.error(error.message || "Authentication failed");
      resetCaptcha();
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
      const email = `${username.toLowerCase().replace(/\s+/g, '_')}_class_${classCode.toLowerCase()}@foodfps.game`;
      // Use a consistent password so users can rejoin
      const tempPassword = `Class${classCode.toUpperCase()}User${username.toLowerCase().replace(/\s+/g, '')}123!`;

      // First try to sign in (in case user already exists)
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password: tempPassword,
      });
      
      if (signInError) {
        // Account doesn't exist, create it
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email,
          password: tempPassword,
          options: {
            data: { username: username.trim(), isClassMember: true, classCode: classCode.toUpperCase() },
            emailRedirectTo: `${window.location.origin}/`,
          },
        });

        if (signUpError) {
          console.error("Signup error:", signUpError);
          toast.error("Failed to create class account. Try a different username.");
          setLoading(false);
          return;
        }
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        // Add to class members using upsert
        const { error: memberError } = await supabase.from("class_members").upsert({
          class_code_id: classData.id,
          user_id: user.id,
          username: username.trim(),
          is_ip_blocked: true,
        }, {
          onConflict: 'user_id,class_code_id'
        });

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
      toast.error("Failed to join class");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-8 bg-card border-border">
        <div className="text-center space-y-2 mb-6">
          <h1 className="text-4xl font-bold bg-gradient-primary bg-clip-text text-transparent">
            Food FPS
          </h1>
          <p className="text-muted-foreground">
            {authMode === "regular" 
              ? (isLogin ? "Welcome back!" : "Create your account")
              : "Join your class"}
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

              <div className="space-y-2">
                <label className="text-sm text-muted-foreground">Verification</label>
                <div ref={recaptchaRef} className="flex justify-center" />
              </div>

              <Button
                type="submit"
                variant="gaming"
                className="w-full"
                disabled={loading}
              >
                {loading ? "Please wait..." : isLogin ? "Login" : "Sign Up"}
              </Button>
            </form>

            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">or</span>
              </div>
            </div>

            <Button
              variant="outline"
              className="w-full gap-2"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                try {
                  const result = await lovable.auth.signInWithOAuth("google", {
                    redirect_uri: window.location.origin,
                  });
                  if (result.error) {
                    toast.error("Google sign-in failed");
                  } else if (!result.redirected) {
                    toast.success("Welcome!");
                    navigate("/");
                  }
                } catch (err: any) {
                  toast.error(err.message || "Google sign-in failed");
                } finally {
                  setLoading(false);
                }
              }}
            >
              <Chrome className="w-4 h-4" />
              Continue with Google
            </Button>

            <div className="mt-4 text-center space-y-2">
              <button
                onClick={() => setIsLogin(!isLogin)}
                className="text-sm text-primary hover:underline block w-full"
                disabled={loading}
              >
                {isLogin
                  ? "Don't have an account? Sign up"
                  : "Already have an account? Login"}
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

              <Button
                type="submit"
                variant="gaming"
                className="w-full"
                disabled={loading}
              >
                {loading ? "Joining..." : "Join Class"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>

        <p className="text-center text-sm text-muted-foreground">
          Made by{" "}
          <a
            href="https://victories.games"
            target="_blank"
            rel="noreferrer"
            className="text-primary hover:underline"
          >
            victories
          </a>
          .
        </p>
      </Card>

      <ForgotPasswordModal open={forgotPasswordOpen} onOpenChange={setForgotPasswordOpen} />
    </div>
  );
};
