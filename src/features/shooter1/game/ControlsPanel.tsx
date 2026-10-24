import { X, Keyboard, Mouse, Gamepad2 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

interface ControlsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const controls = [
  // Movement
  { category: "Movement", key: "W", action: "Move Forward", description: "Walk forward in the direction you're facing" },
  { category: "Movement", key: "A", action: "Move Left", description: "Strafe left while maintaining facing direction" },
  { category: "Movement", key: "S", action: "Move Backward", description: "Walk backward away from where you're facing" },
  { category: "Movement", key: "D", action: "Move Right", description: "Strafe right while maintaining facing direction" },
  { category: "Movement", key: "Space", action: "Jump", description: "Jump into the air (0.5s air time)" },
  { category: "Movement", key: "Shift", action: "Dash", description: "Quick dash with 1 second of air time/hover effect (has cooldown)" },
  { category: "Movement", key: "E", action: "Shadow Step", description: "Become invisible and phase through enemies (12s cooldown)" },
  
  // Combat
  { category: "Combat", key: "Left Click", action: "Shoot", description: "Fire your current weapon (uses ammo, has cooldown)" },
  { category: "Combat", key: "Hold Left Click", action: "Rapid Fire (Auto Weapons)", description: "Hold to continuously fire automatic weapons" },
  { category: "Combat", key: "R", action: "Reload", description: "Reload your current weapon to max ammo" },
  { category: "Combat", key: "1", action: "Equip Rifle", description: "Switch to Rifle slot weapon" },
  { category: "Combat", key: "2", action: "Equip Pistol", description: "Switch to Pistol slot weapon (requires unlock)" },
  { category: "Combat", key: "3", action: "Equip AK-47", description: "Switch to AK-47 slot weapon (requires purchase)" },
  { category: "Combat", key: "Caps Lock", action: "Toggle Zoom/Scope", description: "Zoom in with weapon scope (different scopes per weapon type)" },
  
  // Camera & View
  { category: "Camera", key: "Right Click (Hold)", action: "Look Around", description: "Hold to rotate camera and look around freely" },
  { category: "Camera", key: "Right Click (Drag)", action: "Orbit Camera", description: "In third-person, drag to orbit 360° around your character" },
  { category: "Camera", key: "F1", action: "First Person View", description: "Switch to first-person perspective (see through character's eyes)" },
  { category: "Camera", key: "F2", action: "Third Person View", description: "Switch to third-person perspective (camera behind character)" },
  { category: "Camera", key: "F3", action: "Third Person Side", description: "Switch to side third-person perspective" },
  { category: "Camera", key: "Q", action: "Toggle Cursor Mode", description: "Show mouse cursor for menus and UI interaction" },
  { category: "Camera", key: "Ctrl / Cmd", action: "Free Look Mode", description: "Toggle free look - lock cursor at center for precise aiming (can still move!)" },
  
  // Game Interface
  { category: "Interface", key: "V", action: "Open Shop", description: "Open the in-game shop to buy items and upgrades" },
  { category: "Interface", key: "H", action: "Return to Menu", description: "Go back to main menu (saves earned coins)" },
  { category: "Interface", key: "Escape", action: "Pause Menu", description: "Open pause menu with game options" },
  { category: "Interface", key: "T", action: "Open Chat", description: "Open chat to communicate with other players" },
  { category: "Interface", key: "Tab", action: "View Controls", description: "Open this controls panel" },
  
  // Admin/Special (if available)
  { category: "Special", key: "M", action: "Start Game", description: "Start the game and enable enemy attacks" },
  { category: "Special", key: "(Admin) /fly", action: "Toggle Fly", description: "Admins can toggle flying" },
];

const categories = ["Movement", "Combat", "Camera", "Interface", "Special"];

export const ControlsPanel = ({ isOpen, onClose }: ControlsPanelProps) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="bg-background border border-border rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border bg-muted/50">
          <div className="flex items-center gap-3">
            <Gamepad2 className="w-6 h-6 text-primary" />
            <h2 className="text-xl font-bold text-foreground">Game Controls</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-muted transition-colors"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* Controls List */}
        <ScrollArea className="h-[calc(85vh-80px)]">
          <div className="p-4 space-y-6">
            {categories.map(category => {
              const categoryControls = controls.filter(c => c.category === category);
              if (categoryControls.length === 0) return null;

              return (
                <div key={category}>
                  <div className="flex items-center gap-2 mb-3">
                    {category === "Movement" && <Keyboard className="w-4 h-4 text-primary" />}
                    {category === "Combat" && <Mouse className="w-4 h-4 text-destructive" />}
                    {category === "Camera" && <Mouse className="w-4 h-4 text-blue-500" />}
                    {category === "Interface" && <Keyboard className="w-4 h-4 text-green-500" />}
                    {category === "Special" && <Gamepad2 className="w-4 h-4 text-yellow-500" />}
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                      {category}
                    </h3>
                  </div>
                  
                  <div className="grid gap-2">
                    {categoryControls.map((control, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-4 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex-shrink-0 min-w-[100px]">
                          <kbd className="px-2.5 py-1.5 text-xs font-semibold bg-background border border-border rounded-md shadow-sm text-foreground">
                            {control.key}
                          </kbd>
                        </div>
                        <div className="flex-1">
                          <div className="font-medium text-foreground">{control.action}</div>
                          <div className="text-sm text-muted-foreground mt-0.5">{control.description}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Tips Section */}
            <div className="mt-6 p-4 rounded-lg bg-primary/10 border border-primary/20">
              <h3 className="font-semibold text-primary mb-2">💡 Pro Tips</h3>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Use Dash (Shift) to quickly escape enemy fire</li>
                <li>• Shadow Step (E) makes you invisible - perfect for flanking</li>
                <li>• AK-47 has highest DPS with rapid fire but uses ammo fast</li>
                <li>• Collect weapon pickups for powerful rare guns</li>
                <li>• Press H to save coins and return to menu</li>
              </ul>
            </div>
          </div>
        </ScrollArea>
      </div>
    </div>
  );
};