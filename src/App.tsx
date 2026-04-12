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
import DbReader from "./pages/DbReader";
import { BanCheck } from "./components/BanCheck";
import { SEOHead, StructuredData } from "./components/SEOHead";
import { toast } from "sonner";
import { installConsoleTools } from "./utils/consoleTools";

declare global {
  interface Window {
    admin?: any;
    hacks?: any;
    info?: any;
    yunusishereadmin?: any;
  }
}

const queryClient = new QueryClient();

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
              <Route path="/dbreader" element={<DbReader />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </BanCheck>
      </GlobalErrorHandler>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
