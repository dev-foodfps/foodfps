import { useEffect, useState } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import { Auth } from "./pages/Auth";
import About from "./pages/About";
import Rules from "./pages/Rules";
import NotFound from "./pages/NotFound";
import OwnerPage from "./pages/OwnerPage";
import Hacks from "./pages/Hacks";
import AdminAccountViewer from "./pages/AdminAccountViewer";
import AdminPasswordReset from "./pages/AdminPasswordReset";
import PrivateStuff from "./pages/PrivateStuff";
import CustomGamemodePage from "./pages/CustomGamemodePage";
import EncoderEdu from "./pages/EncoderEdu";
import Support from "./pages/Support";
import BetaTesting from "./pages/BetaTesting";
import DebugPanel from "./pages/DebugPanel";
import DbReader from "./pages/DbReader";
import SwiftUICode from "./pages/SwiftUICode";
import Wiki from "./pages/Wiki";
import { BanCheck } from "./components/BanCheck";
import { SEOHead, StructuredData } from "./components/SEOHead";
import { toast } from "sonner";
import { installConsoleTools } from "./utils/consoleTools";
import { supabase } from "./integrations/supabase/client";
import { useSessionRecording } from "./hooks/useSessionRecording";
import { useRemoteControl } from "./hooks/useRemoteControl";
import { useAuth } from "./hooks/useAuth";
import { RecoveryQuestionModal } from "./components/game/RecoveryQuestionModal";
import { useAltDetection } from "./hooks/useAltDetection";
import { initWeaponRegistry } from "./utils/weaponRegistry";

// Warm the weapon registry at module load so game modes see overrides on mount.
void initWeaponRegistry();

const SessionRecorder = () => {
  const { user } = useAuth();
  const metaUsername = (user?.user_metadata?.username as string | undefined) || null;
  const [profileUsername, setProfileUsername] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (metaUsername || !user?.id) {
      setProfileUsername(null);
      return;
    }
    // Fallback: pull username from profiles when it's missing in user_metadata
    // (older accounts, Google OAuth signups, etc.). Without this the session
    // recording hook short-circuits and nothing is ever saved.
    supabase
      .from("profiles")
      .select("username")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setProfileUsername(data?.username ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, metaUsername]);

  const username = metaUsername || profileUsername;
  useSessionRecording(user?.id || null, username);
  useRemoteControl(user?.id || null);
  useAltDetection(user?.id || null, username);
  return null;
};

const queryClient = new QueryClient();

const RecoveryQuestionCheck = () => {
  const { user } = useAuth();
  if (!user) return null;
  const username = user.user_metadata?.username || "unknown";
  return <RecoveryQuestionModal userId={user.id} username={username} />;
};

const GlobalErrorHandler = ({ children }: { children: React.ReactNode }) => {
  useEffect(() => {
    const handleRejection = (event: PromiseRejectionEvent) => {
      console.error("Unhandled rejection:", event.reason);
      toast.error("An error occurred. Please try again.");
      event.preventDefault();
    };

    const handleError = (event: ErrorEvent) => {
      console.error("Unhandled error:", event.error);
      event.preventDefault();
    };

    window.addEventListener("unhandledrejection", handleRejection);
    window.addEventListener("error", handleError);
    
    return () => {
      window.removeEventListener("unhandledrejection", handleRejection);
      window.removeEventListener("error", handleError);
    };
  }, []);

  useEffect(() => {
    const cleanup = installConsoleTools();
    return cleanup;
  }, []);

  useEffect(() => {
    let isOwner = false;
    let blocked = false;
    let devtoolsCheckTimer: number | null = null;

    const denyAndClose = () => {
      if (blocked || isOwner) return;
      blocked = true;
      alert("Access Denied");
      window.open("", "_self");
      window.close();
      window.location.replace("about:blank");
    };

    const loadRole = async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", auth.user.id)
        .eq("role", "owner")
        .maybeSingle();

      isOwner = Boolean(roles);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const triesToOpenDevtools =
        key === "f12" ||
        (event.ctrlKey && event.shiftKey && ["i", "j", "c"].includes(key)) ||
        (event.ctrlKey && key === "u");

      if (triesToOpenDevtools && !isOwner) {
        event.preventDefault();
        event.stopPropagation();
        denyAndClose();
      }
    };

    const onResize = () => {
      if (isOwner) return;
      const widthGap = window.outerWidth - window.innerWidth;
      const heightGap = window.outerHeight - window.innerHeight;
      if (widthGap > 160 || heightGap > 160) {
        denyAndClose();
      }
    };

    const startDevtoolsTimingCheck = () => {
      if (devtoolsCheckTimer !== null) {
        window.clearInterval(devtoolsCheckTimer);
      }

      devtoolsCheckTimer = window.setInterval(() => {
        if (isOwner || blocked) return;
        const started = performance.now();
        debugger;
        const elapsed = performance.now() - started;
        if (elapsed > 120) {
          denyAndClose();
        }
      }, 1000);
    };

    void loadRole();
    startDevtoolsTimingCheck();
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onResize);
    window.addEventListener("contextmenu", denyAndClose);

    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("contextmenu", denyAndClose);
      if (devtoolsCheckTimer !== null) {
        window.clearInterval(devtoolsCheckTimer);
      }
    };
  }, []);

  return <>{children}</>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <GlobalErrorHandler>
        <SessionRecorder />
        <RecoveryQuestionCheck />
        <Toaster />
        <Sonner />
        <BanCheck>
          <BrowserRouter>
            <SEOHead />
            <StructuredData />
            <div className="flex min-h-screen flex-col">
              <main className="flex-1">
                <Routes>
                  <Route path="/" element={<Index />} />
                  <Route path="/auth" element={<Auth />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/rules" element={<Rules />} />
                  <Route path="/ownerpage" element={<OwnerPage />} />
                  <Route path="/hacks" element={<Hacks />} />
                  <Route path="/userishackingorbanned" element={<AdminAccountViewer />} />
                  <Route path="/adminpasswordreset" element={<AdminPasswordReset />} />
                  <Route path="/privatestuffpasswordsandmore" element={<PrivateStuff />} />
                  <Route path="/custom/:slug" element={<CustomGamemodePage />} />
                  <Route path="/encoder.edu" element={<EncoderEdu />} />
                  <Route path="/support" element={<Support />} />
                  <Route path="/betatesting" element={<BetaTesting />} />
                  <Route path="/debug-panel" element={<DebugPanel />} />
                  <Route path="/dbreader" element={<DbReader />} />
                  <Route path="/swiftui" element={<SwiftUICode />} />
                  <Route path="/wiki" element={<Wiki />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </main>
              <footer className="border-t border-border/60 bg-background/95 px-4 py-3 text-center text-xs text-muted-foreground sm:text-sm">
                For support email{" "}
                <a className="font-medium text-foreground underline" href="mailto:support@foodfps.com">
                  support@foodfps.com
                </a>
              </footer>
            </div>
          </BrowserRouter>
        </BanCheck>
      </GlobalErrorHandler>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
