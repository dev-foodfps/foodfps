import { useEffect, useRef, useState, type ReactNode } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { toast } from "sonner";
import appCss from "../styles.css?url";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import TemporaryCsvFilePage from "@/pages/TemporaryCsvFile";
import { isTemporaryCsvPath } from "@/lib/temporaryCsv";
import { BanCheck } from "@/components/BanCheck";
import { SEOHead, StructuredData } from "@/components/SEOHead";
import { supabase } from "@/integrations/supabase/client";
import { useSessionRecording } from "@/hooks/useSessionRecording";
import { useRemoteControl } from "@/hooks/useRemoteControl";
import { useAuth } from "@/hooks/useAuth";
import { RecoveryQuestionModal } from "@/components/game/RecoveryQuestionModal";
import { useAltDetection } from "@/hooks/useAltDetection";
import { initWeaponRegistry } from "@/utils/weaponRegistry";
import {
  startListening as startToAllListening,
  stopListening as stopToAllListening,
} from "@/lib/toAllVoice";
import { PotionsLaunch } from "@/components/game/PotionsLaunch";
import { LiveTemporaryModeNotice, TemporaryModeNotice } from "@/components/TemporaryModeNotice";
import { HolidayEffects } from "@/components/HolidayEffects";
import { TrustpilotWidget } from "@/components/TrustpilotWidget";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { DesktopAboutButton, DesktopClient } from "@/desktop/DesktopClient";
import { isDesktop } from "@/desktop/links";
import { getRedeemCodeFromPath } from "@/lib/redeemCodePath";


function BrowserInstallBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isDesktop()) return;
    setVisible(localStorage.getItem("foodfps_install_banner_dismissed") !== "1");
  }, []);

  if (!visible || isDesktop()) return null;

  return (
    <aside
      role="region"
      aria-label="FoodFPS desktop app"
      className="fixed inset-x-0 top-0 z-[120] border-b border-primary/30 bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-950 px-3 py-2 text-white shadow-lg"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-2 text-center sm:justify-between">
        <p className="text-sm font-medium">
          Want a smoother experience? Install the FoodFPS desktop app for the desktop version and automatic updates.
        </p>
        <div className="flex shrink-0 items-center gap-3">
          <a
            href="https://github.com/dev-foodfps/foodfps/releases/latest/download/FoodFPS-Setup-x64.exe"
            className="rounded-md bg-white px-3 py-1.5 text-sm font-bold text-slate-950 transition hover:bg-blue-100"
          >
            Install FoodFPS
          </a>
          <button
            type="button"
            aria-label="Dismiss app installation banner"
            className="rounded px-2 py-1 text-lg leading-none text-white/80 hover:bg-white/10 hover:text-white"
            onClick={() => {
              localStorage.setItem("foodfps_install_banner_dismissed", "1");
              setVisible(false);
            }}
          >
            ×
          </button>
        </div>
      </div>
    </aside>
  );
}

const isTemporaryPath = (pathname: string) => pathname === "/temporary" || isTemporaryCsvPath(pathname);

// ported from App.tsx: warm the weapon registry at module load so game modes see overrides on mount.
if (typeof window !== "undefined" && !isTemporaryPath(window.location.pathname)) void initWeaponRegistry();

const SITE_TITLE = "Food FPS - Free Multiplayer Shooter Game | Play Now";
const SITE_DESCRIPTION =
  "Play Food FPS - the ultimate free browser-based multiplayer shooter! Battle friends, unlock 12+ weapons, customize skins, and compete on global leaderboards.";
const SOCIAL_IMAGE =
  "https://storage.googleapis.com/gpt-engineer-file-uploads/JVfrJefbC3blCqpROsS2XX5VPa12/social-images/social-1771299439049-ChatGPT_Image_Feb_16,_2026,_07_37_03_PM.webp";

const SessionRecorder = () => {
  const { user } = useAuth();
  const metaUsername = (user?.user_metadata?.["username"] as string | undefined) || null;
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
  useEffect(() => {
    if (!user?.id) return;
    void (supabase as any).rpc("claim_helper_weekly_reward").then(({ error }: { error: { message: string } | null }) => {
      if (error && !/Helper role required/i.test(error.message)) console.error("Helper weekly reward check failed:", error);
    });
  }, [user?.id]);

  useSessionRecording(user?.id || null, username);
  useRemoteControl(user?.id || null);
  useAltDetection(user?.id || null, username);
  // Every signed-in visitor listens to the "To All" voice channel.
  useEffect(() => {
    if (!user?.id || !username) return;
    startToAllListening(user.id, username);
    return () => stopToAllListening();
  }, [user?.id, username]);
  return null;
};

const removeLovableBadge = () => {
  const selectors = ['a[href*="lovable.dev"]', '[id*="lovable" i]', '[class*="lovable" i]', "[data-lovable-badge]"];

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

const RecoveryQuestionCheck = () => {
  const { user } = useAuth();
  if (!user) return null;
  const username = (user.user_metadata?.["username"] as string | undefined) || "unknown";
  return <RecoveryQuestionModal userId={user.id} username={username} />;
};

const GlobalErrorHandler = ({ children }: { children: ReactNode }) => {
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

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1.0" },
      { title: SITE_TITLE },
      { name: "title", content: SITE_TITLE },
      { name: "description", content: SITE_DESCRIPTION },
      {
        name: "keywords",
        content:
          "fps game, multiplayer shooter, free online game, browser shooter, food fps game, action game, top-down shooter",
      },
      { name: "author", content: "Food FPS" },
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" },
      { name: "language", content: "English" },
      { name: "revisit-after", content: "1 days" },
      { name: "theme-color", content: "#1a1a2e" },
      { name: "trustpilot-one-time-domain-verification-id", content: "e6e087ad-e6dc-4b02-b293-4f4ff9694825" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://foodfps.com/" },
      { property: "og:image", content: SOCIAL_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:site_name", content: "Food FPS" },
      { property: "og:locale", content: "en_US" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:url", content: "https://foodfps.com/" },
      { name: "twitter:image", content: SOCIAL_IMAGE },
      { name: "twitter:site", content: "@foodfps" },
      { property: "og:title", content: SITE_TITLE },
      { name: "twitter:title", content: SITE_TITLE },
      { property: "og:description", content: SITE_DESCRIPTION },
      { name: "twitter:description", content: SITE_DESCRIPTION },
      { name: "msvalidate.01", content: "7B1FF48BD1765CCF61F1320B124559F1" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      {
        rel: "apple-touch-icon",
        href: "https://storage.googleapis.com/gpt-engineer-file-uploads/JVfrJefbC3blCqpROsS2XX5VPa12/uploads/1769895945780-IMG_4176.JPG",
      },
      { rel: "canonical", href: "https://foodfps.com/" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "dns-prefetch", href: "https://dkehpwpvjblaaggfzhhx.supabase.co" },
    ],
    scripts: [
      { src: "https://widget.trustpilot.com/bootstrap/v5/tp.widget.bootstrap.min.js", defer: true },
      {
        children: `(function(c,l,a,r,i,t,y){
          c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
          t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i+"?ref=bwt";
          y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", "wed6ixgld4");`,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: RootErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <TrustpilotWidget />
        <Scripts />
      </body>
    </html>
  );
}

// The catch-all: Temporary report links (/tempmode.csv, /{date}-tempmode-{username}.csv) or the not-found page.
function NotFoundComponent() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  if (isTemporaryPath(pathname)) return <TemporaryCsvFilePage />;
  return <UnknownRouteNotFound pathname={pathname} />;
}

function UnknownRouteNotFound({ pathname }: { pathname: string }) {
  const { user, loading } = useAuth();
  const attemptedCode = useRef<string | null>(null);

  useEffect(() => {
    const code = getRedeemCodeFromPath(pathname);
    if (!code || loading || !user || attemptedCode.current === code) return;

    attemptedCode.current = code;
    void Promise.resolve(supabase
      .rpc("redeem_reward_code", { _code: code }))
      .then(({ data, error }) => {
        if (error) throw error;

        const reward = data as { reward_type: string; reward_value: number };
        toast.success(`Received ${reward.reward_value} ${reward.reward_type}!`);
        window.dispatchEvent(new Event("currency-updated"));
      })
      .catch((error: unknown) => {
        console.error("Error redeeming code from URL:", error);
        toast.error(
          "That code could not be redeemed. It may be invalid, expired, already used, or unavailable to your account.",
        );
      });
  }, [loading, pathname, user]);

  return <NotFound />;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // Temporary pages bypass every account-dependent wrapper so they work while the account service is down.
  const temporaryPath = isTemporaryPath(pathname);
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <GlobalErrorHandler>
          <LovableBadgeRemover />
          <BrowserInstallBanner />
          <HolidayEffects />
          {temporaryPath ? <TemporaryModeNotice /> : <LiveTemporaryModeNotice />}
          {!temporaryPath && (
            <>
              <SessionRecorder />
              <RecoveryQuestionCheck />
            </>
          )}
          <DesktopClient />
          <Toaster />
          <Sonner />
          {temporaryPath ? (
            <Outlet />
          ) : (
            <BanCheck>
              <SEOHead />
              <StructuredData />
              <div className="flex min-h-screen flex-col">
                <main className="flex-1">
                  <Outlet />
                  <PotionsLaunch />
                </main>
                <footer className="border-t border-border/60 bg-background/95 px-4 py-3 text-center text-xs text-muted-foreground sm:text-sm">
                  For support email{" "}
                  <a className="font-medium text-foreground underline" href="mailto:support@foodfps.com">
                    support@foodfps.com
                  </a>
                  <DesktopAboutButton />
                </footer>
              </div>
            </BanCheck>
          )}
        </GlobalErrorHandler>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

function RootErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="text-2xl font-bold text-foreground">This page didn't load</h1>
        <p className="text-muted-foreground">Something went wrong on our end. You can try again or head back home.</p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground"
            onClick={() => {
              router.invalidate();
              reset();
            }}
          >
            Try again
          </button>
          <a className="rounded-md border border-border px-4 py-2 font-medium text-foreground" href="/">
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}
