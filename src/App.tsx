import { useEffect } from "react";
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
import { BanCheck } from "./components/BanCheck";
import { SEOHead, StructuredData } from "./components/SEOHead";
import { toast } from "sonner";
import { supabase } from "./integrations/supabase/client";

declare global {
  interface Window {
    admin?: {
      debuglogin: (username: string) => Promise<void>;
    };
  }
}

const queryClient = new QueryClient();

// Global error handler component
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
    window.admin = {
      debuglogin: async (username: string) => {
        const trimmedUsername = username?.trim();
        if (!trimmedUsername) {
          console.error('Usage: admin.debuglogin("username")');
          return;
        }

        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData.session?.access_token;

        if (!accessToken) {
          console.error("You must be logged in as an admin/owner first.");
          return;
        }

        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-impersonate`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({ targetUsername: trimmedUsername }),
          }
        );

        const data = await response.json();

        if (!response.ok) {
          console.error(data.error || "Impersonation failed");
          return;
        }

        const { error: otpError } = await supabase.auth.verifyOtp({
          token_hash: data.token_hash,
          type: "magiclink",
        });

        if (otpError) {
          console.error("Failed to log in as user:", otpError.message);
          return;
        }

        localStorage.setItem("admin_impersonating", "true");
        localStorage.setItem("admin_impersonating_username", data.username);

        console.info(`Logged in as ${data.username}`);
        window.location.href = "/";
      },
    };

    return () => {
      delete window.admin;
    };
  }, []);

  return <>{children}</>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <GlobalErrorHandler>
        <Toaster />
        <Sonner />
        <BanCheck>
          <BrowserRouter>
            <SEOHead />
            <StructuredData />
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
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </BanCheck>
      </GlobalErrorHandler>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
