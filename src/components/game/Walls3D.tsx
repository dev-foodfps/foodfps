import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WALL_COLORS, WALL_DURABILITY, type Wall } from "@/lib/buildWalls";

/** Draws the shared 2D walls as boxes on the 3D ground. World = 2D pixels / S. */
export const Walls3D = ({ wallsRef, scale, height = 2.5, baseY = 0 }: { wallsRef: MutableRefObject<Wall[]>; scale: number; height?: number; baseY?: number }) => {
  const group = useRef<THREE.Group>(null);
  const meshes = useRef(new Map<number, THREE.Mesh>());
  useFrame(() => {
    const g = group.current; if (!g) return;
    const live = new Set<number>();
    for (const w of wallsRef.current) {
      live.add(w.id);
      let m = meshes.current.get(w.id);
      if (!m) {
        m = new THREE.Mesh(new THREE.BoxGeometry(w.w / scale, height, w.h / scale), new THREE.MeshStandardMaterial({ color: WALL_COLORS[w.kind], transparent: true }));
        m.position.set((w.x + w.w / 2) / scale, baseY + height / 2, (w.y + w.h / 2) / scale);
        m.castShadow = true;
        g.add(m);
        meshes.current.set(w.id, m);
      }
      (m.material as THREE.MeshStandardMaterial).opacity = 0.45 + 0.55 * Math.max(0, w.hp / WALL_DURABILITY[w.kind]);
    }
    for (const [id, m] of meshes.current) {
      if (!live.has(id)) { g.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose(); meshes.current.delete(id); }
    }
  });
  return <group ref={group} />;
};
