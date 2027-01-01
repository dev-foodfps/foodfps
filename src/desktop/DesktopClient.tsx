import { useCallback, useEffect, useRef, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { openUrl } from "@tauri-apps/plugin-opener";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { externalUrl, isDesktop } from "./links";

type Status =
  | "idle"
  | "checking"
  | "current"
  | "downloading"
  | "ready"
  | "installing"
  | "error";
const OPEN_EVENT = "foodfps-about";
const TRIED_KEY = "foodfps_auto_install";

/** Footer entry point; renders nothing on the website. */
export function DesktopAboutButton() {
  if (!isDesktop()) return null;
  return (
    <button
      type="button"
      className="ml-3 underline"
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
    >
      About and updates
    </button>
  );
}

export function DesktopClient() {
  const [status, setStatus] = useState<Status>("idle");
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState("");
  const [next, setNext] = useState("");
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(true);
  const pending = useRef<Update | null>(null);
  const busy = useRef(false);
  const used = useRef(false);

  const install = useCallback(async () => {
    if (!pending.current) return;
    setStatus("installing");
    try {
      // On Windows this closes FoodFPS, runs the installer and reopens it.
      await pending.current.install();
    } catch (e) {
      pending.current = null;
      setError(`The update could not be installed. ${String(e)}`);
      setStatus("error");
      setOpen(true);
    }
  }, []);

  const run = useCallback(
    async (startup = false) => {
      if (busy.current) return;
      if (pending.current) return setOpen(true);
      busy.current = true;
      setStatus("checking");
      try {
        const update = await check({ timeout: 20_000 });
        if (!update) return setStatus("current");
        setNext(update.version);
        setPercent(null);
        setStatus("downloading");
        setOpen(true);
        let total = 0;
        let done = 0;
        // download() rejects interrupted files and bad signatures.
        await update.download((event) => {
          if (event.event === "Started") total = event.data.contentLength ?? 0;
          if (event.event === "Progress") {
            done += event.data.chunkLength;
            if (total) setPercent(Math.round((done / total) * 100));
          }
        });
        pending.current = update;
        setStatus("ready");
        // Install unasked only at launch, before any play, and once per version.
        if (
          startup &&
          !used.current &&
          localStorage.getItem(TRIED_KEY) !== update.version
        ) {
          localStorage.setItem(TRIED_KEY, update.version);
          await install();
        }
      } catch (e) {
        setError(
          `The update check or download failed. FoodFPS will try again later. ${String(e)}`,
        );
        setStatus("error");
      } finally {
        busy.current = false;
      }
    },
    [install],
  );

  useEffect(() => {
    if (!isDesktop()) return;
    const markUsed = () => (used.current = true);
    const network = () => setOnline(navigator.onLine);
    const about = () => setOpen(true);
    const outside = (href: string) => {
      const url = externalUrl(href, window.location.origin);
      if (url) void openUrl(url).catch(console.error);
      return Boolean(url);
    };
    const click = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (link && outside(link.getAttribute("href")!)) event.preventDefault();
    };
    const nativeOpen = window.open;
    window.open = (url) => {
      if (url && !outside(String(url)) && /^(\/|https:)/.test(String(url)))
        window.location.assign(String(url));
      return null;
    };
    const listeners: [string, EventListener][] = [
      ["pointerdown", markUsed],
      ["keydown", markUsed],
      ["online", network],
      ["offline", network],
      [OPEN_EVENT, about],
      ["click", click as EventListener],
    ];
    listeners.forEach(([name, fn]) => window.addEventListener(name, fn, true));
    network();
    void getVersion().then(setVersion);
    void run(true);
    const timer = window.setInterval(() => void run(), 30 * 60_000);
    return () => {
      window.open = nativeOpen;
      listeners.forEach(([name, fn]) =>
        window.removeEventListener(name, fn, true),
      );
      window.clearInterval(timer);
    };
  }, [run]);

  if (!isDesktop()) return null;

  const text: Record<Status, string> = {
    idle: "Updates have not been checked yet.",
    checking: "Checking for updates…",
    current: "You have the latest version.",
    downloading: `Downloading version ${next}${percent === null ? "…" : `: ${percent}%`}`,
    ready: `Version ${next} is ready. FoodFPS needs to restart to install it.`,
    installing: "Installing. FoodFPS will restart.",
    error,
  };

  return (
    <>
      {!online && (
        <div
          role="status"
          className="fixed left-1/2 top-2 z-[100] -translate-x-1/2 rounded-md border border-border bg-card px-3 py-1 text-sm"
        >
          No internet connection. Online features are unavailable.
        </div>
      )}
      {open && (
        <section
          aria-label="About and updates"
          className="fixed bottom-4 right-4 z-[100] w-80 space-y-3 rounded-lg border border-border bg-card p-4 text-sm text-card-foreground shadow-lg"
        >
          <h2 className="font-semibold">FoodFPS {version}</h2>
          <p role="status" className="break-words">
            {text[status]}
          </p>
          {status === "downloading" && <Progress value={percent ?? 0} />}
          <div className="flex gap-2">
            {status === "ready" ? (
              <Button size="sm" onClick={() => void install()}>
                Restart now
              </Button>
            ) : (
              <Button
                size="sm"
                disabled={["checking", "downloading", "installing"].includes(
                  status,
                )}
                onClick={() => void run()}
              >
                Check for updates
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setOpen(false)}>
              {status === "ready" ? "Later" : "Close"}
            </Button>
          </div>
        </section>
      )}
    </>
  );
}
