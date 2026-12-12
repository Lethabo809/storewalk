import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { AISLE_WALLS, AISLE_FRONT_Z, AISLE_END_Z } from "./aisles";
import { stamp } from "./layout";
import { fit, tag, ticket } from "./cereal";

const BAY = 1.2;
const SHELF_YS = [0.12, 0.5, 0.88, 1.26, 1.64];
const OREO = { pid: "sn7", bays: 1, size: 0.28, maxH: 0.11, stack: 3 };
const chip = (pid: string, size: number) => ({ pid, bays: 2, size, maxH: 0.33, stack: 1 });
const SIDES = [
  { wall: 1, dir: 1, turn: 0, items: [chip("sn1", 0.28), chip("sn2", 0.28), chip("sn3", 0.32), OREO] },
  { wall: 2, dir: -1, turn: Math.PI, items: [chip("sn4", 0.32), chip("sn5", 0.32), chip("sn6", 0.3), OREO] },
];

export function stand(src: THREE.Object3D) {
  const s = new THREE.Box3().setFromObject(src).getSize(new THREE.Vector3());
  if (s.y >= Math.min(s.x, s.z)) return src; // already standing
  const g = src.clone(true);
  const tilt = new THREE.Group();
  tilt.add(g);
  if (s.z >= s.x) tilt.rotation.x = Math.PI / 2;
  else tilt.rotation.z = Math.PI / 2;
  const holder = new THREE.Group();
  holder.add(tilt);
  return holder;
}

// Draw one model at many spots: one InstancedMesh per model part instead of one copy per spot.
export function placeInstanced(
  src: THREE.Object3D,
  spots: THREE.Vector3[],
  pid: string,
  scene: THREE.Scene,
  selectable: THREE.Object3D[]
) {
  if (!spots.length) return;
  src.updateMatrixWorld(true);
  const inv = src.matrixWorld.clone().invert();
  const place = new THREE.Matrix4();
  const out = new THREE.Matrix4();
  src.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const rel = inv.clone().multiply(m.matrixWorld); // part's offset inside the model
    const im = new THREE.InstancedMesh(m.geometry, m.material, spots.length);
    spots.forEach((p, i) => {
      place.compose(p, src.quaternion, src.scale);
      im.setMatrixAt(i, out.multiplyMatrices(place, rel));
    });
    im.instanceMatrix.needsUpdate = true;
    (im as any).computeBoundingSphere?.();
    scene.add(im);
    tag(im, pid, selectable);
  });
}

export async function buildSnacks(scene: THREE.Scene, selectable: THREE.Object3D[] = []) {
  const loader = new GLTFLoader();
  const models: Record<string, THREE.Object3D> = {};
  await Promise.all(
    [1, 2, 3, 4, 5, 6, 7].map(async (i) => {
      try {
        models["sn" + i] = (await loader.loadAsync(`/models/snacks/sn${i}-lite.glb`)).scene;
      } catch (e) {
        stamp("load failed: sn" + i);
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
      const t = fit(it.pid === "sn7" ? models[it.pid] : stand(models[it.pid]), it.size, it.maxH, side.turn);
      const h = new THREE.Box3().setFromObject(t.obj).getSize(new THREE.Vector3()).y;
      const usable = it.bays * BAY - 0.1;
      const n = Math.min(it.bays * 6, Math.max(1, Math.floor(usable / (t.w * 1.04))));
      const spots: THREE.Vector3[] = [];
      for (const sy of SHELF_YS) {
        for (let k = 0; k < n; k++) {
          for (let level = 0; level < it.stack; level++) {
            spots.push(new THREE.Vector3(
              faceX - side.dir * (0.06 + t.d / 2),
              sy + 0.015 + level * h,
              zFront - 0.05 - (k + 0.5) * (usable / n)
            ));
          }
        }
      }
      placeInstanced(t.obj, spots, it.pid, scene, selectable);
    }
  }
  stamp("snacks placed");
}
