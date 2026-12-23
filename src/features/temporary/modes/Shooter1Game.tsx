import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { recordingWebGLContextOptions } from "@/lib/recordingReplay";
import { liveEffects } from "@/features/temporary/localAdapters";
import { createScoreCheckpoint } from "@/lib/modeScore";
import { Sky, Html } from "@react-three/drei";
import { Suspense, useState, useRef, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { Scene } from "@/features/shooter1/game/Scene";
import { HUD } from "@/features/shooter1/game/HUD";
import { Player } from "@/features/shooter1/game/Player";
import { PlayerModel } from "@/features/shooter1/game/PlayerModel";
import { Movement } from "@/features/shooter1/game/Movement";
import { Shop } from "@/features/shooter1/game/Shop";
import { AbilityShop, Ability, ABILITIES } from "@/features/shooter1/game/AbilityShop";
import { Chat } from "@/features/shooter1/game/Chat";
import { HazardZoneVisual, HazardZone } from "@/features/shooter1/game/HazardZoneVisual";
import { PauseMenu } from "@/features/shooter1/game/PauseMenu";
import { GunPickupManager, GunDefinition } from "@/features/shooter1/game/GunPickups";
import { Aimbot } from "@/features/shooter1/game/Aimbot";
import { AIAutopilot } from "@/features/shooter1/game/AIAutopilot";
import { TouchControls } from "@/features/shooter1/game/TouchControls";
import { ControlsPanel } from "@/features/shooter1/game/ControlsPanel";
import { ScopeOverlay } from "@/features/shooter1/game/ScopeOverlay";
import { HitMarker } from "@/features/shooter1/game/HitMarker";
import { DamageNumberOverlay } from "@/features/shooter1/game/DamageNumber";
import type { CustomSkinColors } from "@/features/shooter1/types";
import { Inventory } from "@/features/shooter1/game/Inventory";

import { ThirdPersonCamera } from "@/features/shooter1/game/ThirdPersonCamera";
import { RightClickLookControls } from "@/features/shooter1/game/RightClickLookControls";
import * as THREE from "three";
import { playShootSound, playReloadSound, playEmptyClickSound, startAmbientSound, stopAmbientSound } from "@/features/shooter1/utils/sounds";
import { AlertTriangle } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { advanceQuest, getInventory, getSkinColors, getWalletCoins } from "@/features/shooter1/localStore";
import { useWallLayer } from "@/features/temporary/useTemporaryWallLayer";
import { Walls3D } from "@/components/game/Walls3D";
import { MatchPotionBelt } from "@/features/temporary/TemporaryMatchPotionBelt";
import { tickMatchPotions, matchPotionActive } from "@/lib/matchPotions";
import { active3DWalls } from "@/lib/wallRegistry3d";
import { useFrame as useWallFrame, useThree as useWallThree } from "@react-three/fiber";

const S1_WALL_SCALE = 20;
const Shooter1PotionTick = ({ health, onHealth, active }: { health: number; onHealth: (hp: number) => void; active: boolean }) => {
  const { camera } = useWallThree();
  const player = useRef({ x: 0, z: 0, hp: health, maxHp: 100 });
  const previousHealth = useRef(health);
  const lastHealed = useRef(health);
  useWallFrame(() => {
    if (health !== previousHealth.current) {
      if (health !== lastHealed.current) player.current.hp = health;
      previousHealth.current = health;
    }
    if (!active && health > 0) return;
    player.current.x = camera.position.x; player.current.z = camera.position.z;
    tickMatchPotions(player.current, () => { lastHealed.current = player.current.hp; onHealth(player.current.hp); });
  });
  return null;
};
/** Tracks the player for wall placement and draws walls; aim comes from the camera direction. */
const Shooter1Walls = ({ wall, thirdPerson, tpPosRef }: { wall: ReturnType<typeof useWallLayer>; thirdPerson: boolean; tpPosRef: React.MutableRefObject<THREE.Vector3> }) => {
  const { camera } = useWallThree();
  const dir = useRef(new THREE.Vector3());
  useWallFrame(() => {
    // Movement pushes the player out of walls; here we only track where a new wall would go.
    camera.getWorldDirection(dir.current);
    const src = thirdPerson ? tpPosRef.current : camera.position;
    wall.tick3D(S1_WALL_SCALE, { x: src.x, z: src.z, r: 0.5, angle: Math.atan2(dir.current.x, dir.current.z), hp: 1 }, null, null);
  });
  return <Walls3D wallsRef={wall.wallsRef} scale={S1_WALL_SCALE} height={3} />;
};

// Component to handle camera zoom when scoped
const ZoomCamera = ({ isZoomed, weaponType }: { isZoomed: boolean; weaponType: string }) => {
  const { camera } = useThree();
  const targetFov = useRef(75);
  
  useEffect(() => {
    if (isZoomed) {
      switch (weaponType) {
        case 'sniper':
          targetFov.current = 15; // 12x zoom effect
          break;
        case 'rifle':
          targetFov.current = 35; // 4x zoom
          break;
        case 'smg':
        case 'lmg':
          targetFov.current = 50; // 2x zoom
          break;
        case 'shotgun':
          targetFov.current = 55; // 1.5x zoom
          break;
        case 'pistol':
        default:
          targetFov.current = 60; // 1.2x zoom
          break;
      }
    } else {
      targetFov.current = 75;
    }
  }, [isZoomed, weaponType]);
  
  useFrame(() => {
    const perspCamera = camera as THREE.PerspectiveCamera;
    // Smooth zoom transition
    perspCamera.fov += (targetFov.current - perspCamera.fov) * 0.15;
    perspCamera.updateProjectionMatrix();
  });
  
  return null;
};

interface GameProps {
  managementOpen?: boolean | undefined;
  managementSettings?: { unlockWeapons: boolean; fly: boolean; extraEnemies: number } | undefined;
  mode: 'solo' | 'spectator' | 'hazard';
  isAdmin?: boolean | undefined;
  allUnlocked?: boolean | undefined;
  username?: string | undefined;
  onBackToMenu?: (() => void) | undefined;
  isFullAdmin?: boolean | undefined;
  playerLevel?: string | undefined;
  multiplayerSession?: any | undefined;
  multiplayerGameMode?: 'pvp' | 'normal' | 'chat' | null | undefined;
  userId?: string | undefined;
  profileCoins?: number | undefined;
  onSaveCoins?: ((earnedCoins: number) => void) | undefined;
  onGunPickup?: ((gun: GunDefinition) => void) | undefined;
  currentSkin?: string | undefined;
  loadoutWeapons?: {
    rifle: GunDefinition | null;
    pistol: GunDefinition | null;
    ak47: GunDefinition | null;
  } | undefined;
  initialAmmo?: { rifle: number; pistol: number; ak47: number } | undefined;
  touchMode?: boolean | undefined;
  pvp?: PvpBridge | undefined;
  scoreMultiplier?: number | undefined;
  onSaveScore?: ((earnedScore: number) => Promise<unknown>) | undefined;
  onTemporaryKill?: (() => void) | undefined;
  godMode?: boolean | undefined;
}

export interface PvpBridge {
  me: { hp: number; alive: boolean; kills: number } | null;
  others: { id: string; username: string; x: number; y: number; z: number; hp: number; alive: boolean }[];
  sendMove: (x: number, y: number, z: number) => void;
  sendShot: (targetId: string, gunId: string) => void;
  requestRespawn: () => void;
}

// Remote PvP player (positions come only from the host's state).
const RemotePlayer = ({ p }: { p: PvpBridge["others"][number] }) => (
  <group position={[p.x, p.y - 1.6, p.z]}>
    <mesh position={[0, 0.9, 0]}><boxGeometry args={[0.6, 1.2, 0.4]} /><meshStandardMaterial color="#2563eb" /></mesh>
    <mesh position={[0, 1.75, 0]}><boxGeometry args={[0.45, 0.45, 0.45]} /><meshStandardMaterial color="#3b82f6" /></mesh>
    <Html position={[0, 2.4, 0]} center distanceFactor={10}><div style={{ whiteSpace: "nowrap", color: "white", background: "rgba(0,0,0,0.6)", padding: "2px 6px", borderRadius: 4, fontSize: 12 }}>{p.username} · {Math.ceil(p.hp)} HP</div></Html>
  </group>
);

// Component to check if player is in any hazard zone (runs inside Canvas)
const HazardZoneChecker = ({ 
  controlsRef, 
  hazardZones, 
  onInHazard,
  onHazardType,
  playerPositionRef
}: { 
  controlsRef: React.RefObject<any>;
  hazardZones: HazardZone[];
  onInHazard: (inHazard: boolean) => void;
  onHazardType: (type: 'toxic' | 'lava' | 'electric' | 'acid' | null) => void;
  playerPositionRef: React.RefObject<THREE.Vector3>;
}) => {
  useFrame(() => {
    if (!controlsRef.current) {
      onInHazard(false);
      onHazardType(null);
      return;
    }

    const camera = controlsRef.current.getObject();
    if (!camera) {
      onInHazard(false);
      onHazardType(null);
      return;
    }

    const playerPos = camera.position;
    playerPositionRef.current?.copy(playerPos);

    // Check ALL active zones
    for (const zone of hazardZones) {
      if (!zone.active) continue;
      
      const zoneCenter = new THREE.Vector3(zone.position[0], zone.position[1], zone.position[2]);
      const horizontalDistance = Math.sqrt(
        Math.pow(playerPos.x - zoneCenter.x, 2) + 
        Math.pow(playerPos.z - zoneCenter.z, 2)
      );

      if (horizontalDistance < zone.radius) {
        onInHazard(true);
        onHazardType(zone.type);
        return;
      }
    }

    onInHazard(false);
    onHazardType(null);
  });

  return null;
};

export const Game = ({ mode, isAdmin = false, allUnlocked: initialUnlocked = false, username = 'Player', onBackToMenu, isFullAdmin = false, playerLevel = 'player', multiplayerSession = null, multiplayerGameMode = null, userId = '', profileCoins = 0, onSaveCoins, onGunPickup, currentSkin = 'gray', loadoutWeapons, initialAmmo, touchMode = false, managementSettings, managementOpen = false, pvp, godMode = false, scoreMultiplier = 1, onSaveScore, onTemporaryKill }: GameProps) => {
  const isSpectator = mode === 'spectator';
  const isHazardMode = mode === 'hazard';
  const [locked, setLocked] = useState(false);
  const [allUnlocked, setAllUnlocked] = useState(initialUnlocked);
  const [rifleAmmo, setRifleAmmo] = useState(initialAmmo?.rifle ?? 12);
  const [pistolAmmo, setPistolAmmo] = useState(initialAmmo?.pistol ?? (initialUnlocked ? 20 : 0));
  const [ak47Ammo, setAk47Ammo] = useState(initialAmmo?.ak47 ?? (initialUnlocked ? 50 : 0));
  const [score, setScore] = useState(0);
  const earnedScoreRef = useRef(0);
  const saveScoreRef = useRef(onSaveScore);
  const temporaryKillRef = useRef(onTemporaryKill);
  temporaryKillRef.current = onTemporaryKill;
  saveScoreRef.current = onSaveScore;
  const [checkpointScore] = useState(() => createScoreCheckpoint(async delta => saveScoreRef.current?.(delta)));
  const exitingRef = useRef(false);
  const backToMenu = async () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    try {
      await checkpointScore(earnedScoreRef.current);
      onBackToMenu?.();
    } catch {
      // Keep this game mounted and its earnings intact so the player can retry.
    } finally {
      exitingRef.current = false;
    }
  };
  const [coinsEarnedThisSession, setCoinsEarnedThisSession] = useState(0);
  const [coins, setCoins] = useState(initialUnlocked ? 9999 : 0);
  const [shooting, setShooting] = useState(false);
  const [perspective, setPerspective] = useState<1 | 2 | 3>(1);
  const [dashCooldown, setDashCooldown] = useState(0);
  const [playerHealth, setPlayerHealth] = useState(100);
  const [playerShootTrigger, setPlayerShootTrigger] = useState(0);
  const [weaponCollected, setWeaponCollected] = useState(initialUnlocked || Boolean(loadoutWeapons?.pistol));
  const [currentWeapon, setCurrentWeapon] = useState<'rifle' | 'pistol' | 'ak47'>('rifle');
  const [shopOpen, setShopOpen] = useState(false);
  const [hasAK47, setHasAK47] = useState(initialUnlocked || Boolean(loadoutWeapons?.ak47));
  const [minionCount, setMinionCount] = useState(0);
  const [gameStarted, setGameStarted] = useState(false);
  const [flyMode, setFlyMode] = useState(false);
  const [chatFocused, setChatFocused] = useState(false);
  const [cursorMode, setCursorMode] = useState(false);
  const [pauseMenuOpen, setPauseMenuOpen] = useState(false);
  const [controlsPanelOpen, setControlsPanelOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false); // Toggle with ` or ~
  const [aimbotActive, setAimbotActive] = useState(false); // Owner aimbot - toggle with F9
  const [autopilotActive, setAutopilotActive] = useState(false); // Owner AI autopilot
  const [autopilotGoal, setAutopilotGoal] = useState(''); // What the AI should achieve
  const [autopilotTimeRemaining, setAutopilotTimeRemaining] = useState(0); // seconds left
  const autopilotTimeRef = useRef(0);
  const [abilityShopOpen, setAbilityShopOpen] = useState(false); // Ability shop
  const [ownedAbilities, setOwnedAbilities] = useState<string[]>([]); // Owned ability IDs
  const [selectedAbilitySlot, setSelectedAbilitySlot] = useState(1); // Currently selected slot
  
  const inventoryItems = { items: getInventory() };

  // Zoom/Scope State
  const [isZoomed, setIsZoomed] = useState(false);
  const [shootingCooldown, setShootingCooldown] = useState(0); // Cooldown in seconds (for HUD display)
  const [permanentCoins, setPermanentCoins] = useState(0);
  const [freeLookMode, setFreeLookMode] = useState(false); // Ctrl/Cmd toggle to lock cursor at center for aiming
  const [mousePosition, setMousePosition] = useState({ x: window.innerWidth / 2, y: window.innerHeight / 2 });


  // =====================================================================
  // FIRE RATE SYSTEM - Weapon-specific cooldowns (prevents rapid-fire)
  // =====================================================================
  // lastShotTimeRef: Stores the timestamp (performance.now() in ms) of the last shot fired.
  // fireRateSeconds: Time in seconds between shots. Lower = faster firing.
  // To fire: (performance.now() - lastShotTimeRef.current) must be >= fireRateSeconds * 1000
  const lastShotTimeRef = useRef<number>(0); // Last shot timestamp in ms

  // =====================================================================
  // FIRE RATES - Weapon-specific cooldowns (SIGNIFICANTLY SLOWER for controlled gameplay)
  // Rifle: 2.5 seconds between shots (slow, deliberate)
  // Pistol: 1.5 seconds between shots (moderate)
  // AK-47: 2.0 seconds between shots (heavy, slow)
  // Custom guns use their inherent fireRate stat
  // =====================================================================
  const WEAPON_FIRE_RATES: Record<string, number> = {
    rifle: 2.5,   // Very slow, controlled
    pistol: 1.5,  // Moderate speed
    ak47: 2.0,    // Heavy, deliberate
  };

  // Click-only firing: we only allow handleShoot to run on the edge of a left click.
  // Holding the button will NOT fire extra shots, and it prevents "queued" shots
  // that would otherwise happen when the cooldown ends.
  const leftMousePressedRef = useRef(false);
  
  // =====================================================================
  // CONTINUOUS FIRE TIMER - Forces reload after 5 seconds of shooting
  // Tracks how long the player has been continuously firing
  // =====================================================================
  const continuousFireStartRef = useRef<number>(0); // When continuous fire started
  const lastFireCheckRef = useRef<number>(0); // Last time we checked for forced reload
  const FORCED_RELOAD_TIME = 5000; // 5 seconds of continuous firing forces reload

  // Custom skin colors (local user only)
  const [customSkinColors, setCustomSkinColors] = useState<CustomSkinColors | null>(null);

  const publicSkinColors = null;
  useEffect(() => { setCustomSkinColors(getSkinColors()); }, []);

  // Weapon Inventory State - guns collected go to menu inventory
  const [inventoryGuns, setInventoryGuns] = useState<GunDefinition[]>([]);
  const [gunCollected, setGunCollected] = useState(false);
  const [speedBoostActive, setSpeedBoostActive] = useState(false);
  const [shieldHealth, setShieldHealth] = useState(0);
  const [doubleCoinActive, setDoubleCoinActive] = useState(false);
  
  // Shadow Step State
  const [shadowStepCooldown, setShadowStepCooldown] = useState(0);
  const [isShadowStepping, setIsShadowStepping] = useState(false);
  const [isInvisible, setIsInvisible] = useState(false);
  const shadowStepRef = useRef(false);
  
  // Hazard Zone State
  const [hazardZones, setHazardZones] = useState<HazardZone[]>([]);
  const [activeHazardId, setActiveHazardId] = useState<string | null>(null);
  const [hazardTimer, setHazardTimer] = useState(0);
  const [inHazardZone, setInHazardZone] = useState(false);
  const [currentHazardType, setCurrentHazardType] = useState<'toxic' | 'lava' | 'electric' | 'acid' | null>(null);
  const [hazardEventActive, setHazardEventActive] = useState(false);
  const [hazardsActive, setHazardsActive] = useState(false);
  const lastHazardEntryRef = useRef<number>(0);
  const playerPositionRef = useRef(new THREE.Vector3(0, 1.6, 0));
  // Wall building (solo only: multiplayer walls would not be synced to other players).
  const wallsEnabled = !pvp && !multiplayerSession && !isSpectator;
  const [s1Kills, setS1Kills] = useState(0);
  const wallPlayerRef = useRef<any>({ x: 0, y: 0, r: 10, angle: 0, hp: 1 });
  const wall = useWallLayer(wallPlayerRef, null, s1Kills, touchMode, wallsEnabled);
  useEffect(() => {
    if (!wallsEnabled) return;
    active3DWalls.walls = wall.wallsRef.current; active3DWalls.scale = S1_WALL_SCALE;
    return () => { active3DWalls.walls = null; };
  }, [wallsEnabled]); // eslint-disable-line react-hooks/exhaustive-deps
  
  // Hit marker and damage number state
  const [showHitMarker, setShowHitMarker] = useState(false);
  const [damagePopups, setDamagePopups] = useState<Array<{ id: number; x: number; y: number; damage: number; isKill: boolean }>>([]);
  const damagePopupIdRef = useRef(0);
  
  // Enemy spawn state (for /spawn command)
  const [spawnedEnemyCount, setSpawnedEnemyCount] = useState(0);
  const previousWeaponUnlock = useRef(initialUnlocked);
  
  useEffect(() => {
    if (!isAdmin || !managementSettings) return;
    setFlyMode(managementSettings.fly);
    setSpawnedEnemyCount(managementSettings.extraEnemies);
    setAllUnlocked(managementSettings.unlockWeapons);
    if (previousWeaponUnlock.current !== managementSettings.unlockWeapons) {
      previousWeaponUnlock.current = managementSettings.unlockWeapons;
      setWeaponCollected(managementSettings.unlockWeapons || Boolean(loadoutWeapons?.pistol));
      setHasAK47(managementSettings.unlockWeapons || Boolean(loadoutWeapons?.ak47));
      setPistolAmmo(loadoutWeapons?.pistol?.ammoCapacity ?? (managementSettings.unlockWeapons ? 20 : 0));
      setAk47Ammo(loadoutWeapons?.ak47?.ammoCapacity ?? (managementSettings.unlockWeapons ? 50 : 0));
      if (!managementSettings.unlockWeapons) setCurrentWeapon('rifle');
    }
  }, [isAdmin, managementSettings, loadoutWeapons]);

  // Aimbot refs for enemy tracking
  const aimbotEnemyPosRef = useRef<[number, number, number][]>([]);
  const aimbotEnemyHealthsRef = useRef<number[]>([]);
  
  // Third-person camera refs
  const thirdPersonPlayerPosRef = useRef(new THREE.Vector3(0, 0, 0));
  const thirdPersonPlayerRotRef = useRef(0);

  // Server time stopwatch
  const [serverTime, setServerTime] = useState(0);
  const serverTimeRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Handle gun pickup - adds to inventory for swapping in menu
  const handleGunPickup = useCallback((gun: GunDefinition) => {
    setInventoryGuns(prev => [...prev, gun]);
    setGunCollected(true);
    // Also notify parent to persist the gun
    onGunPickup?.(gun);
    toast({ 
      title: `Picked up ${gun.name}!`, 
      description: `Gun added to your inventory. Swap it in the menu!` 
    });
  }, [onGunPickup]);


  // Initialize hazard zones for hazard mode or admin abuse - spawn close to player
  const initializeHazardZones = useCallback(() => {
    const zones: HazardZone[] = [
      { id: 'zone-1', position: [4, 0, 4], radius: 5, active: false, type: 'lava' },
      { id: 'zone-2', position: [-5, 0, 2], radius: 4, active: false, type: 'electric' },
      { id: 'zone-3', position: [2, 0, -6], radius: 5, active: false, type: 'acid' },
      { id: 'zone-4', position: [-4, 0, -4], radius: 4, active: false, type: 'lava' },
      { id: 'zone-5', position: [6, 0, -2], radius: 3, active: false, type: 'electric' },
      { id: 'zone-6', position: [-2, 0, 6], radius: 4, active: false, type: 'acid' },
    ];
    setHazardZones(zones);
    setHazardsActive(false);
  }, []);

  useEffect(() => {
    if (isHazardMode) {
      initializeHazardZones();
    }
  }, [isHazardMode, initializeHazardZones]);


  // Hazard zone cycling - 10s active, 5s cooldown with proper interval
  useEffect(() => {
    const shouldCycle = (isHazardMode && gameStarted) || hazardEventActive;
    if (!shouldCycle || hazardZones.length === 0) return;

    // Initial activation after 2 seconds
    const initialTimeout = setTimeout(() => {
      setHazardZones(prev => prev.map(zone => ({ ...zone, active: true })));
      setActiveHazardId('all');
      setHazardsActive(true);
      setHazardTimer(10);
    }, 2000);

    // Set up the cycling interval: 15 seconds total (10 active + 5 cooldown)
    const cycleInterval = setInterval(() => {
      setHazardsActive(prev => {
        if (prev) {
          // Was active, now deactivate
          setHazardZones(zones => zones.map(zone => ({ ...zone, active: false })));
          setActiveHazardId(null);
          setHazardTimer(5);
          return false;
        } else {
          // Was inactive, now activate
          setHazardZones(zones => zones.map(zone => ({ ...zone, active: true })));
          setActiveHazardId('all');
          setHazardTimer(10);
          return true;
        }
      });
    }, 10000); // Check every 10 seconds for active phase, will switch

    // More precise cycling with separate timers
    let activeTimeout: ReturnType<typeof setTimeout>;
    let cooldownTimeout: ReturnType<typeof setTimeout>;

    const startActiveCycle = () => {
      setHazardZones(prev => prev.map(zone => ({ ...zone, active: true })));
      setActiveHazardId('all');
      setHazardsActive(true);
      setHazardTimer(10);
      
      activeTimeout = setTimeout(() => {
        setHazardZones(prev => prev.map(zone => ({ ...zone, active: false })));
        setActiveHazardId(null);
        setHazardsActive(false);
        setHazardTimer(5);
        
        cooldownTimeout = setTimeout(startActiveCycle, 5000);
      }, 10000);
    };

    // Clear the simple interval and use the recursive approach
    clearInterval(cycleInterval);
    clearTimeout(initialTimeout);
    
    const startDelay = setTimeout(startActiveCycle, 2000);

    return () => {
      clearTimeout(startDelay);
      clearTimeout(activeTimeout);
      clearTimeout(cooldownTimeout);
      clearInterval(cycleInterval);
    };
  }, [isHazardMode, gameStarted, hazardEventActive, hazardZones.length]);

  // Countdown timer for hazard (visual only)
  useEffect(() => {
    const shouldRun = (isHazardMode || hazardEventActive) && hazardTimer > 0;
    if (!shouldRun) return;

    const interval = setInterval(() => {
      setHazardTimer(prev => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(interval);
  }, [isHazardMode, hazardEventActive, hazardTimer]);

  // Server time stopwatch - starts when game locks
  // Track survive time for quests
  const lastSurviveUpdateRef = useRef<number>(0);
  
  useEffect(() => {
    if (locked) {
      serverTimeRef.current = setInterval(() => {
        setServerTime(prev => {
          const newTime = prev + 1;
          
          // Update survive_time quest progress every 5 seconds to avoid spamming DB
          if (userId && newTime - lastSurviveUpdateRef.current >= 5) {
            lastSurviveUpdateRef.current = newTime;
            
            advanceQuest('survive_time', 5);
          }

          return newTime;
        });
      }, 1000);
    } else {
      if (serverTimeRef.current) {
        clearInterval(serverTimeRef.current);
      }
      setServerTime(0);
      lastSurviveUpdateRef.current = 0;
    }

    return () => {
      if (serverTimeRef.current) {
        clearInterval(serverTimeRef.current);
      }
    };
  }, [locked, userId]);

  // AI Autopilot timer countdown
  useEffect(() => {
    if (!autopilotActive) return;
    
    const interval = setInterval(() => {
      setAutopilotTimeRemaining(prev => {
        const next = prev - 1;
        autopilotTimeRef.current = next;
        if (next <= 0) {
          setAutopilotActive(false);
          toast({ title: '🤖 Autopilot Finished', description: 'AI session complete. Manual control restored.' });
          return 0;
        }
        return next;
      });
    }, 1000);
    
    return () => clearInterval(interval);
  }, [autopilotActive]);

  // Function to start autopilot (called from admin panel via window event)
  useEffect(() => {
    const handleStartAutopilot = (e: CustomEvent<{ goal: string; duration: number }>) => {
      if (playerLevel !== 'owner' && !isFullAdmin) return;
      setAutopilotGoal(e.detail.goal);
      setAutopilotTimeRemaining(e.detail.duration);
      autopilotTimeRef.current = e.detail.duration;
      setAutopilotActive(true);
      setAimbotActive(false); // Disable aimbot when autopilot is on
      toast({ title: '🤖 AI AUTOPILOT ACTIVATED', description: `Goal: ${e.detail.goal} | Duration: ${Math.floor(e.detail.duration / 60)} min` });
    };
    
    const handleStopAutopilot = () => {
      setAutopilotActive(false);
      setAutopilotTimeRemaining(0);
      autopilotTimeRef.current = 0;
      toast({ title: '🤖 Autopilot Stopped', description: 'Manual control restored.' });
    };
    
    window.addEventListener('start-autopilot', handleStartAutopilot as EventListener);
    window.addEventListener('stop-autopilot', handleStopAutopilot);
    
    return () => {
      window.removeEventListener('start-autopilot', handleStartAutopilot as EventListener);
      window.removeEventListener('stop-autopilot', handleStopAutopilot);
    };
  }, [playerLevel, isFullAdmin]);

  useEffect(() => { setPermanentCoins(getWalletCoins()); }, []);

  // Format time as MM:SS
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    if (!locked || pauseMenuOpen || shopOpen || managementOpen) return;
    const shouldApplyDamage = (isHazardMode || hazardEventActive) && inHazardZone && currentHazardType;
    if (!shouldApplyDamage) {
      lastHazardEntryRef.current = 0;
      return;
    }

    // Apply instant damage on first entry
    const now = Date.now();
    if (lastHazardEntryRef.current === 0) {
      lastHazardEntryRef.current = now;
      // Instant damage based on type
      let instantDamage: number;
      switch (currentHazardType) {
        case 'acid':
          instantDamage = 5;
          break;
        case 'electric':
          instantDamage = 55;
          break;
        default: // lava, toxic
          instantDamage = 20;
          break;
      }
      setPlayerHealth(prev => godMode ? prev : Math.max(0, prev - instantDamage));
    }

    // Acid: 5 damage every 0.5 seconds
    // Electric: 55 damage every 2 seconds  
    // Fire/Lava: 20 damage per second
    let damage: number;
    let interval: number;

    switch (currentHazardType) {
      case 'acid':
        damage = 5;
        interval = 500;
        break;
      case 'electric':
        damage = 55;
        interval = 2000;
        break;
      default: // lava, toxic
        damage = 20;
        interval = 1000;
        break;
    }

    const damageInterval = setInterval(() => {
      setPlayerHealth(prev => godMode ? prev : Math.max(0, prev - damage));
    }, interval);

    return () => clearInterval(damageInterval);
  }, [isHazardMode, hazardEventActive, inHazardZone, currentHazardType, locked, pauseMenuOpen, shopOpen, managementOpen]);
  
  // Get current ammo based on weapon
  const currentAmmo = currentWeapon === 'rifle' ? rifleAmmo : currentWeapon === 'pistol' ? pistolAmmo : ak47Ammo;
  const magazineFor = (slot: "rifle" | "pistol" | "ak47") => loadoutWeapons?.[slot]?.ammoCapacity ?? (slot === "rifle" ? 12 : slot === "pistol" ? 20 : 50);
  const maxAmmo = loadoutWeapons?.[currentWeapon]?.ammoCapacity ?? (currentWeapon === 'rifle' ? 12 : currentWeapon === 'pistol' ? 20 : 50);
  const controlsRef = useRef<any>(null);
  const cursorModeRef = useRef(false); // Track cursor mode to prevent full unlock
  
  // Movement state
  const moveForward = useRef(false);
  const moveBackward = useRef(false);
  const moveLeft = useRef(false);
  const moveRight = useRef(false);
  const jump = useRef(false);
  const dash = useRef(false);
  const shadowStep = useRef(false);
  const velocity = useRef(new THREE.Vector3());
  const direction = useRef(new THREE.Vector3());

  // Reload state
  const [isReloading, setIsReloading] = useState(false);
  const [reloadProgress, setReloadProgress] = useState(0);
  const reloadTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // =====================================================================
  // getFireRateSeconds - Returns the fire rate (seconds between shots) for current weapon
  // This is the SINGLE SOURCE OF TRUTH for fire rate
  // =====================================================================
  const getFireRateSeconds = useCallback((): number => {
    // Check if we have a custom gun equipped with its own fire rate
    const equippedGun = loadoutWeapons?.[currentWeapon];
    if (equippedGun?.fireRate) {
      // Custom guns use their fireRate stat (shots per second, invert for cooldown)
      return 1 / equippedGun.fireRate;
    }
    // Use weapon-specific cooldowns from WEAPON_FIRE_RATES
    return WEAPON_FIRE_RATES[currentWeapon] || 1.0;
  }, [currentWeapon, loadoutWeapons]);

  // Get reload time based on weapon type
  const getReloadTime = useCallback((): number => {
    const equippedGun = loadoutWeapons?.[currentWeapon];
    if (equippedGun) {
      return equippedGun.reloadTime;
    }
    // Default reload times
    switch (currentWeapon) {
      case 'rifle': return 3;
      case 'pistol': return 2;
      case 'ak47': return 3.5;
    }
  }, [currentWeapon, loadoutWeapons]);

  // Get weapon type from name for cooldown and scope behavior
  const getWeaponType = useCallback((): 'sniper' | 'shotgun' | 'smg' | 'rifle' | 'pistol' | 'lmg' => {
    const equippedGun = loadoutWeapons?.[currentWeapon];
    if (!equippedGun) {
      // Default weapon types
      if (currentWeapon === 'rifle') return 'rifle';
      if (currentWeapon === 'pistol') return 'pistol';
      return 'rifle'; // ak47 treated as rifle
    }
    
    const name = equippedGun.name.toLowerCase();
    if (name.includes('sniper') || name.includes('bolt')) return 'sniper';
    if (name.includes('shotgun')) return 'shotgun';
    if (name.includes('smg') || name.includes('vector')) return 'smg';
    if (name.includes('lmg') || name.includes('minigun') || name.includes('support')) return 'lmg';
    if (name.includes('pistol') || name.includes('revolver') || name.includes('deagle')) return 'pistol';
    return 'rifle';
  }, [currentWeapon, loadoutWeapons]);

  const handleShoot = useCallback(() => {
    if (wall.buildModeRef.current) return; // build mode: no shooting
    // CRITICAL GATE 1: Absolutely NO shooting while reloading - this is the highest priority check
    if (isReloading) {
      console.log('[SHOOT] BLOCKED: Currently reloading');
      return;
    }
    
    // Gate 2: Must be in game, not spectating, shop closed, game started
    if (!locked || isSpectator || shopOpen || pauseMenuOpen || managementOpen || playerHealth <= 0 || !gameStarted) return;
    
    // Gate 3: Must have ammo
    if (currentAmmo <= 0) {
      playEmptyClickSound();
      return;
    }

    // =====================================================================
    // FIRE RATE ENFORCEMENT (Timestamp-based - this is the key fix!)
    // Check if enough time has passed since the last shot
    // =====================================================================
    const now = performance.now();
    const fireRateMs = getFireRateSeconds() * 1000; // Convert seconds to milliseconds
    const timeSinceLastShot = now - lastShotTimeRef.current;
    
    // If not enough time has passed, block the shot (this prevents rapid-fire)
    if (timeSinceLastShot < fireRateMs) {
      return; // Fire rate not yet expired - do nothing
    }
    
    // =====================================================================
    // FIRE THE SHOT - All checks passed
    // =====================================================================
    
    // Record this shot's timestamp immediately (before any async operations)
    lastShotTimeRef.current = now;
    
    // Decrement ammo for current weapon
    if (currentWeapon === 'rifle') {
      setRifleAmmo(prev => prev - 1);
    } else if (currentWeapon === 'pistol') {
      setPistolAmmo(prev => prev - 1);
    } else {
      setAk47Ammo(prev => prev - 1);
    }
    
    // =====================================================================
    // CONTINUOUS FIRE TRACKING - Force reload after 5 seconds
    // =====================================================================
    if (continuousFireStartRef.current === 0) {
      continuousFireStartRef.current = now;
    }
    
    // Check if we've been firing continuously for too long
    const continuousFireTime = now - continuousFireStartRef.current;
    if (continuousFireTime >= FORCED_RELOAD_TIME && currentAmmo > 0) {
      // Force reload after 5 seconds of continuous shooting
      console.log('[SHOOT] FORCED RELOAD: Continuous fire exceeded 5 seconds');
      continuousFireStartRef.current = 0; // Reset timer
      // Trigger forced reload after this shot
      setTimeout(() => {
        if (!isReloading) {
          setIsReloading(true);
          setReloadProgress(0);
          playReloadSound();
          
          const reloadTime = getReloadTime();
          const reloadStartTime = Date.now();
          
          const updateReloadProgress = () => {
            const elapsed = (Date.now() - reloadStartTime) / 1000;
            const progress = Math.min(1, elapsed / reloadTime);
            setReloadProgress(progress);
            
            if (progress < 1) {
              reloadTimeoutRef.current = setTimeout(updateReloadProgress, 50);
            } else {
              setIsReloading(false);
              setReloadProgress(0);
              if (currentWeapon === 'rifle') setRifleAmmo(magazineFor('rifle'));
              else if (currentWeapon === 'pistol') setPistolAmmo(magazineFor('pistol'));
              else setAk47Ammo(magazineFor('ak47'));
            }
          };
          reloadTimeoutRef.current = setTimeout(updateReloadProgress, 50);
        }
      }, 100);
      return; // Don't continue with this shot
    }
    
    // Trigger shooting animation/effects
    setShooting(true);
    setPlayerShootTrigger(prev => prev + 1);
    playShootSound();
    
    // Set cooldown state for HUD display (visual feedback only)
    setShootingCooldown(getFireRateSeconds());
    
    // Clear shooting animation after a short delay
    setTimeout(() => setShooting(false), 100);
    
  }, [
    locked,
    isSpectator,
    shopOpen,
    pauseMenuOpen,
    managementOpen,
    playerHealth,
    gameStarted,
    isReloading,
    currentAmmo,
    currentWeapon,
    getFireRateSeconds,
  ]);

  const handleReload = () => {
    if (currentAmmo >= maxAmmo || isReloading) return;
    
    setIsReloading(true);
    setReloadProgress(0);
    playReloadSound();
    
    const reloadTime = getReloadTime();
    const startTime = Date.now();
    
    // Animate reload progress
    const updateProgress = () => {
      const elapsed = (Date.now() - startTime) / 1000;
      const progress = Math.min(1, elapsed / reloadTime);
      setReloadProgress(progress);
      
      if (progress < 1) {
        reloadTimeoutRef.current = setTimeout(updateProgress, 50);
      } else {
        // Reload complete
        setIsReloading(false);
        setReloadProgress(0);
        if (currentWeapon === 'rifle') {
          setRifleAmmo(magazineFor('rifle'));
        } else if (currentWeapon === 'pistol') {
          setPistolAmmo(magazineFor('pistol'));
        } else {
          setAk47Ammo(magazineFor('ak47'));
        }
      }
    };
    
    reloadTimeoutRef.current = setTimeout(updateProgress, 50);
  };
  
  // Cleanup reload on unmount or weapon switch
  useEffect(() => {
    return () => {
      if (reloadTimeoutRef.current) {
        clearTimeout(reloadTimeoutRef.current);
      }
    };
  }, []);
  
  // Cancel reload on weapon switch
  useEffect(() => {
    if (isReloading) {
      setIsReloading(false);
      setReloadProgress(0);
      if (reloadTimeoutRef.current) {
        clearTimeout(reloadTimeoutRef.current);
      }
    }
  }, [currentWeapon]);

  const updateQuestProgress = useCallback((type: 'kills' | 'collect_coins' | 'damage', amount: number) => {
    advanceQuest(type, amount);
  }, []);

  const handleHit = () => {
    if (isSpectator || pvp) return;
    setS1Kills(k => k + 1);
    earnedScoreRef.current += 10;
    // Coin frenzy (anniversary or Coin Frenzy live event): 5x coins per kill.
    const coinAmount = (doubleCoinActive ? 20 : 10) * liveEffects().shooterCoinMult;
    setScore(prev => prev + 10 * scoreMultiplier);
    setCoins(prev => prev + coinAmount);
    setCoinsEarnedThisSession(prev => prev + coinAmount);
    
    // Update quest progress for kills
    updateQuestProgress('kills', 1);
    temporaryKillRef.current?.();
    updateQuestProgress('collect_coins', coinAmount);
  };

  const handlePlayerHit = () => {
    if (wallsEnabled && matchPotionActive("invisibility")) return;
    // Shield absorbs damage first
    if (shieldHealth > 0) {
      const damage = 10;
      const absorbed = Math.min(shieldHealth, damage);
      const remaining = damage - absorbed;
      setShieldHealth(prev => prev - absorbed);
      if (remaining > 0) {
        setPlayerHealth(prev => godMode ? prev : Math.max(0, prev - remaining));
      }
      if (shieldHealth - absorbed <= 0) {
        toast({ title: "Shield Broken!", description: "Your shield has been destroyed" });
      }
      return;
    }
    
    setPlayerHealth(prev => godMode ? prev : Math.max(0, prev - 10));
  };

  // Handle damage dealt to enemies - show hit marker and damage popup
  const handleDamageDealt = useCallback((damage: number, position: [number, number, number], isKill: boolean) => {
    // Show hit marker
    setShowHitMarker(true);
    
    // Add damage popup at screen center (since we don't have world-to-screen conversion readily available)
    const popupId = damagePopupIdRef.current++;
    setDamagePopups(prev => [
      ...prev,
      {
        id: popupId,
        x: window.innerWidth / 2 + (Math.random() - 0.5) * 100,
        y: window.innerHeight / 2 - 50 + (Math.random() - 0.5) * 50,
        damage,
        isKill,
      }
    ]);
  }, []);

  const removeDamagePopup = useCallback((id: number) => {
    setDamagePopups(prev => prev.filter(p => p.id !== id));
  }, []);

  const handleWeaponPickup = () => {
    if (!weaponCollected) {
      setWeaponCollected(true);
      setPistolAmmo(magazineFor('pistol'));
    }
  };

  const handleOpenShop = () => {
    setShopOpen(true);
    if (controlsRef.current) {
      controlsRef.current.unlock();
    }
  };

  const handleCloseShop = () => {
    setShopOpen(false);
  };

  const handleBuyMinion = () => {
    if (coins >= 50) {
      setCoins(prev => prev - 50);
      setMinionCount(prev => prev + 1);
    }
  };

  const handleBuyAK47 = () => {
    if (coins >= 500 && !hasAK47) {
      setCoins(prev => prev - 500);
      setHasAK47(true);
      setAk47Ammo(magazineFor('ak47'));
    }
  };

  // Handle buying abilities from the ability shop
  const handleBuyAbility = useCallback((ability: Ability) => {
    if (coins >= ability.price && !ownedAbilities.includes(ability.id)) {
      setCoins(prev => prev - ability.price);
      setOwnedAbilities(prev => [...prev, ability.id]);
      toast({ 
        title: `Purchased ${ability.name}!`, 
        description: `Added to your inventory. Press \` or ~ to use it!` 
      });
    }
  }, [coins, ownedAbilities]);

  const handleToggleUnlock = () => {
    setAllUnlocked(prev => {
      const newValue = !prev;
      if (newValue) {
        // Enable all unlocks
        setWeaponCollected(true);
        setHasAK47(true);
        setPistolAmmo(magazineFor('pistol'));
        setAk47Ammo(magazineFor('ak47'));
        setCoins(9999);
      } else {
        // Disable unlocks - reset to normal state
        setWeaponCollected(false);
        setHasAK47(false);
        setPistolAmmo(0);
        setAk47Ammo(0);
        setCoins(0);
        setCurrentWeapon('rifle');
      }
      return newValue;
    });
  };

  const handleToggleFly = () => {
    setFlyMode(prev => !prev);
  };

  // Store shooting callback in ref to prevent stale closures in window event listeners
  const handleShootRef = useRef(handleShoot);
  useEffect(() => { handleShootRef.current = handleShoot; }, [handleShoot]);
  
  // Sync cursorMode state to the existing cursorModeRef for stable access
  useEffect(() => { cursorModeRef.current = cursorMode; }, [cursorMode]);

  // =====================================================================
  // Mouse handlers - STRICT shooting prevention during reload and cooldown
  // =====================================================================
  const handleMouseDown = useCallback((e: MouseEvent | React.MouseEvent) => {
    // CRITICAL: Absolutely block all mouse clicks during reload - FIRST CHECK
    if (isReloading) {
      console.log('[MOUSE] BLOCKED: Reloading active');
      return; // No exceptions - cannot shoot while reloading
    }
    
    // Don't shoot if cursor mode is active or clicking on buttons
    if (cursorModeRef.current) return;
    if ((e.target as HTMLElement).closest('[data-shop-button]')) return;
    
    // Right click is for looking around, not shooting - ignore it here
    if (e.button === 2) {
      return;
    }
    
    // Left click shoots - STRICTLY ONCE per click (no held-button firing)
    if (e.button === 0) {
      // CRITICAL: Block rapid clicks - check cooldown using getFireRateSeconds
      const now = performance.now();
      const timeSinceLastShot = now - lastShotTimeRef.current;
      // Use the weapon-specific fire rate instead of hardcoded value
      const fireRateMs = getFireRateSeconds() * 1000;
      if (timeSinceLastShot < fireRateMs) {
        return; // Still in cooldown - block click
      }
      
      if (leftMousePressedRef.current) return;
      leftMousePressedRef.current = true;
      handleShootRef.current();
    }
  }, [isReloading, currentWeapon, getFireRateSeconds]); // Include isReloading and currentWeapon in deps

  const handleMouseUp = useCallback((e: MouseEvent | React.MouseEvent) => {
    // Release left click so the next click can fire.
    if (e.button === 0) {
      leftMousePressedRef.current = false;
      // Reset continuous fire timer when mouse is released
      continuousFireStartRef.current = 0;
    }
  }, []); // Stable - no deps

  // IMPORTANT: attach mouse shooting listeners ONCE so gameplay state updates
  // (ammo, cooldown, etc.) can't accidentally create duplicate listeners.
  useEffect(() => {
    window.addEventListener('mousedown', handleMouseDown as any);
    window.addEventListener('mouseup', handleMouseUp as any);
    return () => {
      window.removeEventListener('mousedown', handleMouseDown as any);
      window.removeEventListener('mouseup', handleMouseUp as any);
    };
  }, [handleMouseDown, handleMouseUp]);

  // Mouse movement for looking around is handled by RightClickLookControls

  // PvP: health always mirrors the host's authoritative state.
  const pvpMe = pvp?.me;
  useEffect(() => { if (pvpMe) setPlayerHealth(pvpMe.hp); }, [pvpMe]);
  useEffect(() => {
    if (!pvpMe) return;
    earnedScoreRef.current = Math.max(earnedScoreRef.current, pvpMe.kills * 10);
    setScore(pvpMe.kills * 10 * scoreMultiplier);
  }, [pvpMe?.kills, scoreMultiplier]);
  const pvpDead = Boolean(pvp && pvpMe && !pvpMe.alive);
  const requestRespawnRef = useRef(pvp?.requestRespawn);
  requestRespawnRef.current = pvp?.requestRespawn;
  useEffect(() => {
    if (!pvpDead) return;
    let interval: ReturnType<typeof setInterval> | null = null;
    const start = setTimeout(() => { requestRespawnRef.current?.(); interval = setInterval(() => requestRespawnRef.current?.(), 1000); }, 2100);
    return () => { clearTimeout(start); if (interval) clearInterval(interval); };
  }, [pvpDead]);
  const sendMoveRef = useRef(pvp?.sendMove);
  sendMoveRef.current = pvp?.sendMove;
  const isPvp = Boolean(pvp);
  useEffect(() => {
    if (!isPvp) return;
    const id = setInterval(() => {
      const pos = controlsRef.current?.getObject?.()?.position;
      if (pos) sendMoveRef.current?.(pos.x, pos.y, pos.z);
    }, 100);
    return () => clearInterval(id);
  }, [isPvp]);
  const pvpTargets = useMemo(() => (pvp?.others || []).filter(o => o.alive).map(o => ({ id: o.id, userId: o.id, position: new THREE.Vector3(o.x, o.y - 1.6, o.z) })), [pvp?.others]);

  // Respawn when health reaches 0
  useEffect((): void | (() => void) => {
    if (playerHealth <= 0) {
      void checkpointScore(earnedScoreRef.current).catch(() => {});
      const respawnTimer = setTimeout(() => {
        if (!isPvp) setPlayerHealth(100);
        setDashCooldown(0);
        setRifleAmmo(magazineFor('rifle'));
        if (weaponCollected) setPistolAmmo(magazineFor('pistol'));
        if (hasAK47) setAk47Ammo(magazineFor('ak47'));
        setCurrentWeapon('rifle');
        if (!isPvp) setScore(0);
        // Keep coins on death
        if (controlsRef.current) {
          controlsRef.current.unlock();
        }
      }, 2000);
      return () => clearTimeout(respawnTimer);
    }
  }, [playerHealth]);
  // Movement controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't process game keys if typing in an input or textarea
      const activeElement = document.activeElement;
      const isTyping = activeElement?.tagName === 'INPUT' || activeElement?.tagName === 'TEXTAREA';
      
      if (managementOpen || (!locked && !(pauseMenuOpen && e.key === 'Escape')) || chatFocused || isTyping) return;
      
      switch (e.key.toLowerCase()) {
        case 'w':
          moveForward.current = true;
          break;
        case 's':
          moveBackward.current = true;
          break;
        case 'm':
          if (!gameStarted && !isSpectator) {
            setGameStarted(true);
          }
          break;
        case 'a':
          moveLeft.current = true;
          break;
        case 'd':
          moveRight.current = true;
          break;
        case 'r':
          handleReload();
          break;
        case ' ':
          jump.current = true;
          break;
        case 'shift':
          if (dashCooldown === 0) {
            dash.current = true;
          }
          break;
        case '1':
          setCurrentWeapon('rifle');
          break;
        case '2':
          if (weaponCollected) {
            setCurrentWeapon('pistol');
          }
          break;
        case '3':
          if (hasAK47) {
            setCurrentWeapon('ak47');
          }
          break;
        case 'tab':
          e.preventDefault();
          setControlsPanelOpen(prev => !prev);
          break;
        case 'escape':
          if (shopOpen) {
            handleCloseShop();
          } else if (pauseMenuOpen) {
            // Resume game from pause menu
            setPauseMenuOpen(false);
            if (controlsRef.current) {
              controlsRef.current.lock();
            }
          } else if (cursorMode) {
            // Exit cursor mode, re-lock controls
            setCursorMode(false);
            cursorModeRef.current = false;
            if (controlsRef.current) {
              controlsRef.current.lock();
            }
          } else if (locked && !shopOpen) {
            // Open pause menu
            setPauseMenuOpen(true);
            if (controlsRef.current) {
              controlsRef.current.unlock();
            }
          }
          break;
        case 'q':
          // Q is the wall-building key when walls are on (Ctrl still toggles the pointer).
          if (wallsEnabled) break;
          // Q key toggles cursor mode (pointer lock/unlock for free look)
          if (!cursorMode) {
            setCursorMode(true);
            cursorModeRef.current = true;
            if (controlsRef.current) {
              controlsRef.current.unlock();
            }
          } else {
            setCursorMode(false);
            cursorModeRef.current = false;
            if (controlsRef.current) {
              controlsRef.current.lock();
            }
          }
          break;
        case 'control':
        case 'meta':
          // Ctrl/Cmd toggles free look mode (cursor locked at center for precise aiming)
          // This does NOT lock movement - only the cursor position
          {
            const center = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
            setMousePosition(center);
            setFreeLookMode(prev => !prev);
          }
          break;
        case 'v':
          if (!shopOpen) {
            handleOpenShop();
          }
          break;
        case 'h':
          // Return to home menu
          if (onBackToMenu) {
            if (controlsRef.current) {
              controlsRef.current.unlock();
            }
            // Save earned coins to profile
            if (coinsEarnedThisSession > 0) {
              onSaveCoins?.(coinsEarnedThisSession);
            }
            void backToMenu();
          }
          break;
        case 'e':
          // Shadow Step ability - teleport forward while becoming briefly invisible
          if (shadowStepCooldown === 0 && !isShadowStepping && gameStarted && !isSpectator) {
            shadowStep.current = true;
          }
          break;
        case 'f1':
          setPerspective(1);
          break;
        case 'f2':
          setPerspective(2);
          break;
        case 'f3':
          setPerspective(3);
          break;
        case '`':
        case '~':
          // Toggle inventory
          setInventoryOpen(prev => !prev);
          break;
        case 'f9':
          // Toggle aimbot (owner only)
          if (playerLevel === 'owner' || isFullAdmin) {
            setAimbotActive(prev => {
              const next = !prev;
              toast({ title: next ? '🎯 AIMBOT ENABLED' : '🎯 Aimbot Disabled', description: next ? 'AI is now playing for you' : 'Manual control restored' });
              return next;
            });
          }
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      switch (e.key.toLowerCase()) {
        case 'w':
          moveForward.current = false;
          break;
        case 's':
          moveBackward.current = false;
          break;
        case 'a':
          moveLeft.current = false;
          break;
        case 'd':
          moveRight.current = false;
          break;
        case ' ':
          jump.current = false;
          break;
        case 'shift':
          dash.current = false;
          break;
      }
    };

    const handleMouseMoveForCrosshair = (e: MouseEvent) => {
      // Only update crosshair position when not in pointer lock (right-click look)
      if (!document.pointerLockElement) {
        setMousePosition({ x: e.clientX, y: e.clientY });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMoveForCrosshair);
    
    // Prevent context menu on right-click
    const preventContextMenu = (e: MouseEvent) => e.preventDefault();
    window.addEventListener('contextmenu', preventContextMenu);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMoveForCrosshair);
      window.removeEventListener('contextmenu', preventContextMenu);
    };
  }, [locked, weaponCollected, hasAK47, shopOpen, pauseMenuOpen, managementOpen, currentAmmo, maxAmmo, currentWeapon, gameStarted, isSpectator, flyMode, chatFocused, shadowStepCooldown, isShadowStepping]);

  // Dash cooldown management
  useEffect(() => {
    if (!locked) return;
    
    const interval = setInterval(() => {
      setDashCooldown(prev => {
        if (prev > 0) {
          return Math.max(0, prev - 2);
        }
        return prev;
      });
    }, 50);
    
    return () => clearInterval(interval);
  }, [locked]);

  // Shadow Step cooldown management
  useEffect(() => {
    if (!locked || shadowStepCooldown <= 0) return;
    
    const interval = setInterval(() => {
      setShadowStepCooldown(prev => Math.max(0, prev - 0.1));
    }, 100);
    
    return () => clearInterval(interval);
  }, [locked, shadowStepCooldown]);

  // Shooting cooldown management - runs every frame (~16ms) for smooth countdown
  // Shooting cooldown countdown - uses refs to avoid closure issues
  const cooldownStartRef = useRef(0);
  const cooldownValueRef = useRef(0);
  
  useEffect(() => {
    if (shootingCooldown <= 0) return;
    
    // Track the initial cooldown value when it starts
    if (cooldownValueRef.current === 0 || shootingCooldown > cooldownValueRef.current) {
      cooldownStartRef.current = performance.now();
      cooldownValueRef.current = shootingCooldown;
    }
    
    let animationId: number;
    
    const frame = () => {
      const elapsed = (performance.now() - cooldownStartRef.current) / 1000;
      const remaining = Math.max(0, cooldownValueRef.current - elapsed);
      
      if (remaining <= 0) {
        setShootingCooldown(0);
        cooldownValueRef.current = 0;
      } else {
        setShootingCooldown(remaining);
        animationId = requestAnimationFrame(frame);
      }
    };
    
    animationId = requestAnimationFrame(frame);
    return () => {
      if (animationId) cancelAnimationFrame(animationId);
    };
  }, [shootingCooldown > 0]);

  // Caps Lock zoom toggle
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'CapsLock' && locked && !shopOpen && !chatFocused) {
        setIsZoomed(prev => !prev);
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [locked, shopOpen, chatFocused]);

  // Ambient sound management
  useEffect(() => {
    if (locked) {
      startAmbientSound();
    } else {
      stopAmbientSound();
    }
    
    return () => {
      stopAmbientSound();
    };
  }, [locked]);

  // Touch look handler - rotates camera via euler angles
  const handleTouchLook = useCallback((deltaX: number, deltaY: number) => {
    if (!controlsRef.current) return;
    const camera = controlsRef.current.getObject();
    if (!camera) return;
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    euler.setFromQuaternion(camera.quaternion);
    euler.y -= deltaX * 0.004;
    euler.x -= deltaY * 0.004;
    euler.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, euler.x));
    camera.quaternion.setFromEuler(euler);
  }, []);

  // Touch movement handler
  const handleTouchMove = useCallback((forward: boolean, backward: boolean, left: boolean, right: boolean) => {
    moveForward.current = forward;
    moveBackward.current = backward;
    moveLeft.current = left;
    moveRight.current = right;
  }, []);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-background" style={{ touchAction: touchMode ? 'none' : 'auto' }}>
      {wallsEnabled && <MatchPotionBelt mode={`shooter1-${mode}`} />}

      {!locked && !pauseMenuOpen && !shopOpen && (
        <div 
          className="absolute inset-0 z-10 flex items-center justify-center bg-background/95 cursor-pointer"
          onClick={() => {
            setLocked(true);
            setGameStarted(true);
            setCursorMode(false);
            cursorModeRef.current = false;
            if (controlsRef.current) {
              controlsRef.current.lock();
            }
          }}
          onTouchStart={touchMode ? (e) => {
            e.preventDefault();
            setLocked(true);
            setGameStarted(true);
            setCursorMode(false);
            cursorModeRef.current = false;
            if (controlsRef.current) {
              controlsRef.current.lock();
            }
          } : undefined}
        >
          <div className="text-center space-y-4">
            <h1 className="text-4xl font-bold text-foreground">FPS SHOOTER</h1>
            <p className="text-muted-foreground">{touchMode ? 'Tap to start' : 'Click anywhere to start'}</p>
            {!touchMode && (
              <div className="text-sm text-muted-foreground space-y-1">
                <p><strong>Movement:</strong> WASD - Move | Space - Jump | Shift - Dash | E - Shadow Step</p>
                <p><strong>Combat:</strong> Left Click - Shoot | R - Reload | 1/2/3 - Switch Weapons</p>
                <p><strong>Camera:</strong> Right Click + Drag - Look Around | F1/F2/F3 - Perspective</p>
                <p><strong>Other:</strong> M - Start Game | V - Shop | C - Chat | H - Home | Ctrl/Q - Toggle Pointer</p>
              </div>
            )}
            {touchMode && (
              <div className="text-sm text-muted-foreground space-y-1">
                <p>🕹️ <strong>Left side:</strong> Joystick to move</p>
                <p>👆 <strong>Right side:</strong> Swipe to look around</p>
                <p>🔴 <strong>Buttons:</strong> Shoot, Jump, Dash, Reload</p>
              </div>
            )}
          </div>
        </div>
      )}

      <Button variant="outline" className="absolute top-4 left-4 z-40" data-shop-button onClick={() => { controlsRef.current?.unlock(); void backToMenu(); }}>Back to Menu</Button>

      {wall.layer}
      <Canvas gl={recordingWebGLContextOptions} camera={{ fov: 75, position: [0, 1.6, 0] }} shadows={!touchMode} dpr={touchMode ? [0.5, 1] : [1, 2]}>
        <Suspense fallback={null}>
          {wallsEnabled && <><Shooter1Walls wall={wall} thirdPerson={perspective === 3} tpPosRef={thirdPersonPlayerPosRef} /><Shooter1PotionTick health={playerHealth} onHealth={setPlayerHealth} active={gameStarted && locked && !pauseMenuOpen && !shopOpen && !managementOpen} /></>}
          <Sky sunPosition={[100, 20, 100]} turbidity={touchMode ? 4 : 8} rayleigh={0.5} />
          
          {/* Enhanced Lighting - reduced in touch mode */}
          <ambientLight intensity={touchMode ? 0.4 : 0.25} color="#8090b0" />
          <directionalLight 
            position={[15, 20, 10]} 
            intensity={1.2} 
            castShadow={!touchMode}
            shadow-mapSize-width={touchMode ? 512 : 2048}
            shadow-mapSize-height={touchMode ? 512 : 2048}
            shadow-camera-far={100}
            shadow-camera-left={-30}
            shadow-camera-right={30}
            shadow-camera-top={30}
            shadow-camera-bottom={-30}
          />
          {!touchMode && (
            <>
              <pointLight position={[0, 8, 0]} intensity={0.4} color="#ffffff" distance={25} />
              <pointLight position={[-15, 4, -15]} intensity={0.3} color="#4080ff" distance={20} />
              <pointLight position={[15, 4, -15]} intensity={0.3} color="#4080ff" distance={20} />
            </>
          )}
          
          {/* Hemisphere light for better ambient */}
          <hemisphereLight args={["#87ceeb", "#1a2a3a", touchMode ? 0.5 : 0.3]} />
          
          <Scene 
            onHit={handleHit} 
            shooting={shooting} 
            onPlayerHit={handlePlayerHit} 
            controlsRef={controlsRef}
            playerShootTrigger={playerShootTrigger}
            spectatorMode={isSpectator || !gameStarted || !locked || pauseMenuOpen || shopOpen || managementOpen}
            paused={!locked || pauseMenuOpen || shopOpen || managementOpen}
            onWeaponPickup={handleWeaponPickup}
            weaponCollected={weaponCollected}
            currentWeapon={currentWeapon}
            weaponDamage={
              // Use custom weapon damage if equipped, otherwise default values (Rifle=1, Pistol=2, AK47=5)
              loadoutWeapons?.[currentWeapon]?.damage ?? 
              (currentWeapon === "rifle" ? 1 : currentWeapon === "pistol" ? 2 : 5)
            }
            mousePosition={mousePosition}
            spawnedEnemyCount={spawnedEnemyCount}
            canvasSize={{ width: window.innerWidth, height: window.innerHeight }}
            onDamageDealt={handleDamageDealt}
            externalEnemyPositionsRef={aimbotEnemyPosRef}
            externalEnemyHealthsRef={aimbotEnemyHealthsRef}
            isPVPMode={isPvp}
            otherPlayerPositions={pvpTargets}
            pvpGunId={loadoutWeapons?.[currentWeapon]?.id ?? `default_${currentWeapon}`}
            onPVPHit={pvp ? (targetId, _damage, gunId) => { if (gunId) pvp.sendShot(targetId, gunId); } : undefined}
          />
          {pvp?.others.filter(o => o.alive).map(o => <RemotePlayer key={o.id} p={o} />)}
          
          {/* AI Aimbot - Owner only */}
          {aimbotActive && !autopilotActive && (
            <Aimbot
              enabled={aimbotActive && gameStarted && playerHealth > 0}
              controlsRef={controlsRef}
              enemyPositionsRef={aimbotEnemyPosRef}
              enemyHealths={aimbotEnemyHealthsRef.current}
              onShoot={() => handleShootRef.current()}
              fireRateSeconds={getFireRateSeconds()}
            />
          )}
          
          {/* AI Autopilot - Owner only, full AI takeover */}
          {autopilotActive && (
            <AIAutopilot
              enabled={autopilotActive && gameStarted && playerHealth > 0}
              controlsRef={controlsRef}
              enemyPositionsRef={aimbotEnemyPosRef}
              enemyHealths={aimbotEnemyHealthsRef.current}
              onShoot={() => handleShootRef.current()}
              fireRateSeconds={getFireRateSeconds()}
              moveForward={moveForward}
              moveBackward={moveBackward}
              moveLeft={moveLeft}
              moveRight={moveRight}
              jump={jump}
              dash={dash}
              timeRemainingRef={autopilotTimeRef}
              goal={autopilotGoal}
              onBuyMinion={handleBuyMinion}
              onBuyAK47={handleBuyAK47}
              onSendMessage={(msg) => {
                window.dispatchEvent(new CustomEvent('autopilot-chat', { detail: msg }));
              }}
              coins={coins}
              hasAK47={hasAK47}
            />
          )}
          
          {/* First person arms and weapon - hidden in 3rd person */}
          {!isSpectator && perspective !== 3 && <Player shooting={shooting} perspective={perspective} currentWeapon={currentWeapon} loadoutWeapons={loadoutWeapons} />}
          
          {/* 3rd Person Player Model - visible when F3 is pressed */}
          {!isSpectator && perspective === 3 && (
            <PlayerModel 
              controlsRef={controlsRef} 
              isMoving={moveForward.current || moveBackward.current || moveLeft.current || moveRight.current}
              currentWeapon={currentWeapon}
              playerPositionRef={thirdPersonPlayerPosRef}
              playerRotationRef={thirdPersonPlayerRotRef}
              isThirdPerson={true}
              // If equipped skin is a DB public skin (uuid), render via customColors
              // to support arbitrary released skin palettes.
              skinId={/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(currentSkin) ? 'custom' : currentSkin}
              customColors={/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(currentSkin)
                ? publicSkinColors
                : (currentSkin === 'custom' ? customSkinColors : undefined)}
            />
          )}
          
          {/* Third Person Camera - positions camera behind player */}
          <ThirdPersonCamera
            controlsRef={controlsRef}
            enabled={perspective === 3 && !isSpectator}
            orbitEnabled={cursorMode}
            playerPositionRef={thirdPersonPlayerPosRef}
            playerRotationRef={thirdPersonPlayerRotRef}
            freeLookMode={cursorMode}
          />
          
          {/* Zoom camera for scope effect */}
          <ZoomCamera isZoomed={isZoomed} weaponType={getWeaponType()} />
          
          <Movement
            controlsRef={controlsRef}
            moveForward={moveForward}
            moveBackward={moveBackward}
            moveLeft={moveLeft}
            moveRight={moveRight}
            jump={jump}
            dash={dash}
            shadowStep={shadowStep}
            onDashUsed={() => setDashCooldown(100)}
            onShadowStep={(cooldown, stepping, invisible) => {
              setShadowStepCooldown(cooldown);
              setIsShadowStepping(stepping);
              setIsInvisible(invisible);
            }}
            velocity={velocity}
            direction={direction}
            perspective={perspective}
            spectatorMode={isSpectator}
            flyMode={flyMode}
            speedBoostActive={speedBoostActive}
            playerPositionRef={thirdPersonPlayerPosRef}
            playerRotationRef={thirdPersonPlayerRotRef}
            movementLocked={!locked || pauseMenuOpen || shopOpen || managementOpen}
          />
          
          <RightClickLookControls
            ref={controlsRef}
            enabled={!pauseMenuOpen && !shopOpen && !managementOpen}
            onLock={() => {
              setLocked(true);
              setGameStarted(true);
            }}
            onUnlock={() => {
              if (!cursorModeRef.current) {
                setLocked(false);
              }
            }}
            onMousePositionChange={(x, y) => setMousePosition({ x, y })}
            freeLookMode={freeLookMode}
          />
          
          {/* Single Gun Pickup on the ground */}
          <GunPickupManager 
            onPickup={handleGunPickup}
            collected={gunCollected}
          />
          
          {/* Hazard Zones - show in hazard mode OR during hazard event */}
          {(isHazardMode || hazardEventActive) && hazardZones.map(zone => (
            <HazardZoneVisual key={zone.id} zone={zone} />
          ))}

          {/* Hazard Zone Collision Checker */}
          {(isHazardMode || hazardEventActive) && (
            <HazardZoneChecker
              controlsRef={controlsRef}
              hazardZones={hazardZones}
              onInHazard={setInHazardZone}
              onHazardType={setCurrentHazardType}
              playerPositionRef={playerPositionRef}
            />
          )}
        </Suspense>
      </Canvas>

      {locked && playerHealth > 0 && !isSpectator && (
        <>
        {/* Mouse-following crosshair - visible in 1st/2nd person when not holding right-click */}
        {perspective !== 3 && (
          <div 
            className="crosshair pointer-events-none"
            style={{
              position: 'fixed',
              left: mousePosition.x - 8,
              top: mousePosition.y - 8,
              zIndex: 50
            }}
          >
            <div className="relative w-4 h-4">
              <div className="absolute top-1/2 left-0 w-full h-0.5 bg-primary -translate-y-1/2" />
              <div className="absolute top-0 left-1/2 w-0.5 h-full bg-primary -translate-x-1/2" />
            </div>
          </div>
        )}
          
          <HUD 
            ammo={currentAmmo} 
            score={score} 
            dashCooldown={dashCooldown}
            playerHealth={playerHealth}
            shooting={shooting}
            perspective={perspective}
            currentWeapon={currentWeapon}
            weaponCollected={weaponCollected}
            coins={coins}
            onOpenShop={handleOpenShop}
            hasAK47={hasAK47}
            maxAmmo={maxAmmo}
            onBackToMenu={backToMenu}
            cursorMode={cursorMode}
            shadowStepCooldown={shadowStepCooldown}
            isShadowStepping={isShadowStepping}
            loadoutWeapons={loadoutWeapons}
            onOpenControls={() => setControlsPanelOpen(true)}
            shootingCooldown={shootingCooldown}
            isZoomed={isZoomed}
            freeLookMode={freeLookMode}
            isReloading={isReloading}
            reloadProgress={reloadProgress}
          />

          {/* Controls Panel */}
          <ControlsPanel 
            isOpen={controlsPanelOpen} 
            onClose={() => setControlsPanelOpen(false)} 
          />

          {/* Scope Overlay when zoomed */}
          <ScopeOverlay 
            isZoomed={isZoomed}
            weaponType={getWeaponType()}
            equippedGun={loadoutWeapons?.[currentWeapon] || null}
            shootingCooldown={shootingCooldown}
            maxCooldown={getFireRateSeconds()}
          />

          {/* Active Buffs Indicators */}
          <div className="fixed top-20 right-4 z-20 flex flex-col gap-2">
            {autopilotActive && (
              <div className="px-3 py-2 rounded-lg bg-purple-600/90 text-white text-sm font-bold flex items-center gap-2 animate-pulse border border-purple-400">
                <span>🤖</span> AI AUTOPILOT ({Math.floor(autopilotTimeRemaining / 60)}:{(autopilotTimeRemaining % 60).toString().padStart(2, '0')})
              </div>
            )}
            {aimbotActive && !autopilotActive && (
              <div className="px-3 py-2 rounded-lg bg-red-600/90 text-white text-sm font-bold flex items-center gap-2 animate-pulse border border-red-400">
                <span>🎯</span> AIMBOT ACTIVE
              </div>
            )}
            {speedBoostActive && (
              <div className="px-3 py-2 rounded-lg bg-accent/80 text-accent-foreground text-sm font-bold flex items-center gap-2">
                <span>⚡</span> Speed Boost
              </div>
            )}
            {shieldHealth > 0 && (
              <div className="px-3 py-2 rounded-lg bg-primary/80 text-primary-foreground text-sm font-bold flex items-center gap-2">
                <span>🛡️</span> Shield: {shieldHealth}
              </div>
            )}
            {doubleCoinActive && (
              <div className="px-3 py-2 rounded-lg bg-secondary/80 text-secondary-foreground text-sm font-bold flex items-center gap-2">
              <span>💰</span> 2x Coins
              </div>
            )}
          </div>

          {/* Inventory Panel - Toggle with ` or ~ */}
          {inventoryOpen && (
            <div className="fixed top-20 left-4 z-30 w-96 bg-background/95 backdrop-blur-sm border border-border rounded-lg p-4 max-h-[70vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-bold text-lg">⚡ Inventory</h3>
                <button 
                  onClick={() => setInventoryOpen(false)}
                  className="text-muted-foreground hover:text-foreground"
                >✕</button>
              </div>
              <p className="text-xs text-muted-foreground mb-3">Press ` or ~ to toggle | Press 1-9 to select ability slot</p>
              
              {/* Abilities from database */}
              <Inventory 
                items={inventoryItems.items}
                selectedSlot={selectedAbilitySlot}
                onUseItem={(item, slot) => {
                  console.log('Using ability:', item.item_name, 'in slot', slot);
                  toast({
                    title: `Activated ${item.item_name}!`,
                    description: 'Ability effect applied!'
                  });
                }}
              />

              {/* Stats */}
              <div className="mt-4 pt-3 border-t border-border text-xs text-muted-foreground">
                <p>💰 Coins: {coins}</p>
                <p>🔫 Weapons Collected: {inventoryGuns.length}</p>
                <p>⚡ Abilities Owned: {inventoryItems.items.filter(i => i.item_type === 'ability').length}</p>
              </div>
            </div>
          )}
          <HitMarker show={showHitMarker} onComplete={() => setShowHitMarker(false)} />
          
          {/* Damage Number Popups */}
          <DamageNumberOverlay popups={damagePopups} onRemove={removeDamagePopup} />

          {/* Touch Controls Overlay */}
          {touchMode && (
            <TouchControls
              onMoveChange={handleTouchMove}
              onJump={() => { jump.current = true; setTimeout(() => { jump.current = false; }, 100); }}
              onDash={() => { if (dashCooldown === 0) { dash.current = true; } }}
              onShoot={() => handleShootRef.current()}
              onReload={handleReload}
              onShadowStep={() => { if (shadowStepCooldown === 0 && !isShadowStepping) shadowStep.current = true; }}
              onOpenShop={handleOpenShop}
              onBackToMenu={backToMenu}
              onWeaponSwitch={(w) => {
                if (w === 'pistol' && !weaponCollected) return;
                if (w === 'ak47' && !hasAK47) return;
                setCurrentWeapon(w);
              }}
              onLookChange={handleTouchLook}
              currentWeapon={currentWeapon}
              weaponCollected={weaponCollected}
              hasAK47={hasAK47}
              dashCooldown={dashCooldown}
              ammo={currentAmmo}
              isReloading={isReloading}
            />
          )}
        </>
      )}
      
      {locked && isSpectator && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 text-center">
          <p className="text-lg font-semibold text-foreground">Spectator Mode</p>
          <p className="text-sm text-muted-foreground">Press Space to fly up, Shift to fly down</p>
        </div>
      )}

      {/* Server Time Stopwatch */}
      {locked && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-30">
          <div className="px-4 py-2 rounded-lg bg-background/80 backdrop-blur-sm border border-border flex items-center gap-2">
            <span className="text-xs text-muted-foreground">⏱️</span>
            <span className="font-mono text-lg font-bold text-foreground">{formatTime(serverTime)}</span>
          </div>
        </div>
      )}
      {/* Pre-game message */}
      {locked && !isSpectator && !gameStarted && playerHealth > 0 && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 text-center bg-background/80 backdrop-blur-sm px-4 py-2 rounded-lg border border-border">
          <p className="text-lg font-semibold text-foreground">Press M to start the game</p>
          <p className="text-sm text-muted-foreground">
            {isHazardMode 
              ? "Hazard Zone Mayhem! Avoid the glowing zones or take damage!"
              : "You can move around freely - enemies won't shoot yet"
            }
          </p>
        </div>
      )}

      {/* Hazard Zone Warning UI - show in hazard mode OR during hazard event */}
      {(isHazardMode || hazardEventActive) && locked && (
        <div className="fixed top-4 right-4 z-30">
          <div className={`px-4 py-3 rounded-lg backdrop-blur-md border ${
            inHazardZone 
              ? currentHazardType === 'acid' 
                ? 'bg-green-500/80 border-green-400 animate-pulse'
                : currentHazardType === 'electric'
                  ? 'bg-cyan-500/80 border-cyan-400 animate-pulse'
                  : 'bg-red-500/80 border-red-400 animate-pulse'
              : activeHazardId 
                ? 'bg-orange-500/60 border-orange-400' 
                : !hazardsActive && hazardTimer > 0
                  ? 'bg-blue-500/60 border-blue-400'
                  : 'bg-background/60 border-border'
          }`}>
            <div className="flex items-center gap-2 text-white">
              <AlertTriangle className={`w-5 h-5 ${inHazardZone ? 'animate-bounce' : ''}`} />
              <div>
                <p className="text-xs font-bold opacity-70 uppercase tracking-wide">
                  {hazardEventActive && !isHazardMode ? '⚡ HAZARD EVENT ⚡' : 'HAZARD MAYHEM'}
                </p>
                {inHazardZone && currentHazardType ? (
                  <>
                    <p className="font-bold text-lg">
                      {currentHazardType === 'acid' && '☠️ ACID BURN!'}
                      {currentHazardType === 'electric' && '⚡ ELECTROCUTED!'}
                      {currentHazardType === 'lava' && '🔥 BURNING!'}
                      {currentHazardType === 'toxic' && '💀 TOXIC!'}
                    </p>
                    <p className="text-xs opacity-80">
                      {currentHazardType === 'acid' && '5 dmg/0.5s - SPREADING!'}
                      {currentHazardType === 'electric' && '55 dmg/2s'}
                      {currentHazardType === 'lava' && '20 dmg/s - SPREADING!'}
                      {currentHazardType === 'toxic' && '20 dmg/s - SPREADING!'}
                    </p>
                  </>
                ) : activeHazardId ? (
                  <>
                    <p className="font-semibold">⚠️ HAZARDS ACTIVE!</p>
                    <p className="text-sm opacity-90">Deactivating in: {hazardTimer}s</p>
                  </>
                ) : !hazardsActive && hazardTimer > 0 ? (
                  <>
                    <p className="font-semibold">💨 Cooldown</p>
                    <p className="text-sm opacity-90">Next wave in: {hazardTimer}s</p>
                  </>
                ) : (
                  <p className="font-medium">Hazards Incoming...</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Death Screen */}
      {locked && playerHealth <= 0 && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-game-danger/20 backdrop-blur-sm">
          <div className="text-center space-y-4 animate-fade-in">
            <h1 className="text-6xl font-bold text-game-danger">YOU DIED</h1>
            <p className="text-xl text-foreground">Respawning...</p>
          </div>
        </div>
      )}

      {/* Shop Modal */}
      {shopOpen && (
        <Shop
          coins={coins}
          onClose={handleCloseShop}
          onBuyMinion={handleBuyMinion}
          onBuyAK47={handleBuyAK47}
          hasAK47={hasAK47}
          minionCount={minionCount}
        />
      )}

      {/* In-game Chat */}
      {locked && (
        <Chat
          isAdmin={isAdmin}
          allUnlocked={allUnlocked}
          flyMode={flyMode}
          onToggleUnlock={handleToggleUnlock}
          onToggleFly={handleToggleFly}
          username={username}
          userId={userId}
          onFocusChange={setChatFocused}
          onSpawnEnemies={(count) => setSpawnedEnemyCount(count)}
        />
      )}

      {/* Pause Menu */}
      {pauseMenuOpen && (
        <PauseMenu
          coins={permanentCoins}
          onResume={() => {
            setPauseMenuOpen(false);
            if (controlsRef.current) {
              controlsRef.current.lock();
            }
          }}
          onBackToMenu={() => {
            setPauseMenuOpen(false);
            if (controlsRef.current) {
              controlsRef.current.unlock();
            }
            // Save earned coins to profile
            if (coinsEarnedThisSession > 0) {
              onSaveCoins?.(coinsEarnedThisSession);
            }
            void backToMenu();
          }}
          onCoinsUpdate={setPermanentCoins}
        />
      )}
      
      {/* Controls Panel */}
      <ControlsPanel isOpen={controlsPanelOpen} onClose={() => setControlsPanelOpen(false)} />

    </div>
  );
};
