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
      inspectinternet: () => void;
    };
    yunusishereadmin?: {
      login: () => Promise<void>;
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
    let trafficInspectorEnabled = false;
    const originalFetch = window.fetch.bind(window);
    const originalXhrOpen = XMLHttpRequest.prototype.open;
    const originalXhrSend = XMLHttpRequest.prototype.send;
    const promptForAdminCredentials = () => {
      const adminUsername = window.prompt("Admin username:", "ADMINYUNUS")?.trim();
      if (!adminUsername) {
        console.error("Admin username is required.");
        return null;
      }

      const adminPassword = window.prompt("Admin password:")?.trim();
      if (!adminPassword) {
        console.error("Admin password is required.");
        return null;
      }

      return { adminUsername, adminPassword };
    };

    window.admin = {
      debuglogin: async (username: string) => {
        const trimmedUsername = username?.trim();
        if (!trimmedUsername) {
          console.error('Usage: admin.debuglogin("username")');
          return;
        }
        const credentials = promptForAdminCredentials();
        if (!credentials) return;

        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-impersonate`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              adminUsername: credentials.adminUsername,
              adminPassword: credentials.adminPassword,
              targetUsername: trimmedUsername,
            }),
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
      inspectinternet: () => {
        if (trafficInspectorEnabled) {
          console.info("inspectinternet is already enabled.");
          return;
        }
        trafficInspectorEnabled = true;

        window.fetch = async (...args) => {
          const [input, init] = args;
          const method = (init?.method || "GET").toUpperCase();
          const url = typeof input === "string" ? input : input.url;
          const startedAt = performance.now();
          try {
            const response = await originalFetch(...args);
            const elapsed = Math.round(performance.now() - startedAt);
            console.log("[inspectinternet][fetch]", { method, url, status: response.status, ok: response.ok, timeMs: elapsed });
            return response;
          } catch (error) {
            const elapsed = Math.round(performance.now() - startedAt);
            console.log("[inspectinternet][fetch][error]", { method, url, timeMs: elapsed, error });
            throw error;
          }
        };

        XMLHttpRequest.prototype.open = function (method: string, url: string | URL, ...rest: any[]) {
          (this as any).__inspectinternet = { method: String(method).toUpperCase(), url: String(url), startedAt: 0 };
          return originalXhrOpen.call(this, method, url as string, ...rest);
        };

        XMLHttpRequest.prototype.send = function (...args: any[]) {
          const meta = (this as any).__inspectinternet || {};
          meta.startedAt = performance.now();
          this.addEventListener("loadend", function () {
            const elapsed = Math.round(performance.now() - (meta.startedAt || performance.now()));
            console.log("[inspectinternet][xhr]", { method: meta.method || "GET", url: meta.url, status: this.status, ok: this.status >= 200 && this.status < 400, timeMs: elapsed });
          });
          return originalXhrSend.apply(this, args);
        };

        console.info("inspectinternet enabled: fetch/xhr traffic is now logged in this tab.");
      },
    };

    window.yunusishereadmin = {
      login: async () => {
        const credentials = promptForAdminCredentials();
        if (!credentials) return;

        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-impersonate`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              adminUsername: credentials.adminUsername,
              adminPassword: credentials.adminPassword,
              targetUsername: "ADMINYUNUS",
            }),
          }
        );

        const data = await response.json();
        if (!response.ok) {
          console.error(data.error || "Admin login failed");
          return;
        }

        const { error: otpError } = await supabase.auth.verifyOtp({
          token_hash: data.token_hash,
          type: "magiclink",
        });

        if (otpError) {
          console.error("Admin login failed:", otpError.message);
          return;
        }

        localStorage.removeItem("admin_impersonating");
        localStorage.removeItem("admin_impersonating_username");
        console.info("Logged in as ADMINYUNUS");
        window.location.href = "/";
      },
    };

    return () => {
      window.fetch = originalFetch;
      XMLHttpRequest.prototype.open = originalXhrOpen;
      XMLHttpRequest.prototype.send = originalXhrSend;
      delete window.admin;
      delete window.yunusishereadmin;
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
