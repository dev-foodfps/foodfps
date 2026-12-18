import { useState, useMemo } from "react";
import { Link } from "@/lib/router-compat";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  BookOpen,
  Search,
  Swords,
  Users,
  Trophy,
  Shield,
  Gamepad2,
  Coins,
  Sparkles,
  Crown,
  Home,
  Target,
  Zap,
  Flame,
  Heart,
  ShoppingBag,
  MessageSquare,
  Settings,
  Map,
} from "lucide-react";

interface WikiSection {
  id: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  category: string;
  content: React.ReactNode;
}

const SECTIONS: WikiSection[] = [
  {
    id: "overview",
    title: "Overview",
    icon: BookOpen,
    category: "Getting Started",
    content: (
      <div className="space-y-3 text-sm">
        <p>
          <strong>Food FPS</strong> is a top-down food-themed shooter with dozens of game modes,
          player progression, custom skins, weapons, and a full social platform.
        </p>
        <p>
          Move with <kbd className="px-2 py-0.5 bg-muted rounded">WASD</kbd>, aim with the mouse,
          and shoot with <kbd className="px-2 py-0.5 bg-muted rounded">Left Click</kbd>.
          Reload with <kbd className="px-2 py-0.5 bg-muted rounded">R</kbd>, switch weapons with
          number keys <kbd className="px-2 py-0.5 bg-muted rounded">1-5</kbd>.
        </p>
        <p>Default health is 100 HP. Score is tracked across sessions and contributes to your Food Pass.</p>
      </div>
    ),
  },
  {
    id: "controls",
    title: "Controls",
    icon: Gamepad2,
    category: "Getting Started",
    content: (
      <div className="space-y-2 text-sm">
        <div className="grid grid-cols-2 gap-2">
          <div><kbd className="px-2 py-0.5 bg-muted rounded">WASD</kbd> Move</div>
          <div><kbd className="px-2 py-0.5 bg-muted rounded">Mouse</kbd> Aim</div>
          <div><kbd className="px-2 py-0.5 bg-muted rounded">LMB</kbd> Shoot</div>
          <div><kbd className="px-2 py-0.5 bg-muted rounded">R</kbd> Reload</div>
          <div><kbd className="px-2 py-0.5 bg-muted rounded">1-5</kbd> Weapon slots</div>
          <div><kbd className="px-2 py-0.5 bg-muted rounded">Shift</kbd> Skin power</div>
          <div><kbd className="px-2 py-0.5 bg-muted rounded">F7</kbd> Toggle 3D view</div>
          <div><kbd className="px-2 py-0.5 bg-muted rounded">Ctrl</kbd> Crosshair (3D)</div>
          <div><kbd className="px-2 py-0.5 bg-muted rounded">Tab</kbd> Scoreboard</div>
          <div><kbd className="px-2 py-0.5 bg-muted rounded">Esc</kbd> Pause / Leave</div>
        </div>
        <p className="text-muted-foreground pt-2">
          Mobile players get an on-screen joystick, fire button, and weapon switcher with full feature parity.
        </p>
      </div>
    ),
  },
  {
    id: "solo",
    title: "Solo Mode",
    icon: Target,
    category: "Game Modes",
    content: (
      <p className="text-sm">
        Endless wave-based survival against AI enemies. The canonical game mode — all other modes
        are built on top of solo's combat logic. Score scales with wave count.
      </p>
    ),
  },
  {
    id: "ranked",
    title: "Ranked Mode",
    icon: Trophy,
    category: "Game Modes",
    content: (
      <div className="space-y-2 text-sm">
        <p>
          100 progressively harder waves. Ranks from <strong>Rookie</strong> through{" "}
          <strong>Transcendent</strong>. Wave 100 features the Ultimate Boss.
        </p>
        <p>Climb the ranked ladder by completing waves and earning ranked tier rewards.</p>
      </div>
    ),
  },
  {
    id: "boss",
    title: "Boss Mode",
    icon: Crown,
    category: "Game Modes",
    content: (
      <p className="text-sm">
        Fight scaling bosses across Easy, Normal, and Hard difficulties. Higher difficulty means
        more boss HP, more damage, and unique mechanics. Earn currency from boss kills.
      </p>
    ),
  },
  {
    id: "battle-royale",
    title: "Battle Royale",
    icon: Map,
    category: "Game Modes",
    content: (
      <p className="text-sm">
        21-player lobby (you + 20 AI bots). The safe zone shrinks over time. Last player alive wins.
      </p>
    ),
  },
  {
    id: "freeze-tag",
    title: "Freeze Tag",
    icon: Zap,
    category: "Game Modes",
    content: (
      <p className="text-sm">
        Freeze every enemy on the map at the same time to clear a wave. Frozen enemies stay frozen
        for 8 seconds before thawing.
      </p>
    ),
  },
  {
    id: "youvsme",
    title: "You vs Me",
    icon: Swords,
    category: "Game Modes",
    content: (
      <p className="text-sm">
        1v1 against an advanced AI bot using solo combat logic with strafing and weapon variety.
      </p>
    ),
  },
  {
    id: "quickplay",
    title: "Quick Play",
    icon: Users,
    category: "Game Modes",
    content: (
      <p className="text-sm">
        Team up with 3 AI ally bots. Allies help you fight enemies — great for casual sessions.
      </p>
    ),
  },
  {
    id: "arena",
    title: "Arena Deathmatch",
    icon: Swords,
    category: "Game Modes",
    content: (
      <p className="text-sm">
        Real-time PvP multiplayer using realtime broadcasts (~50ms latency). Frag the most kills
        in the time limit.
      </p>
    ),
  },
  {
    id: "school",
    title: "School Mode",
    icon: BookOpen,
    category: "Game Modes",
    content: (
      <p className="text-sm">
        Classroom-friendly mode where guns are replaced with elemental powers. Reload by solving
        a math problem.
      </p>
    ),
  },
  {
    id: "custom",
    title: "Custom Game Modes",
    icon: Sparkles,
    category: "Game Modes",
    content: (
      <div className="space-y-2 text-sm">
        <p>
          Build your own mode in the Gamemode Creator with full control over enemies, weapons,
          health, gravity, fog, score multipliers, and more.
        </p>
        <p>Submit for owner approval — once approved, anyone can play your mode at <code>/custom/[slug]</code>.</p>
      </div>
    ),
  },
  {
    id: "weapons",
    title: "Weapons",
    icon: Swords,
    category: "Combat",
    content: (
      <div className="space-y-2 text-sm">
        <p>Weapons differ in damage, fire rate, ammo, spread, and bullet speed.</p>
        <ul className="list-disc list-inside space-y-1">
          <li><strong>Pistol</strong> — Starter sidearm, balanced.</li>
          <li><strong>Shotgun</strong> — Spread damage, close range.</li>
          <li><strong>SMG</strong> — High fire rate, lower damage per shot.</li>
          <li><strong>Sniper</strong> — One-shot potential, slow fire rate.</li>
          <li><strong>Flamethrower</strong> — Continuous damage in a cone.</li>
          <li><strong>Admin Gun</strong> — Exclusive to admin/owner ranks.</li>
        </ul>
        <p>Owners can create new weapons in the Weapon Editor (Owner Panel).</p>
      </div>
    ),
  },
  {
    id: "health",
    title: "Health & Healing",
    icon: Heart,
    category: "Combat",
    content: (
      <p className="text-sm">
        Max HP is 100. Health packs come in three sizes: small (25 HP), medium (50 HP), and large
        (100 HP). Buy them in the shop and equip from your inventory.
      </p>
    ),
  },
  {
    id: "powers",
    title: "Skin Powers",
    icon: Flame,
    category: "Combat",
    content: (
      <div className="space-y-2 text-sm">
        <p>Special skins grant abilities triggered with <kbd className="px-2 py-0.5 bg-muted rounded">Shift</kbd>:</p>
        <ul className="list-disc list-inside space-y-1">
          <li><strong>Teleport</strong> — Short-range blink.</li>
          <li><strong>Shield</strong> — Temporary damage immunity.</li>
          <li><strong>Speed Boost</strong> — Increased movement.</li>
          <li><strong>Heal</strong> — Restores HP.</li>
        </ul>
      </div>
    ),
  },
  {
    id: "currency",
    title: "Currency",
    icon: Coins,
    category: "Economy",
    content: (
      <div className="space-y-2 text-sm">
        <p>Three currencies power the economy:</p>
        <ul className="list-disc list-inside space-y-1">
          <li><strong>Coins</strong> — Earned from gameplay, used for most shop items.</li>
          <li><strong>Gems</strong> — Premium currency from bosses & login streaks.</li>
          <li><strong>Gold</strong> — Rarest, for top-tier items.</li>
        </ul>
      </div>
    ),
  },
  {
    id: "shop",
    title: "Shop",
    icon: ShoppingBag,
    category: "Economy",
    content: (
      <p className="text-sm">
        Buy weapons, skins, consumables (health packs), and powers. Custom skins live in their own
        tab. Equip purchases through the Inventory.
      </p>
    ),
  },
  {
    id: "food-pass",
    title: "Food Pass",
    icon: Trophy,
    category: "Economy",
    content: (
      <p className="text-sm">
        600-tier progression system with horizontal scrolling. Earn rewards (skins, currency,
        powers) by reaching score thresholds. Includes a dedicated Ranked Rewards tab.
      </p>
    ),
  },
  {
    id: "redeem",
    title: "Redeem Codes",
    icon: Sparkles,
    category: "Economy",
    content: (
      <p className="text-sm">
        Tap the ticket icon on the left sidebar and enter a code to claim rewards (skins, coins,
        gems). Codes are created by owners and can be limited or expirable.
      </p>
    ),
  },
  {
    id: "ranks",
    title: "Player Ranks",
    icon: Crown,
    category: "Community",
    content: (
      <div className="space-y-2 text-sm">
        <p>The role hierarchy:</p>
        <ul className="list-disc list-inside space-y-1">
          <li><strong>User</strong> — Standard player.</li>
          <li><strong>Beta Tester</strong> — Early access to features.</li>
          <li><strong>Moderator</strong> — Limited moderation tools.</li>
          <li><strong>Teacher</strong> — Class management capabilities.</li>
          <li><strong>Admin</strong> — Full moderation + admin panel.</li>
          <li><strong>Owner</strong> — Top-level access to everything.</li>
        </ul>
      </div>
    ),
  },
  {
    id: "chat",
    title: "Global Chat & Messages",
    icon: MessageSquare,
    category: "Community",
    content: (
      <p className="text-sm">
        Global Chat is open to everyone. Direct messages use usernames. Admin/owner commands
        (<code>/broadcast</code>, <code>/kick</code>, <code>/warn</code>, etc.) require chat permissions.
      </p>
    ),
  },
  {
    id: "voice",
    title: "Voice Chat",
    icon: Users,
    category: "Community",
    content: (
      <p className="text-sm">
        WebRTC peer-to-peer voice with public and persistent private channels. Requires accepting
        the voice terms agreement first.
      </p>
    ),
  },
  {
    id: "social",
    title: "Food Media",
    icon: MessageSquare,
    category: "Community",
    content: (
      <p className="text-sm">
        The in-game social feed. Submit posts with images and captions — submissions are
        AI-moderated then reviewed by admins before appearing.
      </p>
    ),
  },
  {
    id: "leaderboard",
    title: "Leaderboard",
    icon: Trophy,
    category: "Community",
    content: (
      <p className="text-sm">
        Public global rankings sorted by total score. Owners can toggle leaderboard visibility.
      </p>
    ),
  },
  {
    id: "anti-cheat",
    title: "Anti-Cheat",
    icon: Shield,
    category: "Security",
    content: (
      <div className="space-y-2 text-sm">
        <p>Automated detection covers:</p>
        <ul className="list-disc list-inside space-y-1">
          <li>Impossible session scores (configurable cap).</li>
          <li>Score-per-minute limits.</li>
          <li>Speed hacks and teleportation.</li>
          <li>Unrealistic accuracy.</li>
          <li>Out-of-bounds movement.</li>
          <li>Rapid kill streaks.</li>
        </ul>
        <p>Multiple warnings result in an automatic ban.</p>
      </div>
    ),
  },
  {
    id: "bans",
    title: "Bans & Appeals",
    icon: Shield,
    category: "Security",
    content: (
      <p className="text-sm">
        Bans can be timed or permanent. Appeal a ban via the Support Center{" "}
        (<Link to="/support" className="text-primary hover:underline">/support</Link>) — appeals
        are routed to the owner's inbox.
      </p>
    ),
  },
  {
    id: "alts",
    title: "Alt Detection",
    icon: Shield,
    category: "Security",
    content: (
      <p className="text-sm">
        The game automatically detects alternate accounts and notifies owners. Detected alts can
        be deleted; deleted account data is retained for 7 days for recovery.
      </p>
    ),
  },
  {
    id: "settings",
    title: "Settings",
    icon: Settings,
    category: "Customization",
    content: (
      <p className="text-sm">
        8 UI theme presets (Ocean, Forest, Cyberpunk, etc.), custom cursor color picker,
        notification preferences, and a toggle to disable the Forgot Password flow on your account.
      </p>
    ),
  },
  {
    id: "profiles",
    title: "Profiles",
    icon: Users,
    category: "Customization",
    content: (
      <p className="text-sm">
        Upload an avatar, set a bio (required to play), and showcase ranked stats. Visit any
        profile from the sidebar or scoreboard.
      </p>
    ),
  },
];

const CATEGORIES = [
  "Getting Started",
  "Game Modes",
  "Combat",
  "Economy",
  "Community",
  "Security",
  "Customization",
];

const Wiki = () => {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SECTIONS.filter((s) => {
      if (activeCategory && s.category !== activeCategory) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
      );
    });
  }, [search, activeCategory]);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/50 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <BookOpen className="w-7 h-7 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">Food FPS Wiki</h1>
              <p className="text-xs text-muted-foreground">Everything about the game</p>
            </div>
          </div>
          <Link to="/">
            <Button variant="outline" size="sm" className="gap-2">
              <Home className="w-4 h-4" />
              Home
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        <div className="mb-6 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search the wiki..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge
              variant={activeCategory === null ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => setActiveCategory(null)}
            >
              All
            </Badge>
            {CATEGORIES.map((cat) => (
              <Badge
                key={cat}
                variant={activeCategory === cat ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </Badge>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6">
          <Card className="p-4 h-fit lg:sticky lg:top-24">
            <h2 className="font-semibold mb-3 text-sm uppercase text-muted-foreground">Contents</h2>
            <ScrollArea className="h-[400px] lg:h-[500px]">
              <nav className="space-y-1">
                {filtered.map((s) => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className="flex items-center gap-2 text-sm px-2 py-1.5 rounded hover:bg-secondary transition-colors"
                  >
                    <s.icon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate">{s.title}</span>
                  </a>
                ))}
                {filtered.length === 0 && (
                  <p className="text-xs text-muted-foreground py-2">No matches.</p>
                )}
              </nav>
            </ScrollArea>
          </Card>

          <div className="space-y-4">
            {filtered.length === 0 ? (
              <Card className="p-8 text-center text-muted-foreground">
                No wiki entries match your search.
              </Card>
            ) : (
              filtered.map((s) => (
                <Card key={s.id} id={s.id} className="p-5 scroll-mt-24">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <s.icon className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h2 className="text-lg font-semibold">{s.title}</h2>
                      <Badge variant="secondary" className="mt-1 text-xs">{s.category}</Badge>
                    </div>
                  </div>
                  <Separator className="mb-3" />
                  <div className="text-foreground/90">{s.content}</div>
                </Card>
              ))
            )}
          </div>
        </div>

        <footer className="mt-10 pt-6 border-t border-border text-center text-xs text-muted-foreground">
          <p>
            Food FPS Wiki — built into the game. Need help? Visit{" "}
            <Link to="/support" className="text-primary hover:underline">Support</Link> or{" "}
            <Link to="/rules" className="text-primary hover:underline">Rules</Link>.
          </p>
        </footer>
      </main>
    </div>
  );
};

export default Wiki;
