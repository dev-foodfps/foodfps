import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Play, Square, Save, Trash2, Copy, Bookmark, Code, Crosshair } from "lucide-react";
import { toast } from "sonner";
import { runMacro, buildBookmarklet, type MacroHandle } from "@/utils/macroRuntime";

interface SavedMacro {
  id: string;
  name: string;
  source: string;
  createdAt: number;
}

const STORAGE_KEY = "foodfps_owner_macros_v1";

const DEFAULT_MACRO = `// Owner Macro — controls the game with synthetic input.
// Available helpers: press, tap, wait, move, aim, click, fire, loop,
//                    goto, forward, back, left, right, log, isStopped,
//                    getState, nearestEnemy, aimAt, aimAtAndFire, reload.
//
// Example: walk in a square and shoot in 8 directions.
log("Starting square patrol macro");
await loop(20, async (i) => {
  if (isStopped()) return;
  await forward(400);
  await right(400);
  await back(400);
  await left(400);
  for (let a = 0; a < 360; a += 45) {
    aim(a, 250);
    await fire(120);
  }
});
log("Square patrol complete");
`;

const SMART_MACRO = `// Smart Auto-Play — detects enemies, aims, fires, reloads, and retreats.
// Reads live game state from window.__foodfps (published by Solo 2D + 3D modes).
log("🤖 Smart auto-play armed. Stop me anytime.");

// Tunable knobs:
const LOW_HP = 30;             // retreat below this HP
const RELOAD_AT = 0;           // reload when ammo hits this
const FIRE_BURST_MS = 140;     // hold fire per burst
const TICK_MS = 80;            // loop tick

while (!isStopped()) {
  const s = getState();
  if (!s || !s.player) { await wait(200); continue; }

  // Game over? stop.
  if (s.gameOver) { log("💀 Game over — stopping."); break; }

  // Auto-reload when empty (unless melee / infinite).
  const p = s.player;
  if (!p.isMelee && p.maxAmmo < 999 && p.ammo <= RELOAD_AT) {
    log("🔄 Reloading (ammo " + p.ammo + "/" + p.maxAmmo + ")");
    await reload();
    continue;
  }

  // Low HP retreat: back-pedal a bit.
  if (p.hp <= LOW_HP) {
    log("❤️ Low HP " + Math.round(p.hp) + " — retreating");
    await back(220);
    await left(120);
    await wait(40);
  }

  const target = nearestEnemy();
  if (!target) {
    // No enemies — sweep to find them.
    await right(120);
    await wait(TICK_MS);
    continue;
  }

  log("🎯 Target dist=" + Math.round(target.dist) + " hp=" + target.hp);
  await aimAtAndFire(target, FIRE_BURST_MS);
  await wait(TICK_MS);
}

log("✅ Smart auto-play stopped.");
`;

const loadMacros = (): SavedMacro[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveMacros = (m: SavedMacro[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(m));
};

export const MacrosPanel = () => {
  const [macros, setMacros] = useState<SavedMacro[]>([]);
  const [name, setName] = useState("My Macro");
  const [source, setSource] = useState(DEFAULT_MACRO);
  const [running, setRunning] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const handleRef = useRef<MacroHandle | null>(null);
  const logBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMacros(loadMacros());
  }, []);

  useEffect(() => {
    if (logBoxRef.current) logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight;
  }, [logs]);

  const appendLog = (msg: string) => {
    const stamp = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev.slice(-200), `[${stamp}] ${msg}`]);
  };

  const handleRun = () => {
    if (running) return;
    setLogs([]);
    appendLog(`▶ Running "${name}"`);
    setRunning(true);
    const h = runMacro(source, appendLog);
    handleRef.current = h;
    h.donePromise.finally(() => {
      setRunning(false);
      handleRef.current = null;
    });
  };

  const handleStop = () => {
    handleRef.current?.stop();
  };

  const handleSave = () => {
    if (!name.trim()) {
      toast.error("Give the macro a name first");
      return;
    }
    const next: SavedMacro = {
      id: crypto.randomUUID(),
      name: name.trim(),
      source,
      createdAt: Date.now(),
    };
    const updated = [next, ...macros].slice(0, 50);
    setMacros(updated);
    saveMacros(updated);
    toast.success(`Saved "${next.name}"`);
  };

  const handleLoad = (m: SavedMacro) => {
    setName(m.name);
    setSource(m.source);
    appendLog(`📂 Loaded "${m.name}"`);
  };

  const handleDelete = (id: string) => {
    const updated = macros.filter((m) => m.id !== id);
    setMacros(updated);
    saveMacros(updated);
  };

  const handleCopyBookmarklet = async () => {
    const url = buildBookmarklet(source, name || "FoodFPS Macro");
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Bookmarklet copied! Paste it into a bookmark's URL field.");
    } catch {
      toast.error("Clipboard blocked — long-press the link below to copy instead.");
    }
  };

  const bookmarkletUrl = buildBookmarklet(source, name || "FoodFPS Macro");

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3 border-primary/30 bg-primary/5">
        <div className="flex items-center gap-2">
          <Code className="w-5 h-5 text-primary" />
          <h3 className="font-semibold">Macros — code that plays the game for you</h3>
        </div>
        <p className="text-xs text-muted-foreground">
          Write an async JS macro using the helpers below. Click <strong>Run</strong> to play it on whatever game mode you're currently in. Click <strong>Copy as Bookmarklet</strong> to save it as a bookmark you can trigger on any page of the site.
        </p>
        <p className="text-[11px] text-muted-foreground font-mono leading-relaxed">
          Helpers: press, tap, wait, move, aim, click, fire, loop, goto, forward/back/left/right, log, isStopped, getState, nearestEnemy, aimAt, aimAtAndFire, reload.
        </p>
      </Card>

      <div className="grid gap-3 md:grid-cols-[2fr_1fr]">
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="macro-name">Macro name</Label>
            <Input
              id="macro-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Macro"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="macro-source">Macro code (async JS)</Label>
            <Textarea
              id="macro-source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              spellCheck={false}
              className="font-mono text-xs min-h-[260px]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {!running ? (
              <Button onClick={handleRun} className="gap-2">
                <Play className="w-4 h-4" /> Run
              </Button>
            ) : (
              <Button onClick={handleStop} variant="destructive" className="gap-2">
                <Square className="w-4 h-4" /> Stop
              </Button>
            )}
            <Button onClick={handleSave} variant="outline" className="gap-2">
              <Save className="w-4 h-4" /> Save
            </Button>
            <Button
              onClick={() => {
                setName("Smart Auto-Play");
                setSource(SMART_MACRO);
                appendLog("🤖 Loaded Smart Auto-Play preset");
              }}
              variant="secondary"
              className="gap-2"
            >
              <Crosshair className="w-4 h-4" /> Load Smart Auto-Play
            </Button>
            <Button onClick={handleCopyBookmarklet} variant="outline" className="gap-2">
              <Copy className="w-4 h-4" /> Copy as Bookmarklet
            </Button>
            <a
              href={bookmarkletUrl}
              draggable
              onClick={(e) => e.preventDefault()}
              className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-secondary"
              title="Drag this link to your bookmarks bar"
            >
              <Bookmark className="w-4 h-4" /> Drag to bookmarks bar
            </a>
          </div>

          <div
            ref={logBoxRef}
            className="bg-secondary/50 rounded-lg p-3 max-h-[180px] overflow-y-auto font-mono text-xs space-y-0.5"
          >
            {logs.length === 0 ? (
              <p className="text-muted-foreground">Macro output will appear here…</p>
            ) : (
              logs.map((l, i) => (
                <div key={i} className="text-foreground/80">
                  {l}
                </div>
              ))
            )}
          </div>
        </div>

        <Card className="p-3 space-y-2">
          <h4 className="font-semibold text-sm">Saved macros</h4>
          <ScrollArea className="h-[420px] pr-2">
            {macros.length === 0 ? (
              <p className="text-xs text-muted-foreground">No saved macros yet.</p>
            ) : (
              <div className="space-y-1.5">
                {macros.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded bg-secondary/40 px-2 py-1.5"
                  >
                    <button
                      className="text-left text-xs flex-1 truncate hover:text-primary"
                      onClick={() => handleLoad(m)}
                      title={m.name}
                    >
                      {m.name}
                    </button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 w-6 p-0 text-destructive"
                      onClick={() => handleDelete(m.id)}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </Card>
      </div>
    </div>
  );
};
