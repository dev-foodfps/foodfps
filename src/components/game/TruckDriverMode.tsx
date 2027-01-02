import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ArrowDown, ArrowLeft, ArrowLeftRight, ArrowRight, ArrowUp, Banknote, Building2, CloudRain, Fuel, Gauge, Map, MapPin, Maximize2, Minimize2, Package, Pause, Play, ShieldCheck, Signpost, Sun, TrafficCone, Trophy, Truck, Wrench, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { TruckFineCourt, type TruckFineRecord } from "@/components/game/TruckCourt";
import { toast } from "sonner";

type Phase = "garage" | "pickup" | "loading" | "footPickup" | "returnTruck" | "delivery" | "dropoff" | "footDelivery";
type Weather = "Clear" | "Rain";
type Contract = { id: string; title: string; cargo: string; destination: string; distance: number; payout: number; weight: string; required: number; pickupX: number; pickupZ: number; destinationX: number; destinationZ: number };
type SaveData = { cash: number; deliveries: number; truck: number; engine: number; handling: number; armor: number; fuel: number; damage: number; fines: number };
type Traffic = { z: number; lane: number; targetLane: number; color: string; type: "car" | "van" | "truck"; speed: number };
type FineEvidence = { speed_kmh:number; speed_limit_kmh:number; weather:Weather; traffic_signal:string; x:number; z:number; contract:string };
type SimState = { phase: Phase; speed: number; lane: number; worldDistance: number; distanceLeft: number; fuel: number; damage: number; cargo: number; traffic: Traffic[]; weather: Weather; weatherClock: number; paused: boolean; bumpCooldown: number; crashCooldown: number; footX: number; footZ: number; siteSide: -1 | 1; speedingSeconds: number; fineCooldown: number; stopSignRemaining: number; stopSignDone: boolean; lightRemaining: number; lightDone: boolean; signalClock: number; ownerGreenMode: boolean; worldX: number; worldZ: number; heading: number; targetX: number; targetZ: number; legDistance: number };

const SAVE_KEY = "foodfps_truck_driver_save_v1";
const DEFAULT_SAVE: SaveData = { cash: 4200, deliveries: 0, truck: 0, engine: 0, handling: 0, armor: 0, fuel: 100, damage: 0, fines: 0 };
const TRUCKS = [
  { name: "Atlas Day Cab", description: "Reliable starter rig for local freight.", price: 0, color: "#e9edf3", trailer: "#d5dee9" },
  { name: "Summit Longhaul", description: "More power and a longer-range fuel system.", price: 9000, color: "#438ce0", trailer: "#c8dafa" },
  { name: "Titan Heavy Hauler", description: "Serious torque for the heaviest contracts.", price: 18500, color: "#d99b3e", trailer: "#ead6b6" },
];
const CONTRACTS: Contract[] = [
  { id: "local", title: "Local Supply Run", cargo: "Pallets of general supplies", destination: "Pinecrest Distribution", distance: 1920, payout: 760, weight: "Light load", required: 0, pickupX: -240, pickupZ: -240, destinationX: 720, destinationZ: -720 },
  { id: "timber", title: "Timber Express", cargo: "Lumber and building materials", destination: "North Ridge Depot", distance: 2400, payout: 1450, weight: "Heavy load", required: 0, pickupX: 0, pickupZ: -480, destinationX: 960, destinationZ: 480 },
  { id: "electronics", title: "Electronics Freight", cargo: "Protected electronics", destination: "Metro Logistics Hub", distance: 2640, payout: 2380, weight: "Fragile cargo", required: 5, pickupX: 480, pickupZ: -240, destinationX: -960, destinationZ: -720 },
  { id: "industrial", title: "Industrial Haul", cargo: "Oversized machinery", destination: "Grandworks Freight Yard", distance: 3840, payout: 3650, weight: "Oversized load", required: 10, pickupX: -480, pickupZ: 480, destinationX: 960, destinationZ: -960 },
  { id: "mountain", title: "Mountain Pass Contract", cargo: "Specialist construction equipment", destination: "Summit Works", distance: 4320, payout: 5200, weight: "Specialist cargo", required: 25, pickupX: 720, pickupZ: -480, destinationX: -960, destinationZ: 960 },
];
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
type TrafficAxis = "NS" | "EW";
const getSignalState = (sim: SimState, axis?: TrafficAxis): "GREEN" | "YELLOW" | "RED" => {
  if (sim.ownerGreenMode) return "GREEN";
  const approach = axis ?? (Math.abs(Math.cos(sim.heading)) >= Math.abs(Math.sin(sim.heading)) ? "NS" : "EW");
  const phase = sim.signalClock % 36;
  if (approach === "NS") return phase < 14 ? "GREEN" : phase < 17 ? "YELLOW" : "RED";
  return phase < 17 ? "RED" : phase < 31 ? "GREEN" : phase < 34 ? "YELLOW" : "RED";
};
type NavDirection = "SELECT" | "STRAIGHT" | "LEFT" | "RIGHT" | "ARRIVE";
function getNavigation(sim: SimState): { direction: NavDirection; text: string } {
  if (sim.phase === "garage") return { direction: "SELECT", text: "Choose a contract to begin" };
  const walkingToOffice = sim.phase === "footPickup" || sim.phase === "footDelivery" || sim.phase === "loading" || sim.phase === "dropoff";
  const walkingToTruck = sim.phase === "returnTruck";
  const onFoot = sim.phase === "footPickup" || sim.phase === "footDelivery" || walkingToTruck;
  const fromX = onFoot ? sim.footX : sim.worldX;
  const fromZ = onFoot ? sim.footZ : sim.worldZ;
  const toX = walkingToOffice ? sim.targetX + sim.siteSide * 18 : walkingToTruck ? sim.worldX : sim.targetX;
  const toZ = walkingToOffice ? sim.targetZ - 8.5 : walkingToTruck ? sim.worldZ : sim.targetZ;
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const distance = Math.hypot(dx, dz);
  if (distance < (onFoot ? 3.5 : 14)) {
    return { direction: "ARRIVE", text: walkingToTruck ? "Truck reached · press E to enter" : "Destination reached · follow the interaction prompt" };
  }
  let relative = Math.atan2(dx, -dz) - (onFoot ? 0 : sim.heading);
  while (relative > Math.PI) relative -= Math.PI * 2;
  while (relative < -Math.PI) relative += Math.PI * 2;
  if (Math.abs(relative) < 0.34) return { direction: "STRAIGHT", text: walkingToOffice ? "Walk straight to the glowing entrance" : walkingToTruck ? "Walk straight back to your truck" : "Continue straight on this road" };
  return relative > 0
    ? { direction: "RIGHT", text: walkingToOffice ? "Turn right toward the glowing entrance" : walkingToTruck ? "Turn right toward your truck" : "Turn right at the next street" }
    : { direction: "LEFT", text: walkingToOffice ? "Turn left toward the glowing entrance" : walkingToTruck ? "Turn left toward your truck" : "Turn left at the next street" };
}
const readSave = (): SaveData => {
  try {
    const value = JSON.parse(localStorage.getItem(SAVE_KEY) || "null") as Partial<SaveData> | null;
    if (!value) return DEFAULT_SAVE;
    return {
      cash: Math.max(0, Number(value.cash ?? DEFAULT_SAVE.cash)), deliveries: Math.max(0, Number(value.deliveries ?? 0)),
      truck: clamp(Number(value.truck ?? 0), 0, TRUCKS.length - 1), engine: Math.max(0, Number(value.engine ?? 0)),
      handling: Math.max(0, Number(value.handling ?? 0)), armor: Math.max(0, Number(value.armor ?? 0)),
      fuel: clamp(Number(value.fuel ?? 100), 0, 100), damage: clamp(Number(value.damage ?? 0), 0, 100), fines: Math.max(0, Number(value.fines ?? 0)),
    };
  } catch { return DEFAULT_SAVE; }
};
const TRAFFIC_LANES = Array.from({ length: 11 }, (_, i) => -1200 + i * 240);
const makeTraffic = (): Traffic[] => Array.from({ length: 28 }, (_, i) => {
  const roadX = TRAFFIC_LANES[(i * 3) % TRAFFIC_LANES.length] ?? 0;
  const lane = roadX + (i % 2 ? -5.5 : 5.5);
  return {
    z: -1120 + ((i * 173) % 2240),
    lane,
    targetLane: lane,
    color: ["#d95d55", "#e7b64c", "#e5e9ee", "#6e9a8b", "#8e83bd", "#577b9c", "#d7dce4", "#c27849"][i % 8]!,
    type: i % 9 === 5 ? "van" : i % 11 === 7 ? "truck" : "car",
    speed: 12 + (i % 5) * 2.2,
  };
});

function makeSolidTexture(colorValue: string): THREE.Texture {
  const color = new THREE.Color(colorValue);
  const data = new Uint8Array([
    Math.round(color.r * 255), Math.round(color.g * 255),
    Math.round(color.b * 255), 255,
  ]);
  const texture = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function makeCanvasTexture(canvas: HTMLCanvasElement, fallbackColor: string): THREE.Texture {
  const context = canvas.getContext("2d");
  if (!context) return makeSolidTexture(fallbackColor);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.anisotropy = 1;
  texture.needsUpdate = true;
  return texture;
}

function makeTexture(grass: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = grass ? 512 : 512;
  canvas.height = grass ? 512 : 2048;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    const fallback = makeSolidTexture(grass ? "#597d4d" : "#30363d");
    fallback.wrapS = fallback.wrapT = THREE.RepeatWrapping;
    fallback.repeat.set(grass ? 46 : 1, grass ? 46 : 3);
    return fallback;
  }

  ctx.fillStyle = grass ? "#597d4d" : "#30363d";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const count = grass ? 26000 : 52000;
  for (let i = 0; i < count; i++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    if (grass) {
      const shade = 65 + Math.random() * 90;
      ctx.fillStyle = `rgba(${Math.round(shade * 0.48)}, ${Math.round(shade * 0.82)}, ${Math.round(shade * 0.4)}, ${0.08 + Math.random() * 0.22})`;
      ctx.fillRect(x, y, 1 + Math.random() * 3, 1 + Math.random() * 3);
    } else {
      const shade = 95 + Math.random() * 105;
      const alpha = 0.035 + Math.random() * 0.12;
      ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${alpha})`;
      ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 3);
    }
  }

  if (!grass) {
    // Fine, broken aggregate streaks make the asphalt read as a road surface at a distance.
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * canvas.width;
      const y = Math.random() * canvas.height;
      ctx.strokeStyle = `rgba(12, 16, 20, ${0.04 + Math.random() * 0.1})`;
      ctx.lineWidth = 1 + Math.random() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 8, y + 12 + Math.random() * 75);
      ctx.stroke();
    }
    const vignette = ctx.createLinearGradient(0, 0, canvas.width, 0);
    vignette.addColorStop(0, "rgba(8, 12, 16, 0.2)");
    vignette.addColorStop(0.5, "rgba(8, 12, 16, 0)");
    vignette.addColorStop(1, "rgba(8, 12, 16, 0.2)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const texture = makeCanvasTexture(canvas, grass ? "#597d4d" : "#30363d");
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(grass ? 46 : 1, grass ? 46 : 3);
  return texture;
}

function Tree({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  return <group position={[x, 0, z]} scale={scale}>
    <mesh position={[0, 1.35, 0]} castShadow><cylinderGeometry args={[0.18, 0.28, 2.7, 7]} /><meshStandardMaterial color="#69482f" /></mesh>
    <mesh position={[0, 3.2, 0]} castShadow><coneGeometry args={[1.35, 3.3, 8]} /><meshStandardMaterial color="#26774b" roughness={1} /></mesh>
    <mesh position={[-0.3, 3.8, 0.08]}><coneGeometry args={[0.95, 2.35, 8]} /><meshStandardMaterial color="#328b56" roughness={1} /></mesh>
  </group>;
}
function TownBuilding({ x, z, color = "#aebdca" }: { x: number; z: number; color?: string }) {
  return <group position={[x, 0, z]}>
    <mesh position={[0, 2.5, 0]} castShadow><boxGeometry args={[7.5, 5, 6]} /><meshStandardMaterial color={color} /></mesh>
    <mesh position={[0, 5.2, 0]}><boxGeometry args={[8, 0.45, 6.5]} /><meshStandardMaterial color="#536579" /></mesh>
    {[-2.2, 0, 2.2].map((wx) => <mesh key={wx} position={[wx, 2.9, 3.04]}><boxGeometry args={[1.25, 1.15, 0.08]} /><meshStandardMaterial color="#7db8d4" emissive="#27475b" emissiveIntensity={0.35} /></mesh>)}
    <mesh position={[0, 1.05, 3.08]}><boxGeometry args={[1.4, 2.1, 0.1]} /><meshStandardMaterial color="#76523b" /></mesh>
  </group>;
}
function Pedestrian({ x, z, shirt }: { x: number; z: number; shirt: string }) {
  return <group position={[x, 0, z]}>
    <mesh position={[0, 1.25, 0]}><capsuleGeometry args={[0.28, 0.75, 4, 7]} /><meshStandardMaterial color={shirt} /></mesh>
    <mesh position={[0, 2, 0]}><sphereGeometry args={[0.24, 10, 10]} /><meshStandardMaterial color="#d7a77d" /></mesh>
    {[-0.13, 0.13].map((xPos) => <mesh key={xPos} position={[xPos, 0.45, 0]}><cylinderGeometry args={[0.09, 0.08, 0.65, 7]} /><meshStandardMaterial color="#26384a" /></mesh>)}
  </group>;
}
function GasStation() {
  return <group position={[21, 0, -115]}>
    <mesh position={[0, 3.8, 0]}><boxGeometry args={[10, 0.55, 6]} /><meshStandardMaterial color="#edf2f7" /></mesh>
    {[-3.2, 3.2].map((x) => <mesh key={x} position={[x, 2.4, 0]}><boxGeometry args={[0.24, 3, 0.24]} /><meshStandardMaterial color="#dce5ef" /></mesh>)}
    {[-2, 0, 2].map((x) => <group key={x} position={[x, 0, 2.2]}>
      <mesh position={[0, 0.7, 0]}><boxGeometry args={[0.72, 1.4, 0.55]} /><meshStandardMaterial color="#e8edf2" /></mesh>
      <mesh position={[0, 1.12, 0.3]}><boxGeometry args={[0.35, 0.28, 0.08]} /><meshStandardMaterial color="#2b3541" emissive="#193e55" emissiveIntensity={0.65} /></mesh>
    </group>)}
  </group>;
}
function RoadsideRow({ index }: { index: number }) {
  const z = -236 + index * 17;
  return <group position={[0, 0, z]}>
    {index % 5 === 0 ? <><TownBuilding x={-18 - (index % 3) * 2} z={0} color={index % 2 ? "#b6c0c8" : "#d0b99d"} /><Tree x={17} z={2} scale={0.9} /></> : <><Tree x={-13 - (index % 2) * 3} z={0} scale={0.82 + (index % 3) * 0.14} /><Tree x={14 + (index % 3) * 2} z={-3} scale={0.9 + (index % 2) * 0.22} /></>}
    {index % 4 === 1 && <TownBuilding x={24} z={-4} color="#9eacb9" />}
    {index % 7 === 2 && <Pedestrian x={-10} z={4} shirt={index % 2 ? "#e0a34c" : "#5989ba"} />}
    {index % 6 === 3 && <group position={[11, 0, 2]}>
      <mesh position={[0, 2.1, 0]}><boxGeometry args={[3.3, 2.2, 0.22]} /><meshStandardMaterial color="#235b87" /></mesh>
      <mesh position={[0, 2.1, 0.14]}><boxGeometry args={[2.95, 1.82, 0.06]} /><meshStandardMaterial color="#e9f1f6" /></mesh>
      <mesh position={[0, 2.1, 0.19]}><boxGeometry args={[2.55, 0.12, 0.035]} /><meshStandardMaterial color="#286b9c" /></mesh>
    </group>}
  </group>;
}

function PlayerTruck({ sim, save }: { sim: MutableRefObject<SimState>; save: MutableRefObject<SaveData> }) {
  const root = useRef<THREE.Group>(null);
  const wheels = useRef<(THREE.Mesh | null)[]>([]);
  const decals = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 180;
    const ctx = canvas.getContext("2d");
    if (!ctx) return makeSolidTexture("#eef3f7");
    {
      ctx.fillStyle = "#eef3f7";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#142a40";
      ctx.font = "900 76px Arial";
      ctx.textAlign = "center";
      ctx.fillText("FOODFPS", 320, 92);
      ctx.fillStyle = "#287db5";
      ctx.font = "bold 34px Arial";
      ctx.fillText("FREIGHT  •  LOGISTICS", 320, 142);
    }
    return makeCanvasTexture(canvas, "#eef3f7");
  }, []);
  useEffect(() => () => decals.dispose(), [decals]);

  useFrame((_, dt) => {
    const current = sim.current;
    if (root.current) {
      root.current.visible = true;
      root.current.position.x = current.worldX;
      root.current.position.z = current.worldZ;
      root.current.position.y = 0;
      root.current.rotation.y = -current.heading;
      root.current.rotation.z = THREE.MathUtils.damp(root.current.rotation.z, 0, 4, dt);
    }
    wheels.current.forEach((wheel) => {
      if (wheel) wheel.rotation.x += current.speed * dt * 0.025;
    });
  });

  const truck = TRUCKS[save.current.truck] || TRUCKS[0]!;
  const tireMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: "#171b20", roughness: 0.98 }), []);
  const rimMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: "#aeb9c4", metalness: 0.82, roughness: 0.28 }), []);
  const glassMaterial = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#20394b", metalness: 0.18, roughness: 0.12, clearcoat: 0.9, clearcoatRoughness: 0.12 }), []);
  const metalMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8e9aa5", metalness: 0.82, roughness: 0.32 }), []);

  return <group ref={root} position={[2.8, 0, 4]}>
    {/* Main trailer shell and structural rails */}
    <mesh position={[0, 1.82, 0.68]} castShadow receiveShadow>
      <boxGeometry args={[2.82, 2.65, 5.55]} />
      <meshStandardMaterial color={truck.trailer} metalness={0.16} roughness={0.48} />
    </mesh>
    <mesh position={[0, 3.17, 0.68]} castShadow>
      <boxGeometry args={[2.9, 0.1, 5.64]} />
      <meshStandardMaterial color="#9ba8b3" metalness={0.72} roughness={0.35} />
    </mesh>
    <mesh position={[0, 0.62, 0.68]}>
      <boxGeometry args={[3.0, 0.2, 5.95]} />
      <meshStandardMaterial color="#202a34" metalness={0.48} roughness={0.58} />
    </mesh>
    {[-1, 1].map((side) => <group key={side}>
      {Array.from({ length: 12 }, (_, i) => <mesh key={i} position={[side * 1.425, 1.82, -1.94 + i * 0.47]}>
        <boxGeometry args={[0.045, 2.42, 0.055]} />
        <meshStandardMaterial color="#9eabb6" metalness={0.38} roughness={0.5} />
      </mesh>)}
      <mesh position={[side * 1.44, 0.84, 0.68]}>
        <boxGeometry args={[0.07, 0.18, 5.15]} />
        <meshStandardMaterial color="#e7c75e" emissive="#8d7130" emissiveIntensity={0.16} />
      </mesh>
      <mesh position={[side * 1.435, 2.18, 0.68]} rotation={[0, side * Math.PI / 2, 0]}>
        <planeGeometry args={[3.45, 0.9]} />
        <meshBasicMaterial map={decals} toneMapped={false} />
      </mesh>
    </group>)}

    {/* Rear doors, hinges, lights and reflective safety tape */}
    <mesh position={[0, 1.82, 3.48]}>
      <boxGeometry args={[2.62, 2.48, 0.07]} />
      <meshStandardMaterial color="#c7d2dc" metalness={0.3} roughness={0.56} />
    </mesh>
    {[-0.66, 0.66].map((x) => <mesh key={x} position={[x, 1.82, 3.53]}>
      <boxGeometry args={[0.035, 2.34, 0.035]} />
      <meshStandardMaterial color="#798894" metalness={0.82} roughness={0.3} />
    </mesh>)}
    <mesh position={[0, 1.82, 3.57]}>
      <planeGeometry args={[2.15, 1.02]} />
      <meshBasicMaterial map={decals} toneMapped={false} />
    </mesh>
    <mesh position={[0, 0.48, 3.54]}>
      <boxGeometry args={[2.8, 0.14, 0.12]} />
      <meshStandardMaterial color="#d8dfe5" metalness={0.7} roughness={0.32} />
    </mesh>
    {[-1.06, 1.06].map((x) => <group key={x}>
      <mesh position={[x, 0.78, 3.56]}>
        <boxGeometry args={[0.34, 0.54, 0.09]} />
        <meshStandardMaterial color="#8f2529" emissive="#dc343a" emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[x, 0.46, 3.56]}>
        <boxGeometry args={[0.34, 0.12, 0.09]} />
        <meshStandardMaterial color="#d7a33c" emissive="#d38a20" emissiveIntensity={0.35} />
      </mesh>
    </group>)}

    {/* Tractor cab, roof, aerodynamic fairing and windows */}
    <mesh position={[0, 1.74, -2.65]} castShadow receiveShadow>
      <boxGeometry args={[2.72, 2.25, 2.12]} />
      <meshStandardMaterial color={truck.color} metalness={0.28} roughness={0.34} />
    </mesh>
    <mesh position={[0, 2.91, -2.66]} castShadow>
      <boxGeometry args={[2.82, 0.18, 2.18]} />
      <meshStandardMaterial color={truck.color} metalness={0.32} roughness={0.34} />
    </mesh>
    <mesh position={[0, 2.34, -3.73]}>
      <boxGeometry args={[2.28, 0.86, 0.075]} />
      <primitive object={glassMaterial} attach="material" />
    </mesh>
    <mesh position={[0, 1.28, -3.77]}>
      <boxGeometry args={[1.12, 0.64, 0.075]} />
      <meshStandardMaterial color="#263746" metalness={0.55} roughness={0.3} />
    </mesh>
    {[-0.36, -0.18, 0, 0.18, 0.36].map((x) => <mesh key={x} position={[x, 1.28, -3.82]}>
      <boxGeometry args={[0.045, 0.5, 0.035]} />
      <meshStandardMaterial color="#aab6c0" metalness={0.85} roughness={0.3} />
    </mesh>)}
    <mesh position={[0, 0.9, -3.88]}>
      <boxGeometry args={[2.88, 0.25, 0.22]} />
      <meshStandardMaterial color="#56616b" metalness={0.78} roughness={0.28} />
    </mesh>
    {[-1, 1].map((side) => <group key={side}>
      <mesh position={[side * 1.37, 2.27, -2.68]}>
        <boxGeometry args={[0.07, 0.72, 0.98]} />
        <primitive object={glassMaterial} attach="material" />
      </mesh>
      <mesh position={[side * 1.38, 1.5, -2.98]}>
        <boxGeometry args={[0.055, 0.07, 0.22]} />
        <meshStandardMaterial color="#68747e" metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh position={[side * 1.52, 2.35, -3.18]}>
        <boxGeometry args={[0.12, 0.08, 0.55]} />
        <meshStandardMaterial color="#4c5964" metalness={0.72} roughness={0.35} />
      </mesh>
      <mesh position={[side * 1.58, 2.29, -3.18]}>
        <boxGeometry args={[0.12, 0.38, 0.36]} />
        <primitive object={glassMaterial} attach="material" />
      </mesh>
      <mesh position={[side * 1.4, 0.92, -2.75]}>
        <boxGeometry args={[0.28, 0.12, 0.78]} />
        <meshStandardMaterial color="#515e69" metalness={0.72} roughness={0.38} />
      </mesh>
      <mesh position={[side * 1.2, 3.03, -2.9]}>
        <boxGeometry args={[0.16, 0.12, 0.16]} />
        <meshStandardMaterial color="#f4ca65" emissive="#f3b83f" emissiveIntensity={0.65} />
      </mesh>
      <mesh position={[side * 1.18, 1.46, -3.86]}>
        <boxGeometry args={[0.38, 0.2, 0.08]} />
        <meshStandardMaterial color="#f8e6ac" emissive="#ffe3a0" emissiveIntensity={1.2} />
      </mesh>
      <mesh position={[side * 1.18, 1.18, -3.86]}>
        <boxGeometry args={[0.22, 0.09, 0.08]} />
        <meshStandardMaterial color="#df9b3a" emissive="#d58d26" emissiveIntensity={0.55} />
      </mesh>
      <mesh position={[side * 1.48, 1.04, -3.52]}>
        <boxGeometry args={[0.34, 0.18, 0.6]} />
        <meshStandardMaterial color="#2b343d" metalness={0.55} roughness={0.48} />
      </mesh>
    </group>)}

    {/* Real rubber tyres, alloy hubs and wheel hardware */}
    {[-1, 1].map((side) => [1.9, 0.75, -2.85].map((z, index) => <group key={side + ":" + z} position={[side * 1.47, 0.58, z]}>
      <mesh ref={(node) => { wheels.current[(side === -1 ? 0 : 3) + index] = node; }} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.5, 0.5, 0.36, 32]} />
        <primitive object={tireMaterial} attach="material" />
      </mesh>
      <mesh position={[side * 0.19, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.29, 0.29, 0.045, 24]} />
        <primitive object={rimMaterial} attach="material" />
      </mesh>
      <mesh position={[side * 0.22, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.1, 0.1, 0.055, 16]} />
        <meshStandardMaterial color="#6e7d89" metalness={0.92} roughness={0.22} />
      </mesh>
      <mesh position={[side * 0.22, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.36, 0.035, 8, 28]} />
        <meshStandardMaterial color="#c5ced5" metalness={0.84} roughness={0.28} />
      </mesh>
    </group>))}
    <mesh position={[0, 0.46, -0.65]}>
      <boxGeometry args={[0.22, 0.12, 5.4]} />
      <meshStandardMaterial color="#2b343d" metalness={0.7} roughness={0.5} />
    </mesh>
    {sim.current.damage > 45 && <mesh position={[1.3, 2.12, -2.15]} rotation={[0, 0, 0.4]}>
      <boxGeometry args={[0.055, 0.78, 0.1]} />
      <meshStandardMaterial color="#303944" roughness={0.8} />
    </mesh>}
  </group>;
}

function TrafficVehicle({ item }: { item: Traffic }) {
  const root = useRef<THREE.Group>(null);
  useFrame(() => { if (root.current) { root.current.position.x = item.lane; root.current.position.z = item.z; } });
  const width = item.type === "truck" ? 2.55 : item.type === "van" ? 2.05 : 1.8;
  const length = item.type === "truck" ? 6.2 : item.type === "van" ? 3.6 : 3;
  return <group ref={root} position={[item.lane, 0, item.z]} rotation={[0, Math.PI, 0]}>
    <mesh position={[0, 0.7, 0]} castShadow><boxGeometry args={[width, 1.1, length]} /><meshStandardMaterial color={item.type === "truck" ? "#e5e9ee" : item.color} roughness={0.58} /></mesh>
    <mesh position={[0, 1.35, -length * 0.18]}><boxGeometry args={[width * 0.86, 0.55, length * 0.32]} /><meshStandardMaterial color={item.type === "truck" ? "#c6d1dc" : "#263e53"} /></mesh>
    {[-1, 1].map((side) => <mesh key={side} position={[side * (width / 2 + 0.02), 0.45, length * 0.26]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.29, 0.29, 0.16, 10]} /><meshStandardMaterial color="#151b22" /></mesh>)}
    {[-1, 1].map((side) => <mesh key={side} position={[side * width * 0.32, 0.68, -length / 2 - 0.03]}><boxGeometry args={[0.26, 0.12, 0.06]} /><meshStandardMaterial color="#fff1ad" emissive="#ffe58a" emissiveIntensity={0.8} /></mesh>)}
  </group>;
}


const CITY_ROUTES: Record<string, { pickup: [number, number][]; delivery: [number, number][] }> = {
  local: {
    pickup: [[24, 218], [24, 184], [73, 184], [73, 137], [121, 137]],
    delivery: [[121, 137], [169, 137], [169, 91], [218, 91], [218, 43], [280, 43]],
  },
  timber: {
    pickup: [[24, 218], [72, 218], [72, 170], [120, 170], [120, 122]],
    delivery: [[120, 122], [168, 122], [168, 170], [218, 170], [218, 218], [280, 218]],
  },
  electronics: {
    pickup: [[24, 218], [24, 170], [72, 170], [72, 122], [120, 122], [120, 74]],
    delivery: [[120, 74], [168, 74], [168, 26], [218, 26], [218, 74], [280, 74]],
  },
  industrial: {
    pickup: [[24, 218], [72, 218], [72, 170], [120, 170], [120, 122], [168, 122]],
    delivery: [[168, 122], [218, 122], [218, 170], [268, 170], [268, 218], [280, 218]],
  },
  mountain: {
    pickup: [[24, 218], [24, 170], [72, 170], [72, 122], [120, 122], [120, 74], [168, 74]],
    delivery: [[168, 74], [218, 74], [218, 26], [268, 26], [268, 74], [280, 74]],
  },
};
const routeMarkerAt = (points: [number, number][], progress: number): [number, number] => {
  const lengths = points.slice(1).map((point, index) => Math.hypot(point[0] - points[index]![0], point[1] - points[index]![1]));
  const total = lengths.reduce((sum, value) => sum + value, 0) || 1;
  let remaining = clamp(progress, 0, 1) * total;
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i]!) {
      const t = lengths[i]! === 0 ? 0 : remaining / lengths[i]!;
      return [points[i]![0] + (points[i + 1]![0] - points[i]![0]) * t, points[i]![1] + (points[i + 1]![1] - points[i]![1]) * t];
    }
    remaining -= lengths[i]!;
  }
  return points[points.length - 1]!;
};
function CityMap({ contract, phase, distance, totalDistance, currentX, currentZ, targetX, targetZ, heading }: { contract: Contract | null; phase: Phase; distance: number; totalDistance: number; currentX: number; currentZ: number; targetX: number; targetZ: number; heading: number }) {
  const [expanded, setExpanded] = useState(false);
  const pickupLeg = phase === "pickup" || phase === "loading" || phase === "footPickup" || phase === "returnTruck";
  const legLength = Math.max(1, totalDistance || distance || 1);
  const progress = 1 - distance / legLength;
  const mapPoint = (x: number, z: number): [number, number] => [12 + ((clamp(x, -1200, 1200) + 1200) / 2400) * 276, 12 + ((clamp(z, -1200, 1200) + 1200) / 2400) * 216];
  const currentPoint = mapPoint(currentX, currentZ);
  const targetPoint = mapPoint(targetX, targetZ);
  const route = [currentPoint, mapPoint(targetX, currentZ), targetPoint];
  const routePoints = route.map((point) => point.join(",")).join(" ");
  const gridX = Array.from({ length: 11 }, (_, index) => 12 + index * 27.6);
  const gridY = Array.from({ length: 11 }, (_, index) => 12 + index * 21.6);
  const mapSvg = (large: boolean) => <svg viewBox="0 0 300 240" className="h-full w-full" role="img" aria-label="Port Meridian city road map with highlighted delivery route">
    <defs>
      <pattern id="city-blocks" width="26" height="26" patternUnits="userSpaceOnUse"><rect x="3" y="3" width="20" height="20" rx="2" fill="#15283b" stroke="#28445d" strokeWidth="0.7" /></pattern>
      <filter id="route-glow"><feGaussianBlur stdDeviation="2.6" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
    </defs>
    <rect x="0" y="0" width="300" height="240" rx="10" fill="#0a1725" />
    <rect x="7" y="7" width="286" height="226" rx="7" fill="url(#city-blocks)" />
    <path d="M 8 52 Q 78 32 118 58 T 208 48 T 292 56" fill="none" stroke="#174966" strokeWidth="13" opacity=".7" />
    <path d="M 8 52 Q 78 32 118 58 T 208 48 T 292 56" fill="none" stroke="#2a789b" strokeWidth="1.2" strokeDasharray="4 5" opacity=".8" />
    <rect x="204" y="146" width="68" height="64" rx="5" fill="#173a31" stroke="#2d735a" strokeWidth="1" />
    <text x="238" y="179" fill="#7bc9a4" fontSize="7" fontWeight="700" textAnchor="middle">RIVER PARK</text>
    {gridX.map((v) => <line key={"v-" + v} x1={v} y1="12" x2={v} y2="228" stroke="#405164" strokeWidth="5.4" />)}
    {gridY.map((v) => <line key={"h-" + v} x1="12" y1={v} x2="288" y2={v} stroke="#405164" strokeWidth="5.4" />)}
    {gridX.map((v) => <line key={"vc-" + v} x1={v} y1="12" x2={v} y2="228" stroke="#8a9aaa" strokeWidth=".55" strokeDasharray="3 5" opacity=".45" />)}
    <g fill="#91a6ba" fontSize="6.5" fontWeight="800" letterSpacing=".8">
      <text x="34" y="18">NORTH RIDGE</text>
      <text x="144" y="18">DOWNTOWN</text>
      <text x="30" y="112">OLD QUARTER</text>
      <text x="210" y="112">RIVERFRONT</text>
      <text x="30" y="231">FREIGHT DISTRICT</text>
    </g>
    <polyline points={routePoints} fill="none" stroke="#04101c" strokeWidth={large ? "9" : "7"} strokeLinecap="round" strokeLinejoin="round" />
    <polyline points={routePoints} fill="none" stroke="#35d3ff" strokeWidth={large ? "4.2" : "3.2"} strokeLinecap="round" strokeLinejoin="round" filter="url(#route-glow)" />
    <circle cx={targetPoint[0]} cy={targetPoint[1]} r="6" fill="#fb923c" stroke="#ffedd5" strokeWidth="1.5" />
    <g transform={"translate(" + currentPoint[0] + " " + currentPoint[1] + ") rotate(" + (heading * 180 / Math.PI) + ")"}>
      <circle r="9" fill="#38bdf8" opacity=".2" />
      <circle r="5.3" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" />
      <path d="M 0 -13 L 3 -5 L 0 -7 L -3 -5 Z" fill="#ffffff" />
    </g>
    {large && <g fill="#d2deeb" fontSize="7" fontWeight="700">
      <text x="18" y="232">M1</text><text x="69" y="232">M2</text><text x="121" y="232">M3</text><text x="173" y="232">M4</text><text x="225" y="232">M5</text>
    </g>}
  </svg>;
  return <>
    <div className="pointer-events-auto absolute right-3 top-[5.4rem] z-20 w-[148px] overflow-hidden rounded-xl border border-white/20 bg-slate-950/90 p-1.5 shadow-xl backdrop-blur sm:right-4 sm:top-[5.7rem] sm:w-[188px]">
      <div className="mb-1 flex items-center justify-between gap-1 px-1">
        <span className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-cyan-300"><Map className="h-3 w-3" /> City GPS</span>
        <button type="button" onClick={() => setExpanded(true)} className="rounded-md bg-cyan-400/15 px-1.5 py-0.5 text-[9px] font-bold text-cyan-200 hover:bg-cyan-400/25">FULL MAP</button>
      </div>
      <div className="aspect-[5/4] overflow-hidden rounded-lg">{mapSvg(false)}</div>
      <div className="mt-1 flex items-center justify-between px-1 text-[8px] font-bold uppercase tracking-wider text-slate-400"><span>{pickupLeg ? "PICKUP ROUTE" : "DELIVERY ROUTE"}</span><span>{Math.round(clamp(progress, 0, 1) * 100)}%</span></div>
      <div className="mt-1 flex items-center gap-1 px-1 text-[8px] font-bold text-cyan-200"><span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_#67e8f9]" /> CYAN ROAD ARROWS SHOW THE WAY</div>
    </div>
    {expanded && <div className="absolute inset-0 z-[120] flex items-center justify-center bg-slate-950/95 p-3 backdrop-blur-md sm:p-7">
      <div className="flex h-full max-h-[900px] w-full max-w-[1100px] flex-col overflow-hidden rounded-2xl border border-cyan-300/30 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-700 px-4 py-3 sm:px-6">
          <div><p className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-cyan-300"><Map className="h-4 w-4" /> Port Meridian · City map</p><p className="mt-1 text-xs text-slate-400">11 × 11 street grid · follow the highlighted route to the orange destination marker</p></div>
          <button type="button" onClick={() => setExpanded(false)} className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700">CLOSE MAP</button>
        </div>
        <div className="min-h-0 flex-1 p-2 sm:p-5">{mapSvg(true)}</div>
        <div className="flex flex-wrap items-center gap-4 border-t border-slate-700 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-300 sm:px-6"><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-green-400" /> Start</span><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-orange-400" /> Target</span><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-cyan-300" /> Your route</span></div>
      </div>
    </div>}
  </>;
}

function FreightOffice({ x, z, active, label }: { x: number; z: number; active: boolean; label: string }) {
  const glow = active ? "#25c9f3" : "#6c8194";
  const signTexture = useMemo(() => {
    const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = 96;
    const context = canvas.getContext("2d");
    if (!context) return makeSolidTexture("#0d2438");
    context.fillStyle = "#0d2438"; context.fillRect(0, 0, 512, 96);
    context.fillStyle = active ? "#bdf5ff" : "#d7e0e8";
    context.font = "900 44px Arial"; context.textAlign = "center"; context.textBaseline = "middle";
    context.fillText(label, 256, 49);
    return makeCanvasTexture(canvas, "#0d2438");
  }, [active, label]);
  useEffect(() => () => signTexture.dispose(), [signTexture]);
  return <group position={[x, 0, z]}>
    <mesh position={[0, 0.08, 0]} receiveShadow><boxGeometry args={[13, 0.16, 12]} /><meshStandardMaterial color="#5e6872" roughness={1} /></mesh>
    <mesh position={[0, 2.7, -5.1]} castShadow><boxGeometry args={[12, 5.4, 0.35]} /><meshStandardMaterial color="#718395" /></mesh>
    <mesh position={[-6, 2.7, 0]} castShadow><boxGeometry args={[0.35, 5.4, 10.2]} /><meshStandardMaterial color="#8797a5" /></mesh>
    <mesh position={[6, 2.7, 0]} castShadow><boxGeometry args={[0.35, 5.4, 10.2]} /><meshStandardMaterial color="#8797a5" /></mesh>
    <mesh position={[-4.5, 2.7, 5.1]} castShadow><boxGeometry args={[3, 5.4, 0.35]} /><meshStandardMaterial color="#91a2b1" /></mesh>
    <mesh position={[4.5, 2.7, 5.1]} castShadow><boxGeometry args={[3, 5.4, 0.35]} /><meshStandardMaterial color="#91a2b1" /></mesh>
    <mesh position={[0, 5.35, 5.1]}><boxGeometry args={[6, 0.45, 0.35]} /><meshStandardMaterial color="#91a2b1" /></mesh>
    <mesh position={[0, 5.5, 0]}><boxGeometry args={[13, 0.35, 12]} /><meshStandardMaterial color="#34485a" /></mesh>
    <mesh position={[0, 1.6, -1.6]}><boxGeometry args={[4.2, 1.2, 0.8]} /><meshStandardMaterial color="#4a6175" /></mesh>
    <mesh position={[0, 2.3, -1.15]}><boxGeometry args={[3.3, 0.08, 0.45]} /><meshStandardMaterial color="#9fc7dc" emissive="#24566c" emissiveIntensity={0.25} /></mesh>
    <mesh position={[0, 3.9, 5.32]}><boxGeometry args={[7.5, 1.05, 0.18]} /><meshStandardMaterial color="#102338" /></mesh>
    <mesh position={[0, 3.9, 5.44]}><planeGeometry args={[7.1, 0.78]} /><meshBasicMaterial map={signTexture} toneMapped={false} /></mesh>
    <mesh position={[0, 3.9, 5.51]}><boxGeometry args={[6.4, 0.055, 0.04]} /><meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={active ? 1.8 : 0.15} /></mesh>
    <mesh position={[0, 0.15, 5.9]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.8, 2.35, 32]} /><meshBasicMaterial color={glow} transparent opacity={active ? 0.9 : 0.25} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 3.8, 6]}><cylinderGeometry args={[0.12, 0.12, 4.2, 8]} /><meshBasicMaterial color={glow} transparent opacity={active ? 0.6 : 0.06} /></mesh>
    <mesh position={[0, 2.8, 6]}><sphereGeometry args={[0.42, 12, 12]} /><meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={active ? 2 : 0.12} /></mesh>
    {[-4.1, 4.1].map((side) => <mesh key={side} position={[side, 2.7, 5.3]}><boxGeometry args={[0.13, 3.8, 0.16]} /><meshStandardMaterial color="#c4d1dd" /></mesh>)}
    <mesh position={[0, 0.2, 5.35]}><boxGeometry args={[3.1, 0.1, 1.2]} /><meshStandardMaterial color="#e1b95b" /></mesh>
  </group>;
}

function FootDriver({ sim }: { sim: MutableRefObject<SimState> }) {
  const root = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!root.current) return;
    root.current.position.set(sim.current.footX, 0, sim.current.footZ);
  });
  return <group ref={root}>
    <mesh position={[0, 1.12, 0]} castShadow><capsuleGeometry args={[0.35, 0.95, 5, 9]} /><meshStandardMaterial color="#287fc1" roughness={0.8} /></mesh>
    <mesh position={[0, 2.02, -0.02]} castShadow><sphereGeometry args={[0.27, 16, 12]} /><meshStandardMaterial color="#d8aa83" roughness={0.8} /></mesh>
    <mesh position={[0, 2.23, -0.02]}><sphereGeometry args={[0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45]} /><meshStandardMaterial color="#233346" /></mesh>
    {[-0.18, 0.18].map((side) => <mesh key={side} position={[side, 0.4, 0]}><capsuleGeometry args={[0.12, 0.55, 4, 7]} /><meshStandardMaterial color="#1b2939" /></mesh>)}
    {[-0.47, 0.47].map((side) => <mesh key={side} position={[side, 1.25, 0]} rotation={[0, 0, side * -0.18]}><capsuleGeometry args={[0.1, 0.52, 4, 7]} /><meshStandardMaterial color="#287fc1" /></mesh>)}
  </group>;
}

function CityTrafficLights({ sim }: { sim: MutableRefObject<SimState> }) {
  const roads = useMemo(() => Array.from({ length: 11 }, (_, i) => -1200 + i * 240), []);
  const placements = useMemo(() => roads.flatMap(x => roads.flatMap(z =>
    ([-1, 1] as const).flatMap(sx => ([-1, 1] as const).map(sz => ({
      x: x + sx * 16,
      z: z + sz * 16,
      axis: sx === sz ? "NS" as const : "EW" as const,
      rotation: sx === -1 && sz === -1 ? 0 : sx === 1 && sz === 1 ? Math.PI : sx === 1 ? -Math.PI / 2 : Math.PI / 2,
    })))
  )), [roads]);
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const housingRef = useRef<THREE.InstancedMesh>(null);
  const redRef = useRef<THREE.InstancedMesh>(null);
  const yellowRef = useRef<THREE.InstancedMesh>(null);
  const greenRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const lastSignal = useRef("");
  const colors = useMemo(() => ({
    red: new THREE.Color("#ef4444"),
    yellow: new THREE.Color("#facc15"),
    green: new THREE.Color("#22c55e"),
    off: new THREE.Color("#26313a"),
  }), []);
  const poleGeo = useMemo(() => new THREE.CylinderGeometry(.13, .17, 6.3, 8), []);
  const housingGeo = useMemo(() => new THREE.BoxGeometry(1.2, 3.25, .62), []);
  const bulbGeo = useMemo(() => new THREE.SphereGeometry(.38, 12, 12), []);
  const poleMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#9aa8b5", metalness: .7, roughness: .34 }), []);
  const housingMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#17212c", metalness: .35, roughness: .48 }), []);
  const bulbMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 1.6 }), []);
  useEffect(() => {
    const place = (mesh: THREE.InstancedMesh | null, y: number, forward = 0) => {
      if (!mesh) return;
      placements.forEach((p, i) => {
        dummy.position.set(p.x, y, p.z);
        dummy.rotation.set(0, p.rotation, 0);
        if (forward) dummy.translateZ(forward);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
    place(poleRef.current, 3.15);
    place(housingRef.current, 6.15);
    place(redRef.current, 7, .34);
    place(yellowRef.current, 6.2, .34);
    place(greenRef.current, 5.4, .34);
    return () => {
      poleGeo.dispose(); housingGeo.dispose(); bulbGeo.dispose();
      poleMat.dispose(); housingMat.dispose(); bulbMat.dispose();
    };
  }, [placements, dummy, poleGeo, housingGeo, bulbGeo, poleMat, housingMat, bulbMat]);
  useFrame(() => {
    const states = placements.map(p => getSignalState(sim.current, p.axis));
    const signature = states.filter((state, i) => i === 0 || state !== states[i - 1]).join("|");
    if (signature === lastSignal.current) return;
    lastSignal.current = signature;
    placements.forEach((_, i) => {
      const state = states[i];
      redRef.current?.setColorAt(i, state === "RED" ? colors.red : colors.off);
      yellowRef.current?.setColorAt(i, state === "YELLOW" ? colors.yellow : colors.off);
      greenRef.current?.setColorAt(i, state === "GREEN" ? colors.green : colors.off);
    });
    if (redRef.current?.instanceColor) redRef.current.instanceColor.needsUpdate = true;
    if (yellowRef.current?.instanceColor) yellowRef.current.instanceColor.needsUpdate = true;
    if (greenRef.current?.instanceColor) greenRef.current.instanceColor.needsUpdate = true;
  });
  const count = placements.length;
  return <>
    <instancedMesh ref={poleRef} args={[poleGeo, poleMat, count]} frustumCulled={false} />
    <instancedMesh ref={housingRef} args={[housingGeo, housingMat, count]} frustumCulled={false} />
    <instancedMesh ref={redRef} args={[bulbGeo, bulbMat, count]} frustumCulled={false} />
    <instancedMesh ref={yellowRef} args={[bulbGeo, bulbMat, count]} frustumCulled={false} />
    <instancedMesh ref={greenRef} args={[bulbGeo, bulbMat, count]} frustumCulled={false} />
  </>;
}

function RoadRuleProps({ sim }: { sim: MutableRefObject<SimState> }) {
  const root = useRef<THREE.Group>(null);
  useFrame(() => {
    const current = sim.current;
    if (root.current) {
      root.current.position.set(current.worldX, 0, current.worldZ);
      root.current.rotation.y = current.heading;
    }
  });
  return <group ref={root}>
    <group position={[-10, 0, -58]}>
      <mesh position={[0, 1.7, 0]}>
        <cylinderGeometry args={[0.075, 0.075, 3.4, 8]} />
        <meshStandardMaterial color="#c4ccd3" metalness={0.5} />
      </mesh>
      <mesh position={[0, 3.05, 0]} rotation={[Math.PI / 2, 0, Math.PI / 8]}>
        <cylinderGeometry args={[0.82, 0.82, 0.18, 8]} />
        <meshStandardMaterial color="#c9343e" />
      </mesh>
      <mesh position={[0, 3.05, 0.12]}>
        <boxGeometry args={[0.9, 0.09, 0.04]} />
        <meshStandardMaterial color="#fff7ed" />
      </mesh>
    </group>
  </group>;
}

function CityBlock({ x, z, index }: { x: number; z: number; index: number }) {
  const height = 18 + (index * 17 % 6) * 7;
  const width = 82 + (index * 11 % 4) * 10;
  const depth = 74 + (index * 7 % 3) * 12;
  const colors = ["#50657a", "#657789", "#746f80", "#536f70", "#857c70", "#4f6174"];
  const color = colors[index % colors.length] ?? "#50657a";
  return <group position={[x, 0, z]}>
    <mesh position={[0, 0.08, 0]} receiveShadow><boxGeometry args={[112, 0.16, 108]} /><meshStandardMaterial color="#87917f" roughness={1} /></mesh>
    <mesh position={[0, height / 2 + 0.15, 0]} castShadow receiveShadow><boxGeometry args={[width, height, depth]} /><meshStandardMaterial color={color} roughness={0.82} /></mesh>
    <mesh position={[0, height + 0.25, 0]}><boxGeometry args={[width + 2, 0.45, depth + 2]} /><meshStandardMaterial color="#293747" roughness={0.72} /></mesh>
    {Array.from({ length: 4 }, (_, i) => <mesh key={i} position={[-width * 0.34 + i * width * 0.22, height * 0.48, depth / 2 + 0.06]}><boxGeometry args={[5, Math.max(5, height * 0.48), 0.08]} /><meshStandardMaterial color="#8cc4d9" emissive="#274b60" emissiveIntensity={0.22} metalness={0.25} /></mesh>)}
    <mesh position={[0, 1.4, depth / 2 + 0.08]}><boxGeometry args={[7, 2.8, 0.12]} /><meshStandardMaterial color="#1b2d3d" /></mesh>
  </group>;
}

function CityGrid({ grassMaterial, roadMaterial, sim }: { grassMaterial: THREE.Material; roadMaterial: THREE.Material; sim: MutableRefObject<SimState> }) {
  const roads = Array.from({ length: 11 }, (_, i) => -1200 + i * 240);
  const blocks = Array.from({ length: 100 }, (_, i) => ({
    x: -1080 + (i % 10) * 240,
    z: -1080 + Math.floor(i / 10) * 240,
    index: i,
  }));
  return <>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.22, 0]} receiveShadow><planeGeometry args={[2800, 2800]} /><primitive object={grassMaterial} attach="material" /></mesh>
    {roads.map((coordinate) => <group key={"road-" + coordinate}>
      <mesh position={[coordinate, -0.08, 0]} receiveShadow><boxGeometry args={[22, 0.12, 2600]} /><primitive object={roadMaterial} attach="material" /></mesh>
      <mesh position={[0, -0.08, coordinate]} receiveShadow><boxGeometry args={[2600, 0.12, 22]} /><primitive object={roadMaterial} attach="material" /></mesh>
      {Array.from({ length: 22 }, (_, i) => <group key={i}>
        <mesh position={[coordinate, 0.005, -1230 + i * 116]}><boxGeometry args={[0.28, 0.025, 19]} /><meshStandardMaterial color="#d9c878" /></mesh>
        <mesh position={[-1230 + i * 116, 0.005, coordinate]}><boxGeometry args={[19, 0.025, 0.28]} /><meshStandardMaterial color="#d9c878" /></mesh>
      </group>)}
    </group>)}
    {blocks.map((block) => <CityBlock key={block.index} x={block.x} z={block.z} index={block.index} />)}
    <CityTrafficLights sim={sim} />
  </>;
}


const nearestStreetCoordinate = (value: number) => clamp(Math.round(value / 240) * 240, -1200, 1200);

function buildStreetWaypoints(startX: number, startZ: number, targetX: number, targetZ: number, walking: boolean): [number, number][] {
  if (walking) return [[startX, startZ], [targetX, targetZ]];
  const streetX = nearestStreetCoordinate(startX);
  const streetZ = nearestStreetCoordinate(startZ);
  const points: [number, number][] = [[startX, startZ]];
  const closeToVerticalStreet = Math.abs(startX - streetX) <= Math.abs(startZ - streetZ);
  if (closeToVerticalStreet) {
    if (Math.abs(streetX - startX) > 2) points.push([streetX, startZ]);
    if (Math.abs(streetZ - startZ) > 2) points.push([streetX, streetZ]);
  } else {
    if (Math.abs(streetZ - startZ) > 2) points.push([startX, streetZ]);
    if (Math.abs(streetX - startX) > 2) points.push([streetX, streetZ]);
  }
  const dx = targetX - streetX;
  const dz = targetZ - streetZ;
  if (Math.abs(dx) >= Math.abs(dz)) {
    if (Math.abs(dx) > 2) points.push([targetX, streetZ]);
  } else if (Math.abs(dz) > 2) {
    points.push([streetX, targetZ]);
  }
  const last = points[points.length - 1]!;
  if (Math.hypot(targetX - last[0], targetZ - last[1]) > 2) points.push([targetX, targetZ]);
  return points;
}

function RouteArrowGuidance({ simRef }: { simRef: MutableRefObject<SimState> }) {
  const arrowsRef = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 1.25);
    shape.lineTo(0.82, 0.18);
    shape.lineTo(0.28, 0.18);
    shape.lineTo(0.28, -1);
    shape.lineTo(-0.28, -1);
    shape.lineTo(-0.28, 0.18);
    shape.lineTo(-0.82, 0.18);
    shape.closePath();
    const arrow = new THREE.ShapeGeometry(shape);
    arrow.rotateX(-Math.PI / 2);
    return arrow;
  }, []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({
    color: "#39d8ff",
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    toneMapped: false,
  }), []);
  const marker = useMemo(() => new THREE.Object3D(), []);
  const refreshClock = useRef(0);
  const north = useMemo(() => new THREE.Vector3(0, 0, -1), []);

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  useFrame((_, dt) => {
    refreshClock.current += dt;
    if (refreshClock.current < 0.16) return;
    refreshClock.current = 0;
    const arrows = arrowsRef.current;
    if (!arrows) return;
    const sim = simRef.current;
    const driving = sim.phase === "pickup" || sim.phase === "delivery";
    const onFoot = sim.phase === "footPickup" || sim.phase === "returnTruck" || sim.phase === "footDelivery";
    const approachingOffice = sim.phase === "loading" || sim.phase === "dropoff";
    const walkingRoute = onFoot || approachingOffice;
    if (!driving && !walkingRoute) {
      arrows.count = 0;
      return;
    }

    const startX = onFoot ? sim.footX : sim.worldX;
    const startZ = onFoot ? sim.footZ : sim.worldZ;
    const targetX = sim.phase === "returnTruck"
      ? sim.worldX
      : walkingRoute
        ? sim.targetX + sim.siteSide * 18
        : sim.targetX;
    const targetZ = sim.phase === "returnTruck"
      ? sim.worldZ
      : walkingRoute
        ? sim.targetZ - 8.5
        : sim.targetZ;
    const points = buildStreetWaypoints(startX, startZ, targetX, targetZ, walkingRoute);
    const spacing = onFoot ? 4.2 : walkingRoute ? 4.8 : 30;
    const firstMarker = onFoot ? 2 : walkingRoute ? 1.5 : 12;
    const direction = new THREE.Vector3();
    let count = 0;

    for (let segment = 0; segment < points.length - 1 && count < 160; segment++) {
      const from = points[segment]!;
      const to = points[segment + 1]!;
      const dx = to[0] - from[0];
      const dz = to[1] - from[1];
      const length = Math.hypot(dx, dz);
      if (length < 3) continue;
      direction.set(dx / length, 0, dz / length);
      const placeArrow = (distance: number) => {
        const t = distance / length;
        marker.position.set(from[0] + dx * t, onFoot ? 0.16 : 0.06, from[1] + dz * t);
        marker.quaternion.setFromUnitVectors(north, direction);
        marker.scale.setScalar(onFoot ? 0.72 : walkingRoute ? 0.82 : 1);
        marker.updateMatrix();
        arrows.setMatrixAt(count, marker.matrix);
        count++;
      };
      let lastDistance = -Infinity;
      for (let distance = firstMarker; distance < length - 4 && count < 160; distance += spacing) {
        placeArrow(distance);
        lastDistance = distance;
      }
      if (length > firstMarker + 5 && length - 4 - lastDistance > spacing * 0.48 && count < 160) {
        placeArrow(length - 4);
      }
    }
    arrows.count = count;
    arrows.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={arrowsRef} args={[geometry, material, 160]} frustumCulled={false} />;
}

function TruckWorld({ simRef, saveRef, keysRef, onHud, onPhaseChange, onFine }: {
  simRef: MutableRefObject<SimState>; saveRef: MutableRefObject<SaveData>; keysRef: MutableRefObject<Record<string, boolean>>;
  onHud: (data: { speed: number; fuel: number; damage: number; cargo: number; distance: number; weather: Weather; speedLimit: number; signal: "GREEN" | "YELLOW" | "RED"; footDistance: number; truckDistance: number; totalDistance: number; navDirection: NavDirection; navText: string }) => void;
  onPhaseChange: (phase: Phase) => void;
  onFine: (amount: number, reason: string, evidence: FineEvidence) => void;
}) {
  const worldRef = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const grass = useMemo(() => makeTexture(true), []);
  const asphalt = useMemo(() => makeTexture(false), []);
  const grassMaterial = useMemo(() => new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }), [grass]);
  const roadMaterial = useMemo(() => new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.94, metalness: 0.015, bumpMap: asphalt, bumpScale: 0.035 }), [asphalt]);
  const lastHud = useRef(0);
  const steeringAngleRef = useRef(0);
  useEffect(() => () => { grass.dispose(); asphalt.dispose(); }, [grass, asphalt]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const sim = simRef.current;
    if (!sim.paused) {
      const driving = sim.phase === "pickup" || sim.phase === "delivery";
      const walking = sim.phase === "footPickup" || sim.phase === "returnTruck" || sim.phase === "footDelivery";
      if (walking) {
        const keys = keysRef.current;
        const moveX = (keys["d"] || keys["arrowright"] ? 1 : 0) - (keys["a"] || keys["arrowleft"] ? 1 : 0);
        const moveZ = (keys["s"] || keys["arrowdown"] ? 1 : 0) - (keys["w"] || keys["arrowup"] ? 1 : 0);
        const magnitude = Math.hypot(moveX, moveZ) || 1;
        const walkSpeed = 7.2;
        sim.footX = clamp(sim.footX + (moveX / magnitude) * walkSpeed * dt, sim.targetX - 38, sim.targetX + 38);
        sim.footZ = clamp(sim.footZ + (moveZ / magnitude) * walkSpeed * dt, sim.targetZ - 38, sim.targetZ + 30);
        sim.speed = Math.max(0, sim.speed - 70 * dt);
      }
      if (driving) {
        const keys = keysRef.current;
        const data = saveRef.current;
        const accelerating = keys["w"] || keys["arrowup"];
        const reversing = keys["s"] || keys["arrowdown"];
        const handbraking = keys[" "];
        const steering = (keys["d"] || keys["arrowright"] ? 1 : 0) - (keys["a"] || keys["arrowleft"] ? 1 : 0);
        const maxSpeed = 88 + data.engine * 5 + data.truck * 6;
        const grip = sim.weather === "Rain" ? 0.78 : 1;

        if (accelerating && !reversing) {
          sim.speed = Math.min(maxSpeed, sim.speed + (21 + data.engine * 2.2) * dt);
        } else if (reversing) {
          // Brake first, then reverse once the truck has slowed to a stop.
          if (sim.speed > 0) sim.speed = Math.max(0, sim.speed - 38 * dt);
          else sim.speed = Math.max(-18, sim.speed - 13 * dt);
        } else if (sim.speed < 0) {
          sim.speed = Math.min(0, sim.speed + 12 * dt);
        } else {
          sim.speed = Math.max(0, sim.speed - 3.5 * dt);
        }
        if (handbraking) sim.speed = sim.speed > 0
          ? Math.max(0, sim.speed - 115 * dt)
          : Math.min(0, sim.speed + 115 * dt);

        // Arcade-style direct steering: the truck rotates exactly with A/D input.
        // No tire-slip model, steering lag, handbrake drift, or rain grip penalty.
        // This keeps tight city turns reliable at every speed, including near a stop.
        const turnRate = 3.35 + data.handling * 0.025;
        steeringAngleRef.current = steering;
        if (steering !== 0) sim.heading += steering * turnRate * dt;

        // Acceleration and braking remain independent of steering, so small inputs are predictable.
        const travelled = sim.speed / 3.6 * dt;
        sim.worldX = clamp(sim.worldX + Math.sin(sim.heading) * travelled, -1280, 1280);
        sim.worldZ = clamp(sim.worldZ - Math.cos(sim.heading) * travelled, -1280, 1280);
        sim.worldDistance += Math.abs(travelled);
        sim.distanceLeft = Math.abs(sim.targetX - sim.worldX) + Math.abs(sim.targetZ - sim.worldZ);
        sim.fuel = Math.max(0, sim.fuel - Math.max(0.08, Math.abs(sim.speed)) * 0.0011 * dt);
        if (sim.fuel <= 0.01) sim.speed = sim.speed > 0 ? Math.max(0, sim.speed - 85 * dt) : Math.min(0, sim.speed + 85 * dt);
        const nearestRoadX = Math.round((sim.worldX + 1200) / 240) * 240 - 1200;
        const nearestRoadZ = Math.round((sim.worldZ + 1200) / 240) * 240 - 1200;
        const onRoad = Math.min(Math.abs(sim.worldX - nearestRoadX), Math.abs(sim.worldZ - nearestRoadZ)) <= 13;
        if (!onRoad && Math.abs(sim.speed) > 18 && sim.bumpCooldown <= 0) {
          sim.damage = clamp(sim.damage + Math.max(1.1, 3.2 - data.armor * 0.25), 0, 100);
          sim.cargo = clamp(sim.cargo - 1.4, 0, 100);
          onFine(100, "Off-road driving", {speed_kmh:Math.round(sim.speed),speed_limit_kmh:sim.weather==="Rain"?45:60,weather:sim.weather,traffic_signal:getSignalState(sim),x:Math.round(sim.worldX),z:Math.round(sim.worldZ),contract:"Off-road route"});
          sim.bumpCooldown = 3.5;
        }
      } else sim.speed = Math.max(0, sim.speed - 38 * dt);

      sim.bumpCooldown = Math.max(0, sim.bumpCooldown - dt);
      sim.crashCooldown = Math.max(0, sim.crashCooldown - dt);
      sim.fineCooldown = Math.max(0, sim.fineCooldown - dt);
      sim.signalClock += dt;
      if (driving) {
        const speedLimit = sim.weather === "Rain" ? 45 : 60;
        if (sim.speed > speedLimit + 4) sim.speedingSeconds += dt;
        else sim.speedingSeconds = 0;
        if (sim.speedingSeconds >= 2.6 && sim.fineCooldown <= 0) {
          onFine(125, "Speeding above " + speedLimit + " km/h", {speed_kmh:Math.round(sim.speed),speed_limit_kmh:speedLimit,weather:sim.weather,traffic_signal:getSignalState(sim),x:Math.round(sim.worldX),z:Math.round(sim.worldZ),contract:"Active delivery route"});
          sim.fineCooldown = 7;
          sim.speedingSeconds = 0;
        }
        const travelledForRules = Math.max(0, sim.speed / 3.6 * dt);
        if (sim.stopSignRemaining > 0) {
          if (sim.stopSignRemaining <= 11 && sim.speed <= 2.5) sim.stopSignDone = true;
          const before = sim.stopSignRemaining;
          sim.stopSignRemaining = Math.max(0, before - travelledForRules);
          if (before > 0 && sim.stopSignRemaining <= 0 && !sim.stopSignDone) {
            onFine(180, "Rolling through a stop sign", {speed_kmh:Math.round(sim.speed),speed_limit_kmh:sim.weather==="Rain"?45:60,weather:sim.weather,traffic_signal:"STOP SIGN",x:Math.round(sim.worldX),z:Math.round(sim.worldZ),contract:"Active delivery route"});
            sim.stopSignDone = true;
          }
        }
        if (sim.lightRemaining > 0) {
          if (sim.lightRemaining <= 11 && sim.speed <= 2.5) sim.lightDone = true;
          const before = sim.lightRemaining;
          sim.lightRemaining = Math.max(0, before - travelledForRules);
          const red = getSignalState(sim) === "RED";
          if (before > 0 && sim.lightRemaining <= 0 && red && !sim.lightDone) {
            onFine(280, "Running a red traffic light", {speed_kmh:Math.round(sim.speed),speed_limit_kmh:sim.weather==="Rain"?45:60,weather:sim.weather,traffic_signal:"RED",x:Math.round(sim.worldX),z:Math.round(sim.worldZ),contract:"Active delivery route"});
            sim.lightDone = true;
          }
        }
      }
      sim.weatherClock += dt;
      if (sim.weatherClock > 48) { sim.weatherClock = 0; sim.weather = sim.weather === "Clear" ? "Rain" : "Clear"; }

      sim.traffic.forEach((car) => {
        car.z += car.speed * dt;
        if (car.z > 1240) {
          car.z = -1240 - Math.random() * 120;
          car.color = ["#d95d55", "#e7b64c", "#e5e9ee", "#6e9a8b", "#8e83bd", "#577b9c"][Math.floor(Math.random() * 6)]!;
        }
        const approachingTruck = driving && Math.abs(car.z - sim.worldZ) < 26 && Math.abs(car.lane - sim.worldX) < 9;
        if (approachingTruck) car.targetLane = car.lane + (car.lane >= sim.worldX ? 1 : -1) * 13;
        car.lane = THREE.MathUtils.damp(car.lane, car.targetLane, 2.2, dt);
      });
      if ((sim.phase === "pickup" || sim.phase === "delivery") && sim.distanceLeft <= 12) {
        sim.speed = 0;
        sim.worldX = sim.targetX;
        sim.worldZ = sim.targetZ;
        sim.phase = sim.phase === "pickup" ? "loading" : "dropoff";
        onPhaseChange(sim.phase);
      }
    }

    if (worldRef.current) worldRef.current.position.set(0, 0, 0);
    const walkingNow = sim.phase === "footPickup" || sim.phase === "returnTruck" || sim.phase === "footDelivery";
    if (walkingNow) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, sim.footX + 8, 3.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 7.2, 2.2, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, sim.footZ + 10, 3.2, dt);
      camera.lookAt(sim.footX, 1.15, sim.footZ - 1.5);
    } else {
      // The old camera aimed 24 m beyond the cab. Keep the complete tractor and trailer framed.
      const sin = Math.sin(sim.heading);
      const cos = Math.cos(sim.heading);
      const behindX = sim.worldX - sin * 14;
      const behindZ = sim.worldZ + cos * 15;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, behindX, 3.4, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 7.4, 2.6, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, behindZ, 3.4, dt);
      camera.lookAt(sim.worldX + sin * 4, 1.75, sim.worldZ - cos * 5);
    }
    if (performance.now() - lastHud.current > 180) {
      lastHud.current = performance.now();
      const navigation = getNavigation(sim);
      onHud({ speed: Math.round(sim.speed), fuel: Math.round(sim.fuel), damage: Math.round(sim.damage), cargo: Math.round(sim.cargo), distance: Math.ceil(sim.distanceLeft), weather: sim.weather, speedLimit: sim.weather === "Rain" ? 45 : 60, signal: getSignalState(sim), footDistance: Math.round(Math.hypot(sim.footX - (sim.targetX + sim.siteSide * 18), sim.footZ - (sim.targetZ - 8.5))), truckDistance: Math.round(Math.hypot(sim.footX - sim.worldX, sim.footZ - sim.worldZ)), totalDistance: Math.ceil(sim.legDistance), navDirection: navigation.direction, navText: navigation.text });
    }
  });

  return <>
    <color attach="background" args={["#a9d2e7"]} />
    <fog attach="fog" args={["#a9d2e7", 1250, 3400]} />
    <ambientLight intensity={0.78} />
    <hemisphereLight args={["#e4f3ff", "#526548", 1.12]} />
    <directionalLight castShadow position={[-35, 90, 20]} intensity={2.45} shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-far={2800} />
    <group ref={worldRef}><CityGrid grassMaterial={grassMaterial} roadMaterial={roadMaterial} sim={simRef} /></group>
    <RoadRuleProps sim={simRef} />
    <RouteArrowGuidance simRef={simRef} />
    <FreightOffice x={simRef.current.targetX + simRef.current.siteSide * 18} z={simRef.current.targetZ - 14} active={simRef.current.phase !== "garage"} label={simRef.current.siteSide === -1 ? "PICKUP DEPOT" : "DELIVERY HUB"} />

    {simRef.current.traffic.map((item, index) => <TrafficVehicle key={index} item={item} />)}
    <PlayerTruck sim={simRef} save={saveRef} />
    {(simRef.current.phase === "footPickup" || simRef.current.phase === "returnTruck" || simRef.current.phase === "footDelivery") && <FootDriver sim={simRef} />}
  </>;
}

export function TruckDriverMode({ username, onBack, isOwner = false }: { username: string; onBack: () => void; isOwner?: boolean }) {
  const [save, setSave] = useState<SaveData>(readSave);
  const saveRef = useRef(save);
  const [contract, setContract] = useState<Contract | null>(null);
  const [phase, setPhase] = useState<Phase>("garage");
  const [message, setMessage] = useState("Pick a freight contract, then drive to the highlighted loading depot.");
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState({ speed: 0, fuel: save.fuel, damage: save.damage, cargo: 100, distance: 0, weather: "Clear" as Weather, speedLimit: 60, signal: "GREEN" as "GREEN" | "YELLOW" | "RED", footDistance: 0, truckDistance: 0, totalDistance: 0, navDirection: "SELECT" as NavDirection, navText: "Choose a contract to begin" });
  const [lastPayout, setLastPayout] = useState<number | null>(null);
  const [showIntro, setShowIntro] = useState(true);
  const contractListRef = useRef<HTMLDivElement>(null);
  const simRef = useRef<SimState>({
    phase: "garage", speed: 0, lane: 0, worldDistance: 0, distanceLeft: 0, fuel: save.fuel, damage: save.damage, cargo: 100,
    traffic: makeTraffic(), weather: "Clear", weatherClock: 0, paused: false, bumpCooldown: 0, crashCooldown: 0, footX: 0, footZ: 0, siteSide: -1, speedingSeconds: 0, fineCooldown: 0, stopSignRemaining: 90, stopSignDone: false, lightRemaining: 160, lightDone: false, signalClock: 0, ownerGreenMode: false, worldX: 0, worldZ: 0, heading: 0, targetX: 0, targetZ: 0, legDistance: 0,
  });
  const keysRef = useRef<Record<string, boolean>>({});
  const interactRef = useRef<() => void>(() => {});
  const viewportRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [ownerGreenMode,setOwnerGreenMode]=useState(false);
  const [activeFine,setActiveFine]=useState<TruckFineRecord|null>(null);
  const pendingFineRef=useRef(false);
  const videoRecorderRef=useRef<MediaRecorder|null>(null);
  const videoStreamRef=useRef<MediaStream|null>(null);
  const videoChunksRef=useRef<Blob[]>([]);
  const lastVideoClipRef=useRef<Blob|null>(null);
  const videoSegmentTimerRef=useRef<number|null>(null);
  const finishVideoClipRef=useRef<(fineAt:number)=>Promise<Blob|null>>(()=>Promise.resolve(null));
  const finishPendingRef=useRef<((clip:Blob|null)=>void)|null>(null);

  useEffect(() => {
    let disposed=false;
    const startRecorder = () => {
      if(disposed || pendingFineRef.current || videoRecorderRef.current) return;
      const canvas=viewportRef.current?.querySelector("canvas") as HTMLCanvasElement|null;
      if(!canvas || typeof canvas.captureStream!=="function" || typeof MediaRecorder==="undefined") return;
      let stream:MediaStream;
      let recorder:MediaRecorder;
      try {
        stream=canvas.captureStream(24);
        const type=["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm","video/mp4"].find(candidate=>MediaRecorder.isTypeSupported(candidate));
        recorder=new MediaRecorder(stream,type?{mimeType:type,videoBitsPerSecond:1800000}:{videoBitsPerSecond:1800000});
      } catch(error) {
        console.warn("Truck Driver video evidence recording unavailable:",error);
        return;
      }

      videoStreamRef.current=stream;
      videoRecorderRef.current=recorder;
      videoChunksRef.current=[];
      recorder.ondataavailable=event=>{
        if(event.data.size>0) videoChunksRef.current.push(event.data);
      };
      recorder.onerror=event=>console.warn("Truck Driver video recorder error:",event);
      recorder.onstop=()=>{
        // Keep each recording complete: later WebM chunks cannot be played without the
        // initialization/header chunk from the beginning of that same recording.
        const chunks=videoChunksRef.current;
        const clip=chunks.length?new Blob(chunks,{type:recorder.mimeType||"video/webm"}):null;
        const validClip=clip&&clip.size>1200?clip:null;
        if(validClip) lastVideoClipRef.current=validClip;

        if(videoRecorderRef.current===recorder) {
          videoRecorderRef.current=null;
          videoStreamRef.current=null;
          videoChunksRef.current=[];
        }
        stream.getTracks().forEach(track=>track.stop());
        if(videoSegmentTimerRef.current!==null) {
          window.clearTimeout(videoSegmentTimerRef.current);
          videoSegmentTimerRef.current=null;
        }

        const resolver=finishPendingRef.current;
        if(resolver) {
          finishPendingRef.current=null;
          resolver(validClip??lastVideoClipRef.current);
        }
        if(!disposed&&!pendingFineRef.current) window.setTimeout(startRecorder,150);
      };

      try {
        recorder.start(500);
        // Each 8.5-second segment has its own playable container header.
        videoSegmentTimerRef.current=window.setTimeout(()=>{
          if(recorder.state==="recording"&&!pendingFineRef.current) {
            try { recorder.stop(); } catch(error) { console.warn("Could not rotate evidence clip:",error); }
          }
        },8500);
      } catch(error) {
        console.warn("Truck Driver video recorder could not start:",error);
        stream.getTracks().forEach(track=>track.stop());
        videoRecorderRef.current=null;
        videoStreamRef.current=null;
      }
    };

    finishVideoClipRef.current=()=>new Promise(resolve=>{
      const recorder=videoRecorderRef.current;
      if(!recorder || recorder.state!=="recording") {
        resolve(lastVideoClipRef.current);
        return;
      }
      if(videoSegmentTimerRef.current!==null) {
        window.clearTimeout(videoSegmentTimerRef.current);
        videoSegmentTimerRef.current=null;
      }
      finishPendingRef.current=resolve;
      try {
        recorder.stop();
      } catch(error) {
        console.warn("Could not finish Truck Driver evidence clip:",error);
        finishPendingRef.current=null;
        resolve(lastVideoClipRef.current);
      }
    });

    const retry=window.setInterval(startRecorder,500);
    startRecorder();
    return ()=>{
      disposed=true;
      window.clearInterval(retry);
      if(videoSegmentTimerRef.current!==null) window.clearTimeout(videoSegmentTimerRef.current);
      const recorder=videoRecorderRef.current;
      if(recorder && recorder.state!=="inactive") {
        recorder.ondataavailable=null;
        recorder.onstop=null;
        try { recorder.stop(); } catch {}
      }
      videoStreamRef.current?.getTracks().forEach(track=>track.stop());
      videoRecorderRef.current=null;
      videoStreamRef.current=null;
      videoChunksRef.current=[];
      finishPendingRef.current?.(null);
      finishPendingRef.current=null;
      finishVideoClipRef.current=()=>Promise.resolve(null);
    };
  }, []);

  const clearFineEvidence=() => {
    if(activeFine?.videoUrl) URL.revokeObjectURL(activeFine.videoUrl);
    setActiveFine(null);
    pendingFineRef.current=false;
    simRef.current.paused=false;
    setPaused(false);
  };

  useEffect(() => {
    saveRef.current = save;
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    simRef.current.fuel = save.fuel;
    simRef.current.damage = save.damage;
  }, [save]);

  const finishDelivery = () => {
    const sim = simRef.current;
    if (!contract) return;
    const condition = clamp(sim.cargo / 100, 0.25, 1);
    const cleanBonus = sim.cargo >= 90 ? 175 : 0;
    const earned = Math.round(contract.payout * condition) + cleanBonus;
    setSave((current) => ({ ...current, cash: current.cash + earned, deliveries: current.deliveries + 1, fuel: Math.round(sim.fuel * 10) / 10, damage: Math.round(sim.damage * 10) / 10 }));
    setLastPayout(earned);
    setMessage("Freight delivered to " + contract.destination + ". Payout transferred to your garage.");
    sim.phase = "garage"; sim.speed = 0; sim.distanceLeft = 0; sim.lane = 0; sim.cargo = 100; sim.siteSide = -1; sim.worldX = 0; sim.worldZ = 0; sim.heading = 0; sim.targetX = 0; sim.targetZ = 0; sim.legDistance = 0; sim.worldX = 0; sim.worldZ = 0; sim.heading = 0; sim.targetX = 0; sim.targetZ = 0; sim.legDistance = 0;
    setPhase("garage"); setContract(null);
  };
  const interact = () => {
    const sim = simRef.current;
    if (sim.phase === "loading" && contract) {
      sim.speed = 0; sim.footX = sim.worldX; sim.footZ = sim.worldZ; sim.phase = "footPickup";
      setPhase("footPickup"); setMessage("Truck parked. Walk to the glowing PICKUP DEPOT entrance and press E inside to collect the freight.");
    } else if (sim.phase === "footPickup" && contract) {
      const atOffice = Math.hypot(sim.footX - (sim.targetX + sim.siteSide * 18), sim.footZ - (sim.targetZ - 8.5)) <= 4.5;
      if (!atOffice) { setMessage("Keep walking to the glowing depot entrance. The loading desk is inside the building."); return; }
      sim.phase = "returnTruck";
      setPhase("returnTruck"); setMessage("Freight collected. Walk back to your truck and press E beside the cab to get back in.");
    } else if (sim.phase === "returnTruck" && contract) {
      const atTruck = Math.hypot(sim.footX - sim.worldX, sim.footZ - sim.worldZ) <= 4;
      if (!atTruck) { setMessage("Return to the parked truck. Press E when you are next to the driver's door."); return; }
      sim.siteSide = 1; sim.targetX = contract.destinationX; sim.targetZ = contract.destinationZ;
      sim.phase = "delivery"; sim.distanceLeft = Math.abs(sim.targetX - sim.worldX) + Math.abs(sim.targetZ - sim.worldZ); sim.legDistance = sim.distanceLeft; sim.cargo = 100;
      sim.stopSignRemaining = Math.min(90, sim.distanceLeft * 0.38); sim.stopSignDone = false;
      sim.lightRemaining = Math.min(160, sim.distanceLeft * 0.66); sim.lightDone = false;
      sim.speedingSeconds = 0; sim.signalClock = 0;
      setPhase("delivery"); setMessage("You are back in the cab. Follow the GPS route to " + contract.destination + ". Park at the hub, exit, and walk inside to complete delivery.");
    } else if (sim.phase === "dropoff" && contract) {
      sim.speed = 0; sim.footX = sim.worldX; sim.footZ = sim.worldZ; sim.phase = "footDelivery";
      setPhase("footDelivery"); setMessage("Truck parked at the destination. Walk to the glowing DELIVERY HUB entrance and press E at the desk inside.");
    } else if (sim.phase === "footDelivery" && contract) {
      const atOffice = Math.hypot(sim.footX - (sim.targetX + sim.siteSide * 18), sim.footZ - (sim.targetZ - 8.5)) <= 4.5;
      if (!atOffice) { setMessage("Walk through the glowing entrance and reach the delivery desk inside the building."); return; }
      finishDelivery();
    }
  };
  interactRef.current = interact;

  useEffect(() => {
    const codeMap: Record<string, string> = {
      KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d",
      ArrowUp: "arrowup", ArrowDown: "arrowdown", ArrowLeft: "arrowleft", ArrowRight: "arrowright",
      Space: " ",
    };
    const down = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select, [contenteditable='true']"))) return;
      const key = codeMap[event.code] ?? (event.key === " " ? " " : event.key.toLowerCase());
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
      if (key === "e" && !event.repeat) interactRef.current();
      if (key === "p" && !event.repeat) { simRef.current.paused = !simRef.current.paused; setPaused(simRef.current.paused); }
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        keysRef.current[key] = true;
      }
    };
    const up = (event: KeyboardEvent) => {
      const key = codeMap[event.code] ?? (event.key === " " ? " " : event.key.toLowerCase());
      keysRef.current[key] = false;
    };
    const clear = () => { keysRef.current = {}; };
    document.addEventListener("keydown", down, true);
    document.addEventListener("keyup", up, true);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      document.removeEventListener("keydown", down, true);
      document.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
    };
  }, []);

  const startContract = (selected: Contract) => {
    const sim = simRef.current;
    if (pendingFineRef.current) { setMessage("Resolve your current fine or court case before taking another route."); return; }
    if (sim.fuel < 7) { setMessage("Fuel is too low. Refuel in the garage before accepting a contract."); return; }
    if (sim.damage >= 95) { setMessage("Your rig needs repairs before it can leave the garage."); return; }
    setShowIntro(false); setContract(selected); setLastPayout(null); sim.phase = "pickup"; sim.speed = 0; sim.lane = 0; sim.worldX = 0; sim.worldZ = 0; sim.heading = 0;
    sim.targetX = selected.pickupX; sim.targetZ = selected.pickupZ; sim.distanceLeft = Math.abs(selected.pickupX) + Math.abs(selected.pickupZ); sim.legDistance = sim.distanceLeft;
    sim.footX = 0; sim.footZ = 0; sim.siteSide = -1; sim.stopSignRemaining = Math.min(90, sim.distanceLeft * 0.36); sim.stopSignDone = false; sim.lightRemaining = Math.min(160, sim.distanceLeft * 0.62); sim.lightDone = false; sim.speedingSeconds = 0; sim.signalClock = 0;
    sim.cargo = 100; sim.paused = false; setPaused(false); setPhase("pickup");
    setMessage("Drive to the marked loading bay. Avoid traffic and stay between the road edges.");
  };
  const upgrade = (key: "engine" | "handling" | "armor") => {
    const price = key === "engine" ? 1350 + save.engine * 900 : key === "handling" ? 950 + save.handling * 750 : 1100 + save.armor * 850;
    if (save.cash < price) { setMessage("Not enough cash for that upgrade. Take another delivery first."); return; }
    setSave((current) => ({ ...current, cash: current.cash - price, [key]: current[key] + 1 }));
    setMessage(key.charAt(0).toUpperCase() + key.slice(1) + " upgrade installed.");
  };
  const buyTruck = (index: number) => {
    const vehicle = TRUCKS[index];
    if (!vehicle || save.truck >= index) return;
    if (save.cash < vehicle.price) { setMessage("Save a little more cash before buying this truck."); return; }
    setSave((current) => ({ ...current, cash: current.cash - vehicle.price, truck: index, damage: Math.max(0, current.damage - 10) }));
    setMessage(vehicle.name + " purchased. Your new rig is ready.");
  };
  const refuel = () => {
    if (save.fuel >= 99) { setMessage("Fuel tank is already full."); return; }
    if (save.cash < 300) { setMessage("A full refuel costs $300. Complete a contract to earn more."); return; }
    setSave((current) => ({ ...current, cash: current.cash - 300, fuel: 100 }));
    setMessage("Fuel tank filled. Back on the road.");
  };
  const repair = () => {
    if (save.damage <= 0) { setMessage("Your truck is already in perfect condition."); return; }
    const price = Math.max(150, Math.ceil(save.damage * 19));
    if (save.cash < price) { setMessage("Not enough cash for repairs."); return; }
    setSave((current) => ({ ...current, cash: current.cash - price, damage: 0 }));
    setMessage("Repairs complete. Truck condition restored.");
  };
  const togglePause = () => { if(activeFine)return; simRef.current.paused=!simRef.current.paused;setPaused(simRef.current.paused); };
  const toggleOwnerGreen = () => { if(!isOwner)return;const next=!simRef.current.ownerGreenMode;simRef.current.ownerGreenMode=next;setOwnerGreenMode(next);toast.success(next?"Owner Green Wave enabled. All city signals stay green.":"Owner Green Wave disabled."); };
  const setControl = (key: string, active: boolean) => { keysRef.current[key] = active; };
  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === viewportRef.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);
  const toggleFullscreen = async () => {
    const viewport = viewportRef.current;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (viewport?.requestFullscreen) await viewport.requestFullscreen();
      else setMessage("Fullscreen is not supported by this browser.");
    } catch {
      setMessage("Fullscreen could not be opened. Check your browser permissions.");
    }
  };
  const phaseLabel = phase === "pickup" ? "TO PICKUP" : phase === "loading" ? "PARK & EXIT" : phase === "footPickup" ? "COLLECT FREIGHT" : phase === "returnTruck" ? "RETURN TO TRUCK" : phase === "delivery" ? "IN TRANSIT" : phase === "dropoff" ? "PARK & EXIT" : phase === "footDelivery" ? "DELIVER INSIDE" : "GARAGE";
  const progress = contract && phase !== "garage" ? 100 * (1 - hud.distance / Math.max(1, hud.totalDistance)) : 0;
  const badge = save.deliveries >= 25 ? "Pro Hauler" : save.deliveries >= 10 ? "Road Regular" : save.deliveries >= 5 ? "Rookie Driver" : "New Driver";

  return <div className="min-h-screen bg-slate-950 text-slate-100">
    <div className="mx-auto max-w-[1600px] space-y-4 p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={onBack} className="border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"><ArrowLeft className="h-4 w-4" /></Button>
          <div><div className="flex items-center gap-2"><Truck className="h-5 w-5 text-sky-400" /><h1 className="text-xl font-black tracking-tight sm:text-2xl">TRUCK DRIVER</h1><span className="rounded-full border border-sky-400/30 bg-sky-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-sky-300">3D beta</span></div><p className="text-xs text-slate-400">Freight operations · Driver {username}</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2"><p className="text-[10px] uppercase tracking-wider text-slate-500">Garage balance</p><p className="flex items-center gap-1 font-bold text-emerald-300"><Banknote className="h-4 w-4" />{"$" + save.cash.toLocaleString()}</p></div>
          <div className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2"><p className="text-[10px] uppercase tracking-wider text-slate-500">Deliveries</p><p className="font-bold">{save.deliveries} <span className="text-xs font-medium text-slate-400">· {badge}</span></p></div>
        </div>
      </div>

      <div
        ref={viewportRef}
        tabIndex={0}
        onPointerDown={() => viewportRef.current?.focus({ preventScroll: true })}
        aria-label="Truck driving view. Click here, then use W A S D or the arrow keys to drive."
        className={"relative overflow-hidden bg-sky-200 shadow-2xl shadow-black/30 outline-none " + (isFullscreen ? "fixed inset-0 z-[100] h-screen min-h-0 w-screen rounded-none border-0" : "h-[min(67vh,760px)] min-h-[430px] rounded-2xl border border-slate-700")}
      >
        <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 8, 19], fov: 57, near: 0.1, far: 4200 }} gl={{ antialias: true, powerPreference: "high-performance" }} onCreated={({ gl, camera, scene, invalidate }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.12;
          camera.position.set(0, 8, 19);
          camera.lookAt(0, 1.75, -5);
          const restoreSceneTextures = () => {
            scene.traverse((object) => {
              const mesh = object as THREE.Mesh;
              if (!mesh.material) return;
              const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              materials.forEach((material) => {
                material.needsUpdate = true;
                Object.values(material).forEach((value) => {
                  if (value instanceof THREE.Texture) value.needsUpdate = true;
                });
              });
            });
            invalidate();
          };
          gl.domElement.addEventListener("webglcontextrestored", restoreSceneTextures);
        }}>
          <TruckWorld simRef={simRef} saveRef={saveRef} keysRef={keysRef} onFine={(amount,reason,evidence)=>{if(pendingFineRef.current)return;pendingFineRef.current=true;simRef.current.paused=true;setPaused(true);const fineAt=Date.now();const available=videoRecorderRef.current?.state==="recording";setActiveFine({amount,reason,evidence,videoState:available?"recording":"unavailable",videoBlob:null,videoUrl:null});if(available){void finishVideoClipRef.current(fineAt).then(blob=>{if(!blob){setActiveFine(current=>current?{...current,videoState:"unavailable"}:current);return;}const url=URL.createObjectURL(blob);setActiveFine(current=>{if(!current){URL.revokeObjectURL(url);return null;}return{...current,videoBlob:blob,videoUrl:url,videoState:"ready"};});});}}}
            onHud={(next) => {
              setHud(next);
              setSave((current) => {
                const fuel = Math.round(next.fuel * 10) / 10; const damage = Math.round(next.damage * 10) / 10;
                if (Math.abs(current.fuel - fuel) < 0.8 && Math.abs(current.damage - damage) < 0.8) return current;
                return { ...current, fuel, damage };
              });
            }}
            onPhaseChange={(next) => {
              setPhase(next);
              if (next === "loading") setMessage("Pickup bay reached. Parked automatically. Press E or EXIT TRUCK, then walk to the glowing building.");
              if (next === "dropoff") setMessage("Destination reached. Truck parked automatically. Press E or EXIT TRUCK, then walk into the delivery hub.");
            }}
          />
        </Canvas>

        {activeFine&&<TruckFineCourt fine={activeFine} username={username}
          onPaid={()=>{const amount=activeFine.amount;setSave(current=>({...current,cash:Math.max(0,current.cash-amount),fines:current.fines+amount}));setMessage("Fine paid: $"+amount.toLocaleString()+" · "+activeFine.reason);clearFineEvidence();}}
          onApproved={()=>{setMessage("Court dismissed your fine. Continue your route.");clearFineEvidence();}}
          onPayDeclined={(amount)=>{setSave(current=>({...current,cash:Math.max(0,current.cash-amount),fines:current.fines+amount}));setMessage("Court upheld the fine. Fine paid: $"+amount.toLocaleString());clearFineEvidence();}}
        />}
        {showIntro && phase === "garage" && (
          <div className="absolute inset-0 z-[80] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-md sm:p-5">
            <section role="dialog" aria-modal="true" aria-label="Truck Driver handbook" className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-cyan-300/35 bg-slate-950/98 shadow-2xl shadow-black/60">
              <header className="shrink-0 border-b border-white/10 bg-gradient-to-r from-cyan-950/80 to-slate-900 px-4 py-4 sm:px-6">
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.22em] text-cyan-300"><Truck className="h-4 w-4" /> Port Meridian · Driver handbook</div>
                <h2 className="mt-2 text-2xl font-black leading-tight text-white sm:text-3xl">Welcome to Truck Driver.</h2>
                <p className="mt-1 text-sm text-slate-300">Read the controls and delivery steps before your first shift. You can reopen this guide from the in-game Dashboard.</p>
              </header>
              <div className="min-h-0 space-y-3 overflow-y-auto p-4 sm:p-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-sky-300/20 bg-slate-900 p-3">
                    <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-sky-300">Keyboard · driving</p>
                    <div className="space-y-2 text-xs text-slate-200">
                      <p><kbd className="rounded bg-slate-800 px-2 py-1 font-black text-white">W</kbd> / <kbd className="rounded bg-slate-800 px-2 py-1 font-black text-white">↑</kbd> Accelerate</p>
                      <p><kbd className="rounded bg-slate-800 px-2 py-1 font-black text-white">S</kbd> / <kbd className="rounded bg-slate-800 px-2 py-1 font-black text-white">↓</kbd> Brake; keep holding after stopping to reverse</p>
                      <p><kbd className="rounded bg-slate-800 px-2 py-1 font-black text-white">A</kbd> <kbd className="rounded bg-slate-800 px-2 py-1 font-black text-white">D</kbd> or arrow keys · Steer</p>
                      <p><kbd className="rounded bg-slate-800 px-2 py-1 font-black text-white">SPACE</kbd> Handbrake</p>
                      <p><kbd className="rounded bg-slate-800 px-2 py-1 font-black text-white">E</kbd> Exit / enter / interact</p>
                      <p><kbd className="rounded bg-slate-800 px-2 py-1 font-black text-white">P</kbd> Pause</p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-emerald-300/20 bg-slate-900 p-3">
                    <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-emerald-300">Touchscreen controls</p>
                    <div className="space-y-2 text-xs text-slate-200">
                      <p><b className="text-white">LEFT / RIGHT</b> Steer or walk</p>
                      <p><b className="text-white">GAS / WALK</b> Move forward</p>
                      <p><b className="text-white">BRAKE / BACK</b> Slow down or move backward</p>
                      <p><b className="text-white">HANDBRAKE</b> Hold for a quick stop</p>
                      <p><b className="text-white">E · ACTION</b> Interact with nearby objects</p>
                      <p><b className="text-white">DASHBOARD</b> Contracts, fuel, repairs and upgrades</p>
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-amber-200">Your first delivery · 5 steps</p>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
                    <li>Choose an unlocked contract from the Dashboard or contract board.</li>
                    <li>Follow the cyan road arrows, GPS prompt and minimap to the pickup depot.</li>
                    <li>Stop at the depot and press E to exit. Walk to the glowing entrance and press E to collect the freight.</li>
                    <li>Walk back to your truck, press E beside the cab, then follow the GPS route to the delivery hub.</li>
                    <li>Park, exit the truck, walk to the glowing delivery entrance and interact to finish the job.</li>
                  </ol>
                </div>
                <div className="rounded-xl border border-rose-300/20 bg-rose-300/5 p-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-rose-200">Traffic laws · avoid fines</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-200">Keep below the speed limit shown in the HUD. Stop completely at stop signs, obey red lights and slow down in rain because the speed limit is lower. Fines reduce your cash. Protect the cargo by driving smoothly.</p>
                </div>
                <div className="rounded-xl border border-cyan-300/20 bg-cyan-300/5 p-3 text-xs text-slate-300">
                  <b className="text-cyan-200">Navigation tip:</b> The top-left GPS tells you the next turn and distance. Cyan arrows guide the road; the minimap shows your position and target. Open the Dashboard any time without leaving fullscreen.
                </div>
              </div>
              <footer className="shrink-0 border-t border-white/10 bg-slate-900 p-3 sm:px-5">
                <button type="button" onClick={() => { setShowIntro(false); contractListRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-sm font-black uppercase tracking-wider text-slate-950 shadow-lg shadow-cyan-900/30 transition hover:bg-cyan-300">
                  Got it, let's drive <ArrowDown className="h-4 w-4" />
                </button>
              </footer>
            </section>
          </div>
        )}

        {dashboardOpen && (
          <div className="absolute inset-0 z-[95] flex items-center justify-center bg-slate-950/85 p-2 backdrop-blur-md sm:p-5" onClick={() => setDashboardOpen(false)}>
            <section role="dialog" aria-modal="true" aria-label="Driver dashboard" onClick={(event) => event.stopPropagation()} className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-cyan-300/30 bg-slate-950 text-white shadow-2xl shadow-black/60">
              <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-slate-900 px-4 py-3 sm:px-5">
                <div className="min-w-0"><p className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-300">Port Meridian · In-cab system</p><h2 className="text-xl font-black sm:text-2xl">Driver dashboard</h2><p className="text-xs text-slate-400">Contracts, truck services and driver status. No need to leave fullscreen.</p></div>
                <Button variant="secondary" size="sm" onClick={() => setDashboardOpen(false)} className="shrink-0 bg-slate-800 text-white hover:bg-slate-700">Close ✕</Button>
              </header>
              <div className="grid min-h-0 gap-3 overflow-y-auto p-3 sm:grid-cols-[1.15fr_0.85fr] sm:p-4">
                <div className="space-y-3">
                  <div className="rounded-xl border border-cyan-300/20 bg-cyan-400/5 p-3">
                    <div className="flex items-center justify-between gap-2"><h3 className="font-black"><Package className="mr-2 inline h-4 w-4 text-cyan-300" />{phase === "garage" ? "Available contracts" : "Active contract"}</h3><span className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">{phaseLabel}</span></div>
                    {phase === "garage" ? <div className="mt-3 space-y-2">
                      {CONTRACTS.map((job) => {
                        const locked = save.deliveries < job.required;
                        return <button key={job.id} type="button" disabled={locked} onClick={() => { startContract(job); setDashboardOpen(false); }} className={"w-full rounded-xl border p-3 text-left transition " + (locked ? "cursor-not-allowed border-slate-800 bg-slate-900/50 opacity-40" : "border-slate-700 bg-slate-900 hover:border-cyan-300/70 hover:bg-slate-800")}>
                          <div className="flex items-start justify-between gap-2"><span className="text-sm font-bold">{job.title}</span><span className="whitespace-nowrap text-sm font-black text-emerald-300">{"$" + job.payout.toLocaleString()}</span></div>
                          <p className="mt-1 text-xs text-slate-400">{job.cargo} · {job.distance.toLocaleString()} m</p>
                          {locked && <p className="mt-1 text-[10px] font-bold text-amber-300">Unlock at {job.required} deliveries</p>}
                        </button>;
                      })}
                    </div> : <div className="mt-3 rounded-lg bg-slate-900 p-3">
                      <p className="font-bold">{contract?.title}</p><p className="mt-1 text-xs text-slate-300">{contract?.cargo} → {contract?.destination}</p><p className="mt-2 text-xs text-cyan-200">{message}</p>
                      <p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Finish this delivery before accepting another contract.</p>
                    </div>}
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                    <h3 className="font-black"><Truck className="mr-2 inline h-4 w-4 text-sky-300" /> Driver & truck status</h3>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-slate-950 p-3"><p className="text-slate-400">Balance</p><p className="mt-1 text-lg font-black text-emerald-300">{"$" + save.cash.toLocaleString()}</p></div>
                      <div className="rounded-lg bg-slate-950 p-3"><p className="text-slate-400">Deliveries</p><p className="mt-1 text-lg font-black">{save.deliveries}</p></div>
                      <div className="rounded-lg bg-slate-950 p-3"><p className="text-slate-400">Fuel</p><p className="mt-1 text-lg font-black">{Math.round(save.fuel)}%</p></div>
                      <div className="rounded-lg bg-slate-950 p-3"><p className="text-slate-400">Truck damage</p><p className="mt-1 text-lg font-black">{Math.round(save.damage)}%</p></div>
                    </div>
                    <p className="mt-2 text-[10px] text-slate-500">Current rig: {(TRUCKS[save.truck] ?? TRUCKS[0]!).name} · Fines paid: ${save.fines.toLocaleString()}</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                    <h3 className="font-black"><Wrench className="mr-2 inline h-4 w-4 text-amber-300" /> Quick services</h3>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Button size="sm" variant="secondary" disabled={save.fuel >= 99 || save.cash < 300 || phase !== "garage"} onClick={refuel} className="bg-slate-800 text-white hover:bg-slate-700"><Fuel className="mr-1 h-4 w-4" /> Refuel $300</Button>
                      <Button size="sm" variant="secondary" disabled={save.damage <= 0 || save.cash < Math.max(150, Math.ceil(save.damage * 19)) || phase !== "garage"} onClick={repair} className="bg-slate-800 text-white hover:bg-slate-700"><Wrench className="mr-1 h-4 w-4" /> Repair</Button>
                    </div>
                    <p className="mt-3 text-[10px] leading-relaxed text-slate-500">Services are available in the garage. They cannot interrupt an active delivery.</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                    <h3 className="font-black"><Zap className="mr-2 inline h-4 w-4 text-violet-300" /> Quick upgrades</h3>
                    <div className="mt-3 space-y-2">
                      {(["engine", "handling", "armor"] as const).map((key) => {
                        const price = key === "engine" ? 1350 + save.engine * 900 : key === "handling" ? 950 + save.handling * 750 : 1100 + save.armor * 850;
                        return <div key={key} className="flex items-center justify-between gap-2 rounded-lg bg-slate-950 p-2"><div><p className="text-xs font-bold capitalize">{key} · Lv {save[key]}</p><p className="text-[10px] text-slate-500">{"$" + price.toLocaleString()}</p></div><Button size="sm" disabled={save.cash < price || phase !== "garage"} onClick={() => upgrade(key)} className="h-8 bg-violet-500 px-2 text-[10px] font-bold text-white hover:bg-violet-400">Upgrade</Button></div>;
                      })}
                    </div>
                  </div>
                  <div className="rounded-xl border border-cyan-400/30 bg-slate-900/90 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-black text-sm"><Signpost className="mr-2 inline h-4 w-4 text-cyan-300" /> Driver handbook · Controls & rules</h3>
                      <span className="rounded-md bg-cyan-400/10 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-cyan-200">Quick guide</span>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg bg-slate-950 p-3">
                        <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-sky-300">Driving · keyboard</p>
                        <div className="space-y-1.5 text-[11px] text-slate-300">
                          <p><kbd className="rounded bg-slate-800 px-1.5 py-1 font-black text-white">W</kbd> / <kbd className="rounded bg-slate-800 px-1.5 py-1 font-black text-white">↑</kbd> Accelerate</p>
                          <p><kbd className="rounded bg-slate-800 px-1.5 py-1 font-black text-white">S</kbd> / <kbd className="rounded bg-slate-800 px-1.5 py-1 font-black text-white">↓</kbd> Brake; hold after stopping to reverse</p>
                          <p><kbd className="rounded bg-slate-800 px-1.5 py-1 font-black text-white">A</kbd> <kbd className="rounded bg-slate-800 px-1.5 py-1 font-black text-white">D</kbd> / <kbd className="rounded bg-slate-800 px-1.5 py-1 font-black text-white">←</kbd> <kbd className="rounded bg-slate-800 px-1.5 py-1 font-black text-white">→</kbd> Steer</p>
                          <p><kbd className="rounded bg-slate-800 px-1.5 py-1 font-black text-white">SPACE</kbd> Handbrake</p>
                          <p><kbd className="rounded bg-slate-800 px-1.5 py-1 font-black text-white">E</kbd> Interact / exit / enter</p>
                          <p><kbd className="rounded bg-slate-800 px-1.5 py-1 font-black text-white">P</kbd> Pause</p>
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-950 p-3">
                        <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-emerald-300">Touchscreen</p>
                        <div className="space-y-1.5 text-[11px] text-slate-300">
                          <p><b className="text-white">◀ LEFT / RIGHT ▶</b> Steer the truck or walk</p>
                          <p><b className="text-white">GAS / WALK</b> Move forward</p>
                          <p><b className="text-white">BRAKE / BACK</b> Slow down or move backward</p>
                          <p><b className="text-white">HANDBRAKE</b> Hold to stop quickly</p>
                          <p><b className="text-white">E · ACTION</b> Use the nearby interaction</p>
                          <p><b className="text-white">DASHBOARD</b> Open jobs, services and upgrades without leaving fullscreen</p>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 rounded-lg border border-amber-300/20 bg-amber-300/5 p-3">
                      <p className="text-[10px] font-black uppercase tracking-widest text-amber-200">Your delivery, step by step</p>
                      <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] leading-relaxed text-slate-300">
                        <li>Choose an available contract in the Dashboard or contract board.</li>
                        <li>Follow the cyan GPS arrows and minimap to the pickup depot.</li>
                        <li>Stop, press E to get out, walk to the glowing entrance, then press E to collect freight.</li>
                        <li>Walk back to the truck, press E beside the cab, and drive to the destination.</li>
                        <li>Park at the destination, get out, walk to its entrance, and interact to finish the delivery.</li>
                      </ol>
                    </div>
                    <div className="mt-3 rounded-lg border border-rose-300/20 bg-rose-300/5 p-3">
                      <p className="text-[10px] font-black uppercase tracking-widest text-rose-200">Avoid fines</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-300">Watch the speed-limit and traffic-light indicators in the top-right HUD. Slow down for stop signs and come to a complete stop; do not run red lights. Speeding, ignoring traffic controls and unsafe driving can cost money. Rain lowers the speed limit, so check the HUD.</p>
                    </div>
                    <p className="mt-2 text-[10px] leading-relaxed text-slate-500">Tip: open the Dashboard any time for this guide. GPS arrows show the next turn; the minimap shows your truck, route and destination.</p>
                  </div>
                </div>
              </div>
              <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-slate-900 px-4 py-3">
                <span className="text-[10px] text-slate-500">Dashboard stays inside the game view.</span>
                <Button onClick={() => setDashboardOpen(false)} className="bg-cyan-400 font-black text-slate-950 hover:bg-cyan-300">Back to driving</Button>
              </footer>
            </section>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 sm:p-4">
          <div className="max-w-[70%] rounded-xl border border-white/20 bg-slate-950/75 px-3 py-2 shadow-lg backdrop-blur">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-sky-300"><MapPin className="h-3 w-3" /> GPS · {phaseLabel}</div>
            <p className="mt-1 truncate text-sm font-bold">{contract ? phase === "pickup" || phase === "loading" || phase === "footPickup" || phase === "returnTruck" ? "Pinecrest Loading Depot" : contract.destination : "Port Meridian Freight Yard"}</p>
            <p className="mt-0.5 text-[11px] text-slate-300">{contract ? (phase === "footPickup" || phase === "footDelivery" ? "Walk to the glowing building · " + hud.footDistance + " m to entrance" : phase === "returnTruck" ? "Return to cab · " + hud.truckDistance + " m away" : hud.distance.toLocaleString() + " m remaining") : "Select a contract below to get rolling."}</p>
            {contract && <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-cyan-200">{phase === "footPickup" || phase === "footDelivery" ? "ON FOOT · W A S D TO WALK · E AT THE DESK" : phase === "returnTruck" ? "ON FOOT · WALK BACK TO THE TRUCK · E TO ENTER" : "GPS ROUTE · CITY STREETS"}</p>}
            {contract && <div className="mt-2 flex items-center gap-2 rounded-lg border border-cyan-300/25 bg-cyan-400/10 px-2.5 py-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-cyan-300 text-slate-950 shadow-lg shadow-cyan-900/30">
                {hud.navDirection === "LEFT" ? <ArrowLeft className="h-5 w-5" /> : hud.navDirection === "RIGHT" ? <ArrowRight className="h-5 w-5" /> : hud.navDirection === "ARRIVE" ? <MapPin className="h-5 w-5" /> : <ArrowUp className="h-5 w-5" />}
              </span>
              <span className="min-w-0"><span className="block text-[9px] font-black uppercase tracking-widest text-cyan-200">{hud.navDirection === "ARRIVE" ? "ARRIVAL" : hud.navDirection === "STRAIGHT" ? "CONTINUE" : hud.navDirection === "LEFT" || hud.navDirection === "RIGHT" ? "NEXT TURN" : "GPS"}</span><span className="block text-[10px] font-bold leading-tight text-white">{hud.navText}</span></span>
            </div>}
            {contract && <div className="mt-2 h-1.5 w-44 max-w-full overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: clamp(progress, 0, 100) + "%" }} /></div>}
          </div>
          <div className="rounded-xl border border-white/20 bg-slate-950/75 px-3 py-2 text-right shadow-lg backdrop-blur">
            <div className="flex items-center justify-end gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-300">{hud.weather === "Rain" ? <CloudRain className="h-3 w-3 text-sky-300" /> : <Sun className="h-3 w-3 text-amber-300" />}{hud.weather}</div>
            <p className="mt-1 font-mono text-lg font-black tabular-nums">{hud.speed} <span className="text-xs font-semibold text-slate-400">KM/H</span></p>
            <div className="mt-1 flex items-center justify-end gap-2 text-[10px] text-slate-300"><span>LIMIT {hud.speedLimit}</span><span className={hud.signal==="RED"?"font-black text-rose-300":hud.signal==="YELLOW"?"font-black text-amber-300":"font-black text-emerald-300"}>● {hud.signal}</span></div>
            <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-300"><Fuel className="h-3 w-3" /> {Math.round(hud.fuel)}% fuel</div>
          </div>
        </div>

        <CityMap contract={contract} phase={phase} distance={hud.distance} totalDistance={hud.totalDistance} heading={simRef.current.heading}
          currentX={phase === "footPickup" || phase === "returnTruck" || phase === "footDelivery" ? simRef.current.footX : simRef.current.worldX}
          currentZ={phase === "footPickup" || phase === "returnTruck" || phase === "footDelivery" ? simRef.current.footZ : simRef.current.worldZ}
          targetX={phase === "footPickup" || phase === "footDelivery" ? simRef.current.targetX + simRef.current.siteSide * 18 : phase === "returnTruck" ? simRef.current.worldX : simRef.current.targetX}
          targetZ={phase === "footPickup" || phase === "footDelivery" ? simRef.current.targetZ - 8.5 : phase === "returnTruck" ? simRef.current.worldZ : simRef.current.targetZ} />
        <div className="pointer-events-none absolute bottom-3 left-3 flex items-end gap-2 sm:bottom-4 sm:left-4">
          <div className="rounded-xl border border-white/20 bg-slate-950/80 p-3 shadow-lg backdrop-blur"><p className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Speedometer</p><p className="font-mono text-3xl font-black leading-none tabular-nums text-white">{hud.speed}<span className="ml-1 text-xs text-slate-400">KM/H</span></p><div className="mt-2 h-1.5 w-28 overflow-hidden rounded-full bg-slate-700"><div className="h-full rounded-full bg-sky-400" style={{ width: clamp(hud.speed / 1.4, 0, 100) + "%" }} /></div></div>
          <div className="hidden rounded-xl border border-white/20 bg-slate-950/80 p-3 text-xs shadow-lg backdrop-blur sm:block"><p className="flex items-center gap-2 text-slate-300"><Package className="h-3.5 w-3.5 text-amber-300" /> Cargo condition</p><p className="mt-1 text-lg font-black">{hud.cargo}%</p></div>
        </div>
        <div className="absolute bottom-3 right-3 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center justify-end gap-1.5 sm:bottom-4 sm:right-4">
          {isOwner&&<Button size="sm" variant="secondary" title="Secret owner control: turn every intersection light green" onClick={toggleOwnerGreen} className={ownerGreenMode?"border border-emerald-300 bg-emerald-500 text-slate-950 hover:bg-emerald-400":"border border-emerald-300/40 bg-slate-950/90 text-emerald-100 hover:bg-slate-800"}>● {ownerGreenMode?"GREEN WAVE ON":"GREEN WAVE"}</Button>}
          <Button size="sm" variant="secondary" onClick={() => setDashboardOpen(true)} className="border border-cyan-300/40 bg-slate-950/90 text-cyan-100 hover:bg-slate-800"><Map className="mr-1 h-3.5 w-3.5" /> DASHBOARD</Button>
          <Button size="sm" variant="secondary" onClick={togglePause} className="border border-white/20 bg-slate-950/85 text-white hover:bg-slate-800">{paused ? <Play className="mr-1 h-3.5 w-3.5" /> : <Pause className="mr-1 h-3.5 w-3.5" />}{paused ? "Resume" : "Pause"}</Button>
          <Button size="sm" variant="secondary" onClick={toggleFullscreen} className="border border-white/20 bg-slate-950/85 text-white hover:bg-slate-800">
            {isFullscreen ? <Minimize2 className="mr-1 h-3.5 w-3.5" /> : <Maximize2 className="mr-1 h-3.5 w-3.5" />}
            {isFullscreen ? "Exit" : "Fullscreen"}
          </Button>
          {(phase === "loading" || phase === "dropoff") && <Button size="sm" onClick={interact} className="bg-cyan-400 font-black text-slate-950 hover:bg-cyan-300">EXIT TRUCK</Button>}
          {(phase === "footPickup" || phase === "footDelivery") && <Button size="sm" onClick={interact} disabled={hud.footDistance > 4} className="bg-emerald-400 font-black text-slate-950 hover:bg-emerald-300 disabled:opacity-45">{phase === "footPickup" ? "COLLECT FREIGHT" : "DELIVER CARGO"}</Button>}
          {phase === "returnTruck" && <Button size="sm" onClick={interact} disabled={hud.truckDistance > 4} className="bg-cyan-400 font-black text-slate-950 hover:bg-cyan-300 disabled:opacity-45">ENTER TRUCK</Button>}
        </div>
        <div className="absolute bottom-[4.7rem] right-3 flex max-w-[calc(100%-1.5rem)] flex-wrap justify-end gap-1.5 sm:bottom-[5.1rem]" onContextMenu={(event) => event.preventDefault()}>
          {([["a", "◀ LEFT"], ["d", "RIGHT ▶"], ["s", phase === "footPickup" || phase === "returnTruck" || phase === "footDelivery" ? "BACK" : "BRAKE"], ["w", phase === "footPickup" || phase === "returnTruck" || phase === "footDelivery" ? "WALK" : "GAS"]] as [string, string][]).map(([key, label]) => <Button key={key} size="sm" variant="secondary" onPointerDown={(event) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); setControl(key, true); }} onPointerUp={() => setControl(key, false)} onPointerCancel={() => setControl(key, false)} onLostPointerCapture={() => setControl(key, false)} className="h-11 min-w-[3.8rem] touch-none select-none bg-slate-950/90 px-2 text-[10px] font-black text-white sm:min-w-[4.6rem]">{label}</Button>)}
          <Button size="sm" variant="secondary" onPointerDown={(event) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); setControl(" ", true); }} onPointerUp={() => setControl(" ", false)} onPointerCancel={() => setControl(" ", false)} onLostPointerCapture={() => setControl(" ", false)} className="h-11 min-w-[3.8rem] touch-none select-none bg-amber-500/90 px-2 text-[10px] font-black text-slate-950">HANDBRAKE</Button>
          <Button size="sm" onClick={interact} className="h-11 min-w-[3.8rem] bg-emerald-400 px-3 text-[10px] font-black text-slate-950 hover:bg-emerald-300">E · ACTION</Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Card ref={contractListRef} className="border-slate-800 bg-slate-900/90 p-4 text-slate-100">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="flex items-center gap-2 text-lg font-black"><Package className="h-5 w-5 text-sky-400" /> {phase === "garage" ? "STEP 1 · Choose a contract" : "Freight contracts"}</h2><p className="text-xs text-slate-400">{phase === "garage" ? "Select a job below to unlock the truck and start your route." : "Choose a job, collect the cargo, then deliver it intact."}</p></div>{contract && <span className="rounded-lg bg-sky-400/10 px-2 py-1 text-xs font-bold text-sky-300">{contract.title}</span>}</div>
          {phase === "garage" ? <div className="grid gap-2 md:grid-cols-2">
            {CONTRACTS.map((job) => {
              const locked = save.deliveries < job.required;
              return <button key={job.id} type="button" disabled={locked} onClick={() => startContract(job)} className={"rounded-xl border p-3 text-left transition-all " + (locked ? "cursor-not-allowed border-slate-800 bg-slate-950/50 opacity-45" : "border-slate-700 bg-slate-950/60 hover:border-sky-400/70 hover:bg-slate-800/80")}>
                <div className="flex items-start justify-between gap-2"><p className="font-bold">{job.title}</p><span className="whitespace-nowrap text-sm font-black text-emerald-300">{"$" + job.payout.toLocaleString()}</span></div>
                <p className="mt-1 text-xs text-slate-400">{job.cargo}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500"><span>{job.weight}</span><span>{job.distance.toLocaleString()} m route</span></div>
                {locked && <p className="mt-2 text-[10px] font-semibold text-amber-300">Unlock at {job.required} deliveries</p>}
              </button>;
            })}
          </div> : <div className="rounded-xl border border-sky-400/25 bg-sky-400/5 p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-sky-300">{phaseLabel}</p><h3 className="mt-1 text-xl font-black">{contract?.title}</h3>
            <p className="mt-1 text-sm text-slate-300">{contract?.cargo} → {contract?.destination}</p><p className="mt-3 text-xs text-slate-400">{message}</p>
            {(phase === "loading" || phase === "dropoff") && <Button className="mt-4 bg-emerald-500 font-bold text-slate-950 hover:bg-emerald-400" onClick={interact}>{phase === "loading" ? "Load the freight" : "Complete delivery"}</Button>}
            {(phase === "pickup" || phase === "delivery" || phase === "footPickup" || phase === "returnTruck" || phase === "footDelivery") && <p className="mt-3 text-xs text-slate-400">{phase === "footPickup" || phase === "returnTruck" || phase === "footDelivery" ? "WASD / arrows walk · E interact at the highlighted door or beside the truck · P pause" : "W / ↑ throttle · S / ↓ brake, then reverse · A / D or ← / → steer · Space handbrake · E exit / interact · P pause"}</p>}
          </div>}
          {message && <p className="mt-3 rounded-lg bg-slate-950/80 px-3 py-2 text-xs text-slate-300">{message}</p>}
          {lastPayout !== null && <div className="mt-3 flex items-center justify-between rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2"><span className="text-sm font-semibold text-emerald-200">Delivery payout</span><span className="font-black text-emerald-300">{"+$" + lastPayout.toLocaleString()}</span></div>}
        </Card>

        <Card className="border-slate-800 bg-slate-900/90 p-4 text-slate-100">
          <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="flex items-center gap-2 text-lg font-black"><Wrench className="h-5 w-5 text-amber-300" /> Garage & upgrades</h2><p className="text-xs text-slate-400">{(TRUCKS[save.truck] ?? TRUCKS[0]!).name}</p></div><Truck className="h-7 w-7 text-slate-500" /></div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-slate-950 p-3"><div className="mb-1 flex items-center justify-between text-xs text-slate-400"><span>Fuel</span><Fuel className="h-3.5 w-3.5" /></div><p className="text-lg font-black">{Math.round(save.fuel)}%</p><Progress value={save.fuel} className="mt-2 h-1.5" /></div>
            <div className="rounded-lg bg-slate-950 p-3"><div className="mb-1 flex items-center justify-between text-xs text-slate-400"><span>Damage</span><ShieldCheck className="h-3.5 w-3.5" /></div><p className="text-lg font-black">{Math.round(save.damage)}%</p><Progress value={save.damage} className="mt-2 h-1.5 [&>div]:bg-rose-400" /></div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="col-span-2 rounded-lg bg-slate-950 px-3 py-2 text-xs text-slate-400">Traffic fines paid: <span className="font-black text-rose-300">${save.fines.toLocaleString()}</span> · City speed limit: 60 km/h (45 in rain)</div>
            <Button size="sm" variant="outline" onClick={refuel} className="border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"><Fuel className="mr-2 h-3.5 w-3.5" /> Refuel $300</Button>
            <Button size="sm" variant="outline" onClick={repair} className="border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"><Wrench className="mr-2 h-3.5 w-3.5" /> Repair</Button>
          </div>
          <div className="mt-4 space-y-2">
            {(["engine", "handling", "armor"] as const).map((key) => {
              const price = key === "engine" ? 1350 + save.engine * 900 : key === "handling" ? 950 + save.handling * 750 : 1100 + save.armor * 850;
              return <div key={key} className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 px-3 py-2"><div><p className="text-sm font-bold capitalize">{key}</p><p className="text-[10px] text-slate-500">Level {save[key]}</p></div><Button size="sm" variant="secondary" disabled={save.cash < price} onClick={() => upgrade(key)} className="h-8 text-xs">{"Upgrade · $" + price.toLocaleString()}</Button></div>;
            })}
          </div>
          <div className="mt-4 border-t border-slate-800 pt-3"><p className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-400">Truck dealership</p>
            {TRUCKS.map((vehicle, index) => <div key={vehicle.name} className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-slate-950 px-3 py-2">
              <div><p className="text-xs font-bold">{vehicle.name}</p><p className="text-[10px] text-slate-500">{vehicle.description}</p></div>
              {save.truck >= index ? <span className="text-[10px] font-bold text-emerald-300">OWNED</span> : <Button size="sm" disabled={save.cash < vehicle.price} onClick={() => buyTruck(index)} className="h-8 text-xs">{"$" + vehicle.price.toLocaleString()}</Button>}
            </div>)}
          </div>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[{ name: "Rookie Driver", count: 5, description: "Complete 5 deliveries" }, { name: "Road Regular", count: 10, description: "Complete 10 deliveries" }, { name: "Pro Hauler", count: 25, description: "Complete 25 deliveries" }].map((achievement) => <div key={achievement.name} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 px-3 py-3">
          <div className={"rounded-lg p-2 " + (save.deliveries >= achievement.count ? "bg-amber-400/15 text-amber-300" : "bg-slate-800 text-slate-500")}><Trophy className="h-5 w-5" /></div>
          <div className="min-w-0"><p className="text-sm font-bold">{achievement.name}</p><p className="text-[10px] text-slate-500">{achievement.description}</p><p className="mt-0.5 text-[10px] font-semibold text-slate-400">{Math.min(save.deliveries, achievement.count)} / {achievement.count}</p></div>
        </div>)}
      </div>
    </div>
  </div>;
}
