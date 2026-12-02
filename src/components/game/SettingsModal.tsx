import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Settings, Smartphone, Volume2, Palette, Check, Box, MousePointer, Bell, KeyRound, ExternalLink } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { openFoodFpsBlankTab } from "@/lib/blankLauncher";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  touchscreenMode: boolean;
  onTouchscreenModeChange: (enabled: boolean) => void;
  threeDMode?: boolean;
  onThreeDModeChange?: (enabled: boolean) => void;
}

// Predefined UI color themes
const UI_THEMES = [
  { name: "Default", primary: "262 83% 58%", accent: "262 83% 58%", id: "default" },
  { name: "Ocean Blue", primary: "210 100% 50%", accent: "200 90% 60%", id: "ocean" },
  { name: "Forest Green", primary: "142 76% 36%", accent: "142 70% 45%", id: "forest" },
  { name: "Sunset Orange", primary: "25 95% 53%", accent: "35 91% 53%", id: "sunset" },
  { name: "Crimson Red", primary: "0 84% 60%", accent: "350 84% 55%", id: "crimson" },
  { name: "Royal Purple", primary: "270 76% 55%", accent: "280 70% 60%", id: "royal" },
  { name: "Cyberpunk Pink", primary: "330 80% 55%", accent: "320 75% 50%", id: "cyber" },
  { name: "Golden", primary: "45 93% 47%", accent: "48 96% 53%", id: "golden" },
];

// Sound effect utility
const playSound = (soundType: "click" | "shoot" | "hit" | "pickup" | "gameOver" | "levelUp") => {
  const soundEnabled = localStorage.getItem("foodfps_sound") !== "false";
  if (!soundEnabled) return;

  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);

  switch (soundType) {
    case "click":
      oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(400, audioContext.currentTime + 0.1);
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.1);
      break;
    case "shoot":
      oscillator.type = "sawtooth";
      oscillator.frequency.setValueAtTime(300, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(50, audioContext.currentTime + 0.15);
      gainNode.gain.setValueAtTime(0.4, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.15);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.15);
      break;
    case "hit":
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(200, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(100, audioContext.currentTime + 0.1);
      gainNode.gain.setValueAtTime(0.5, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.1);
      break;
    case "pickup":
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(400, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(800, audioContext.currentTime + 0.15);
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.15);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.15);
      break;
    case "gameOver":
      oscillator.type = "square";
      oscillator.frequency.setValueAtTime(300, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(100, audioContext.currentTime + 0.5);
      gainNode.gain.setValueAtTime(0.4, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.5);
      break;
    case "levelUp":
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(400, audioContext.currentTime);
      oscillator.frequency.setValueAtTime(500, audioContext.currentTime + 0.1);
      oscillator.frequency.setValueAtTime(600, audioContext.currentTime + 0.2);
      oscillator.frequency.setValueAtTime(800, audioContext.currentTime + 0.3);
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.4);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.4);
      break;
  }
};

// Export sound utility for use in other components
export { playSound };

const CURSOR_COLORS = [
  { name: "Default", value: "default", color: "" },
  { name: "Red", value: "red", color: "#EF4444" },
  { name: "Blue", value: "blue", color: "#3B82F6" },
  { name: "Green", value: "green", color: "#22C55E" },
  { name: "Yellow", value: "yellow", color: "#EAB308" },
  { name: "Purple", value: "purple", color: "#A855F7" },
  { name: "Pink", value: "pink", color: "#EC4899" },
  { name: "Orange", value: "orange", color: "#F97316" },
  { name: "Cyan", value: "cyan", color: "#06B6D4" },
  { name: "White", value: "white", color: "#FFFFFF" },
];

const generateCursorSVG = (color: string) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><path d='M5 3l14 8-6 2-4 6z' fill='${color}' stroke='black' stroke-width='1'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0, auto`;
};

const applyCursor = (cursorId: string) => {
  const cursor = CURSOR_COLORS.find(c => c.value === cursorId);
  if (!cursor || cursorId === "default") {
    document.documentElement.style.removeProperty("cursor");
    document.body.style.removeProperty("cursor");
    // Remove all cursor overrides
    const style = document.getElementById("foodfps-cursor-style");
    if (style) style.remove();
    return;
  }
  // Apply globally with a style tag
  let style = document.getElementById("foodfps-cursor-style");
  if (!style) {
    style = document.createElement("style");
    style.id = "foodfps-cursor-style";
    document.head.appendChild(style);
  }
  const cursorValue = generateCursorSVG(cursor.color);
  style.textContent = `*, *::before, *::after { cursor: ${cursorValue} !important; } button, a, [role="button"], input, select, textarea { cursor: ${cursorValue} !important; }`;
};

export const SettingsModal = ({ 
  open, 
  onOpenChange, 
  touchscreenMode, 
  onTouchscreenModeChange,
  threeDMode: threeDModeProp = false,
  onThreeDModeChange
}: SettingsModalProps) => {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [selectedTheme, setSelectedTheme] = useState("default");
  const [threeDModeLocal, setThreeDModeLocal] = useState(threeDModeProp);
  const titleTaps = useRef({ count: 0, lastAt: 0 });
  const [showBlankLauncher, setShowBlankLauncher] = useState(false);
  const { user } = useAuth();
  const [cursorColor, setCursorColor] = useState("default");
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>("default");
  const [forgotPasswordDisabled, setForgotPasswordDisabled] = useState(false);


  useEffect(() => {
    setThreeDModeLocal(threeDModeProp);
  }, [threeDModeProp]);

  useEffect(() => {
    const savedSound = localStorage.getItem("foodfps_sound");
    if (savedSound !== null) setSoundEnabled(savedSound === "true");
    
    const savedTheme = localStorage.getItem("foodfps_ui_theme");
    if (savedTheme) {
      setSelectedTheme(savedTheme);
      applyTheme(savedTheme);
    }

    const savedCursor = localStorage.getItem("foodfps_cursor");
    if (savedCursor) {
      setCursorColor(savedCursor);
      applyCursor(savedCursor);
    }

    const saved3D = localStorage.getItem("foodfps_3d");
    const isSaved3DEnabled = saved3D === "true";
    setThreeDModeLocal(isSaved3DEnabled);
    if (isSaved3DEnabled) {
      document.documentElement.setAttribute("data-3d", "true");
    } else {
      document.documentElement.removeAttribute("data-3d");
    }

    if (onThreeDModeChange && threeDModeProp !== isSaved3DEnabled) {
      onThreeDModeChange(isSaved3DEnabled);
    }

    // Check notification permission
    if ("Notification" in window) {
      setNotifPermission(Notification.permission);
      setNotificationsEnabled(Notification.permission === "granted");
    }

  }, []);

  // Settings is mounted throughout gameplay; read this preference only when opened.
  useEffect(() => {
    titleTaps.current = { count: 0, lastAt: 0 };
    if (!open) setShowBlankLauncher(false);
    if (!open || !user) return;
    let cancelled = false;
    void supabase.from("profiles").select("forgot_password_disabled")
      .eq("user_id", user.id).single().then(({ data }) => {
        if (!cancelled && data) setForgotPasswordDisabled(data.forgot_password_disabled ?? false);
      });
    return () => { cancelled = true; };
  }, [open, user?.id]);

  const handleSoundChange = (enabled: boolean) => {
    setSoundEnabled(enabled);
    localStorage.setItem("foodfps_sound", String(enabled));
    
    // Play a test sound when enabling
    if (enabled) {
      playSound("click");
    }
  };

  const handleNotificationToggle = async (enabled: boolean) => {
    if (enabled) {
      if (!("Notification" in window)) {
        toast.error("Notifications are not supported in this browser");
        return;
      }
      const permission = await Notification.requestPermission();
      setNotifPermission(permission);
      if (permission === "granted") {
        setNotificationsEnabled(true);
        // Save preference to database
        if (user) {
          await supabase.from("notification_preferences").upsert({
            user_id: user.id,
            enabled: true,
          }, { onConflict: "user_id" });
        }
        // Show a test notification
        new Notification("Food FPS", { body: "Notifications enabled! You'll get alerts for bans, broadcasts, and mentions.", icon: "/favicon.ico" });
        toast.success("Notifications enabled!");
      } else {
        toast.error("Notification permission denied. Please allow notifications in your browser settings.");
      }
    } else {
      setNotificationsEnabled(false);
      if (user) {
        await supabase.from("notification_preferences").upsert({
          user_id: user.id,
          enabled: false,
        }, { onConflict: "user_id" });
      }
      toast.info("Notifications disabled");
    }
  };

  const applyTheme = (themeId: string) => {
    const theme = UI_THEMES.find(t => t.id === themeId);
    if (!theme) return;

    document.documentElement.style.setProperty("--primary", theme.primary);
    document.documentElement.style.setProperty("--accent", theme.accent);
  };

  const handleThreeDChange = (enabled: boolean) => {
    setThreeDModeLocal(enabled);
    localStorage.setItem("foodfps_3d", String(enabled));
    if (enabled) {
      document.documentElement.setAttribute("data-3d", "true");
    } else {
      document.documentElement.removeAttribute("data-3d");
    }
    onThreeDModeChange?.(enabled);
    playSound("click");
  };

  const handleThemeChange = (themeId: string) => {
    setSelectedTheme(themeId);
    localStorage.setItem("foodfps_ui_theme", themeId);
    applyTheme(themeId);
    playSound("click");
  };

  const handleTitleClick = () => {
    const now = Date.now();
    const count = now - titleTaps.current.lastAt > 2000 ? 1 : titleTaps.current.count + 1;
    titleTaps.current = { count, lastAt: now };
    if (count >= 5) {
      titleTaps.current.count = 0;
      setShowBlankLauncher(true);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 cursor-pointer select-none" onClick={handleTitleClick}>
            <Settings className="w-5 h-5" />
            Settings
          </DialogTitle>
          <DialogDescription>
            Configure your game preferences
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="h-[60vh]">
        <div className="space-y-4 py-4">
          {showBlankLauncher && (
            <Button className="w-full" variant="outline" onClick={() => {
              if (!openFoodFpsBlankTab()) toast.error("Allow pop-ups to open FoodFPS.");
            }}>
              <ExternalLink className="w-4 h-4 mr-2" />
              Open FoodFPS in about:blank
            </Button>
          )}
          {/* Touchscreen Mode */}
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Smartphone className="w-5 h-5 text-primary" />
                <div>
                  <Label className="font-medium">Touchscreen Mode</Label>
                  <p className="text-xs text-muted-foreground">
                    Enable touch controls for mobile play
                  </p>
                </div>
              </div>
              <Switch 
                checked={touchscreenMode} 
                onCheckedChange={onTouchscreenModeChange}
              />
            </div>
          </Card>

          {/* Sound Toggle */}
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Volume2 className="w-5 h-5 text-primary" />
                <div>
                  <Label className="font-medium">Sound Effects</Label>
                  <p className="text-xs text-muted-foreground">
                    Enable game sound effects
                  </p>
                </div>
              </div>
              <Switch 
                checked={soundEnabled} 
                onCheckedChange={handleSoundChange}
              />
            </div>
          </Card>

          {/* Notifications */}
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Bell className="w-5 h-5 text-primary" />
                <div>
                  <Label className="font-medium">Notifications</Label>
                  <p className="text-xs text-muted-foreground">
                    Get alerts for bans, broadcasts & mentions
                  </p>
                </div>
              </div>
              <Switch 
                checked={notificationsEnabled} 
                onCheckedChange={handleNotificationToggle}
              />
            </div>
            {notifPermission === "denied" && (
              <p className="text-xs text-destructive mt-2">
                Notifications blocked. Please allow in browser settings.
              </p>
            )}
          </Card>

          {/* 3D Mode */}
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Box className="w-5 h-5 text-primary" />
                <div>
                  <Label className="font-medium">3D Mode</Label>
                  <p className="text-xs text-muted-foreground">
                    Play game modes in full 3D
                  </p>
                </div>
              </div>
              <Switch 
                checked={threeDModeLocal} 
                onCheckedChange={handleThreeDChange}
              />
            </div>
          </Card>

          {/* Disable Forgot Password */}
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <KeyRound className="w-5 h-5 text-primary" />
                <div>
                  <Label className="font-medium">Disable Forgot Password</Label>
                  <p className="text-xs text-muted-foreground">
                    Prevent password recovery on this account
                  </p>
                </div>
              </div>
              <Switch 
                checked={forgotPasswordDisabled} 
                onCheckedChange={async (enabled) => {
                  setForgotPasswordDisabled(enabled);
                  if (user) {
                    await supabase
                      .from("profiles")
                      .update({ forgot_password_disabled: enabled } as any)
                      .eq("user_id", user.id);
                    toast.success(enabled ? "Forgot password disabled" : "Forgot password enabled");
                  }
                }}
              />
            </div>
          </Card>

          {/* Cursor Color */}
          <Card className="p-4">
            <div className="flex items-center gap-3 mb-3">
              <MousePointer className="w-5 h-5 text-primary" />
              <div>
                <Label className="font-medium">Cursor Color</Label>
                <p className="text-xs text-muted-foreground">
                  Choose a custom cursor color
                </p>
              </div>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {CURSOR_COLORS.map((cursor) => {
                const isSelected = cursorColor === cursor.value;
                return (
                  <Button
                    key={cursor.value}
                    variant="outline"
                    size="sm"
                    className={`relative h-10 p-1 ${isSelected ? "ring-2 ring-primary" : ""}`}
                    onClick={() => {
                      setCursorColor(cursor.value);
                      localStorage.setItem("foodfps_cursor", cursor.value);
                      applyCursor(cursor.value);
                      playSound("click");
                    }}
                    title={cursor.name}
                  >
                    {cursor.value === "default" ? (
                      <span className="text-xs">Default</span>
                    ) : (
                      <div className="w-full h-full rounded" style={{ backgroundColor: cursor.color }} />
                    )}
                    {isSelected && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Check className="w-3 h-3 text-white drop-shadow-lg" />
                      </div>
                    )}
                  </Button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground mt-2 text-center">
              {CURSOR_COLORS.find(c => c.value === cursorColor)?.name || "Default"}
            </p>
          </Card>

          {/* UI Color Theme */}
          <Card className="p-4">
            <div className="flex items-center gap-3 mb-3">
              <Palette className="w-5 h-5 text-primary" />
              <div>
                <Label className="font-medium">UI Color Theme</Label>
                <p className="text-xs text-muted-foreground">
                  Customize the game's color scheme
                </p>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {UI_THEMES.map((theme) => {
                const isSelected = selectedTheme === theme.id;
                return (
                  <Button
                    key={theme.id}
                    variant="outline"
                    size="sm"
                    className={`relative h-12 p-1 ${isSelected ? "ring-2 ring-primary" : ""}`}
                    onClick={() => handleThemeChange(theme.id)}
                    title={theme.name}
                  >
                    <div 
                      className="w-full h-full rounded"
                      style={{ backgroundColor: `hsl(${theme.primary})` }}
                    />
                    {isSelected && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Check className="w-4 h-4 text-white drop-shadow-lg" />
                      </div>
                    )}
                  </Button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground mt-2 text-center">
              {UI_THEMES.find(t => t.id === selectedTheme)?.name || "Default"}
            </p>
          </Card>
        </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};
