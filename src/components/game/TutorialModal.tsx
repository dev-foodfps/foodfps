import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Smartphone,
  Monitor,
  RotateCcw,
  Crosshair,
  Move,
  ShoppingCart,
  RefreshCw,
  Backpack,
  Coins,
  Trophy,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface TutorialModalProps {
  open: boolean;
  onComplete: (isMobile: boolean) => void;
}

type Stage = "device" | "orientation" | "lessons";

interface Lesson {
  icon: typeof Move;
  title: string;
  desktop: string;
  mobile: string;
  details: string[];
}

const LESSONS: Lesson[] = [
  {
    icon: Move,
    title: "Move around",
    desktop: "Use WASD to walk and Shift to sprint.",
    mobile: "Drag the left joystick to walk. Tilt it further to move faster.",
    details: [
      "W / Up = forward",
      "S / Down = backward",
      "A & D = strafe left & right",
      "Hold Shift to sprint (desktop)",
    ],
  },
  {
    icon: Crosshair,
    title: "Aim & shoot",
    desktop: "Click the screen to lock the mouse, then move the mouse to aim and click to fire.",
    mobile: "Drag your right thumb anywhere on the screen to aim. Tap the red FIRE button to shoot.",
    details: [
      "Headshots and weak-spot hits deal more damage",
      "Some weapons are hitscan (instant); others fire projectiles",
      "Press Esc (or Ctrl in Open World-Coming Soon) to release the cursor",
    ],
  },
  {
    icon: RefreshCw,
    title: "Reload your weapon",
    desktop: "Press R to reload when your magazine is empty or low.",
    mobile: "Tap the blue Reload button next to FIRE.",
    details: [
      "You can't fire while reloading — find cover first",
      "School Mode reloads use a math problem instead of a timer",
      "Some heavy weapons take longer to reload",
    ],
  },
  {
    icon: ShoppingCart,
    title: "Buy weapons & skins",
    desktop: "Open the Shop from the lobby sidebar.",
    mobile: "Tap the Shop icon in the lobby menu.",
    details: [
      "Spend Coins, Gems, or Gold earned from playing",
      "Skins can grant special powers (extra speed, teleport, etc.)",
      "In Open World (Coming Soon), walk up to the Trader NPC and press E (or tap Interact)",
    ],
  },
  {
    icon: Backpack,
    title: "Use your inventory",
    desktop: "Press I to open your inventory mid-game (where supported).",
    mobile: "Tap the Backpack icon at the top of the screen.",
    details: [
      "Equip weapons, powers, and consumables (health packs)",
      "Health packs heal you instantly when used",
      "Equipped powers activate with Shift in most modes",
    ],
  },
  {
    icon: Coins,
    title: "Earn currency",
    desktop: "Defeat enemies, complete waves, and log in daily for rewards.",
    mobile: "Same as desktop — kills, waves, and daily login streaks pay out.",
    details: [
      "Coins (🪙) — common, earned constantly",
      "Gems (💎) — rarer, from bosses and the Food Pass",
      "Gold (🥇) — premium, from major milestones",
    ],
  },
  {
    icon: Trophy,
    title: "Modes & progression",
    desktop: "Pick a game mode from the lobby. Solo to learn, Ranked to climb, Open World (Coming Soon) to explore.",
    mobile: "Pick a mode in the lobby. Survival, Boss, and Open World (Coming Soon) work great with touch controls.",
    details: [
      "Solo / 3D Solo — single-player practice",
      "Ranked — compete on the global leaderboard",
      "Open World (Coming Soon) — explore, fish, chop wood, sell to the Trader",
      "School Mode — gentler version with math-based reloads",
    ],
  },
];

export const TutorialModal = ({ open, onComplete }: TutorialModalProps) => {
  const [stage, setStage] = useState<Stage>("device");
  const [selectedDevice, setSelectedDevice] = useState<"mobile" | "computer" | null>(null);
  const [lessonIdx, setLessonIdx] = useState(0);

  const isMobile = selectedDevice === "mobile";

  const handleDeviceSelect = (device: "mobile" | "computer") => {
    setSelectedDevice(device);
    if (device === "mobile") {
      setStage("orientation");
    } else {
      setStage("lessons");
    }
  };

  const handleOrientationContinue = () => {
    setStage("lessons");
  };

  const completeTutorial = async () => {
    // Mark tutorial as completed in database
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase
          .from("profiles")
          .update({ tutorial_completed: true })
          .eq("user_id", user.id);
      }
    } catch (error) {
      console.error("Error saving tutorial state:", error);
    }

    // Save to localStorage as backup
    localStorage.setItem("foodfps_tutorial_completed", "true");
    if (isMobile) {
      localStorage.setItem("foodfps_touchscreen", "true");
    }

    onComplete(!!isMobile);
  };

  const currentLesson = LESSONS[lessonIdx];
  const LessonIcon = currentLesson?.icon ?? Move;
  const isLastLesson = lessonIdx === LESSONS.length - 1;

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="text-2xl text-center">Welcome to Food FPS! 🎮</DialogTitle>
          <DialogDescription className="text-center">
            {stage === "device" && "Let's get you set up for the best experience"}
            {stage === "orientation" && "One quick setup tip"}
            {stage === "lessons" && `Lesson ${lessonIdx + 1} of ${LESSONS.length}`}
          </DialogDescription>
        </DialogHeader>

        {stage === "device" && (
          <div className="space-y-4 py-4">
            <p className="text-center text-muted-foreground">
              What device are you playing on?
            </p>

            <div className="grid grid-cols-2 gap-4">
              <Card
                className="p-6 cursor-pointer hover:border-primary transition-colors group"
                onClick={() => handleDeviceSelect("mobile")}
              >
                <div className="text-center space-y-3">
                  <div className="w-16 h-16 mx-auto rounded-full bg-secondary flex items-center justify-center group-hover:bg-primary transition-colors">
                    <Smartphone className="w-8 h-8" />
                  </div>
                  <h3 className="font-bold">Mobile / Tablet</h3>
                  <p className="text-xs text-muted-foreground">
                    Touch controls enabled
                  </p>
                </div>
              </Card>

              <Card
                className="p-6 cursor-pointer hover:border-primary transition-colors group"
                onClick={() => handleDeviceSelect("computer")}
              >
                <div className="text-center space-y-3">
                  <div className="w-16 h-16 mx-auto rounded-full bg-secondary flex items-center justify-center group-hover:bg-primary transition-colors">
                    <Monitor className="w-8 h-8" />
                  </div>
                  <h3 className="font-bold">Computer</h3>
                  <p className="text-xs text-muted-foreground">
                    Keyboard & mouse
                  </p>
                </div>
              </Card>
            </div>
          </div>
        )}

        {stage === "orientation" && (
          <div className="space-y-6 py-4">
            <div className="text-center space-y-4">
              <div className="w-24 h-24 mx-auto rounded-full bg-primary/20 flex items-center justify-center">
                <RotateCcw className="w-12 h-12 text-primary" />
              </div>
              <h3 className="text-xl font-bold">Turn Your Phone Sideways! 📱</h3>
              <p className="text-muted-foreground">
                For the best gaming experience, rotate your device to <span className="font-bold text-primary">landscape mode</span> (hotdog style 🌭)
              </p>
              <div className="flex justify-center gap-4 py-4">
                <div className="text-center">
                  <div className="w-12 h-20 border-2 border-muted-foreground/50 rounded-lg mx-auto mb-2" />
                  <span className="text-xs text-muted-foreground">Portrait</span>
                </div>
                <div className="flex items-center">
                  <span className="text-2xl">→</span>
                </div>
                <div className="text-center">
                  <div className="w-20 h-12 border-2 border-primary rounded-lg mx-auto mb-2 bg-primary/10" />
                  <span className="text-xs text-primary font-medium">Landscape ✓</span>
                </div>
              </div>
            </div>

            <Button onClick={handleOrientationContinue} className="w-full" size="lg">
              Got it, show me how to play
            </Button>
          </div>
        )}

        {stage === "lessons" && currentLesson && (
          <div className="space-y-5 py-2">
            <div className="text-center space-y-3">
              <div className="w-16 h-16 mx-auto rounded-full bg-primary/20 flex items-center justify-center">
                <LessonIcon className="w-8 h-8 text-primary" />
              </div>
              <h3 className="text-xl font-bold">{currentLesson.title}</h3>
              <p className="text-sm text-muted-foreground">
                {isMobile ? currentLesson.mobile : currentLesson.desktop}
              </p>
            </div>

            <div className="bg-muted/40 rounded-lg p-4 space-y-1.5">
              {currentLesson.details.map((d, i) => (
                <div key={i} className="text-xs text-muted-foreground flex gap-2">
                  <span className="text-primary">•</span>
                  <span>{d}</span>
                </div>
              ))}
            </div>

            {/* Progress dots */}
            <div className="flex justify-center gap-1.5">
              {LESSONS.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setLessonIdx(i)}
                  className={`w-2 h-2 rounded-full transition-colors ${
                    i === lessonIdx ? "bg-primary" : "bg-muted-foreground/30 hover:bg-muted-foreground/60"
                  }`}
                  aria-label={`Go to lesson ${i + 1}`}
                />
              ))}
            </div>

            <div className="flex items-center justify-between gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={lessonIdx === 0}
                onClick={() => setLessonIdx(i => Math.max(0, i - 1))}
              >
                <ChevronLeft className="w-4 h-4 mr-1" /> Back
              </Button>

              {isLastLesson ? (
                <Button onClick={completeTutorial} size="lg" className="flex-1 ml-2">
                  Let's play!
                </Button>
              ) : (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={completeTutorial}
                    className="text-muted-foreground"
                  >
                    Skip
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setLessonIdx(i => Math.min(LESSONS.length - 1, i + 1))}
                  >
                    Next <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
