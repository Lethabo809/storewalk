import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { AISLE_WALLS, AISLE_FRONT_Z, AISLE_END_Z } from "./aisles";
import { stamp } from "./layout";
import { fit, tag, ticket } from "./cereal";
import { stand } from "./snacks";

const BAY = 1.2;
const SHELF_YS = [0.12, 0.5, 0.88, 1.26, 1.64];
// up = stand the model upright first (bottles and sprays only, not rolls or tools)
const item = (pid: string, bays: number, size: number, maxH: number, stack = 1, up = false) =>
  ({ pid, bays, size, maxH, stack, up });
const SIDES = [
  { wall: 2, dir: 1, turn: 0, items: [
    item("hh1", 2, 0.3, 0.33, 1, true),   // Tide
    item("hh2", 2, 0.26, 0.33, 1, true),  // Sunlight
    item("hh3", 1, 0.26, 0.33, 1, true),  // Bleach
    item("hh4", 1, 0.2, 0.33, 1, true),   // Flash spray
    item("hh5", 1, 0.2, 0.33, 1, true),   // Cleaning spray
  ] },
  { wall: 3, dir: -1, turn: Math.PI, items: [
    item("hh6", 2, 0.2, 0.16, 2),         // Toilet paper, 2 high
    item("hh7", 2, 0.22, 0.3),            // Paper towel
    item("hh8", 1, 0.14, 0.09, 3),        // Sponge, 3 high
    item("hh9", 1, 0.3, 0.3),             // Bucket
    item("hh10", 1, 0.3, 0.3),            // Dustpan
  ] },
];

export async function buildHousehold(scene: THREE.Scene, selectable: THREE.Object3D[] = []) {
  const loader = new GLTFLoader();
  const models: Record<string, THREE.Object3D> = {};
  await Promise.all(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(async (i) => {
      try {
        models["hh" + i] = (await loader.loadAsync(`/models/household/hh${i}-lite.glb`)).scene;
      } catch (e) {
        stamp("load failed: hh" + i);
      }
    })
  );
  const len = AISLE_FRONT_Z - AISLE_END_Z;
  const start = AISLE_FRONT_Z - (len - Math.floor(len / BAY) * BAY) / 2;

  for (const side of SIDES) {
    const faceX = AISLE_WALLS[side.wall] + side.dir * 0.65;
    let first = 0;
    for (const it of side.items) {
      const zFront = start - first * BAY;
      for (const sy of SHELF_YS) {
        for (let b = 0; b < it.bays; b++) {
          const tk = ticket(it.pid);
          if (!tk) continue;
          tk.position.set(faceX + side.dir * 0.015, sy - 0.045, zFront - (b + 0.5) * BAY);
          tk.rotation.y = (side.dir * Math.PI) / 2;
          scene.add(tk);
          selectable.push(tk);
        }
      }
      first += it.bays;
      if (!models[it.pid]) continue;
      const t = fit(it.up ? stand(models[it.pid]) : models[it.pid], it.size, it.maxH, side.turn);
      const h = new THREE.Box3().setFromObject(t.obj).getSize(new THREE.Vector3()).y;
      const usable = it.bays * BAY - 0.1;
      const n = Math.min(it.bays * 6, Math.max(1, Math.floor(usable / (t.w * 1.04))));
      for (const sy of SHELF_YS) {
        for (let k = 0; k < n; k++) {
          for (let level = 0; level < it.stack; level++) {
            const p = t.obj.clone(true);
            p.position.set(
              faceX - side.dir * (0.06 + t.d / 2),
              sy + 0.015 + level * h,
              zFront - 0.05 - (k + 0.5) * (usable / n)
            );
            scene.add(p);
            tag(p, it.pid, selectable);
          }
        }
      }
    }
  }
  stamp("household placed");
}
