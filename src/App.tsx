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

const removeLovableBadge = () => {
  const selectors = [
    'a[href*="lovable.dev"]',
    '[id*="lovable" i]',
    '[class*="lovable" i]',
    '[data-lovable-badge]',
  ];

  document.querySelectorAll<HTMLElement>(selectors.join(",")).forEach((element) => {
    const searchableText = [
      element.textContent,
      element.getAttribute("aria-label"),
      element.getAttribute("title"),
      element instanceof HTMLAnchorElement ? element.href : null,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    if (searchableText.includes("lovable")) {
      element.remove();
    }
  });
};

const LovableBadgeRemover = () => {
  useEffect(() => {
    removeLovableBadge();

    const observer = new MutationObserver(removeLovableBadge);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, []);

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

  return <>{children}</>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <GlobalErrorHandler>
        <LovableBadgeRemover />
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
