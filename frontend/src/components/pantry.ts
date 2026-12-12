import { placeInstanced } from "./instancing";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { AISLE_WALLS, AISLE_FRONT_Z, AISLE_END_Z } from "./aisles";
import { stamp } from "./layout";
import { PRODUCTS } from "@/data/storeData";

const DIR = "/models/pantry/";
const BAY = 1.2;
const WALL_T = 0.1;
const CUP_D = 0.6;
const SHELF_YS = [0.12, 0.5, 0.88, 1.26, 1.64];
const ROWS = 1;
const MAX_H = 0.33;
const EDGE_GAP = 0.06;

const SECTIONS = [
  { pid: "pa1", bays: 1, file: "milk_test", size: 0.28, turn: Math.PI },
  { pid: "pa2", bays: 1, file: "food_can_415g", size: 0.18, turn: Math.PI },
  { pid: "pa3", bays: 1, file: "canned_fish-freepoly.org", size: 0.18, turn: Math.PI },
  { pid: "pa4", bays: 1, file: "ketchup_aridll", size: 0.28, turn: Math.PI },
  { pid: "pa5", bays: 1, file: "psx_mustard", size: 0.25, turn: 0 },
  { pid: "pa6", bays: 1, file: "tabasco_sauce", size: 0.22, turn: 0 },
  { pid: "pa7", bays: 1, file: "pasta_sample", size: 0.3, turn: Math.PI },
];

const loader = new GLTFLoader();
const ticketMats = new Map<string, THREE.MeshBasicMaterial>();

function fit(src: THREE.Object3D, size: number, maxH: number, turn: number) {
  const g = src.clone(true);
  let b = new THREE.Box3().setFromObject(g);
  let s = b.getSize(new THREE.Vector3());
  if (s.x > s.z) g.rotation.y = Math.PI / 2;
  g.rotation.y += turn;
  b = new THREE.Box3().setFromObject(g);
  s = b.getSize(new THREE.Vector3());
  g.scale.multiplyScalar(Math.min(size / Math.max(s.x, s.y, s.z), maxH / s.y));
  b = new THREE.Box3().setFromObject(g);
  const c = b.getCenter(new THREE.Vector3());
  g.position.x -= c.x;
  g.position.y -= b.min.y;
  g.position.z -= c.z;
  const holder = new THREE.Group();
  holder.add(g);
  return { obj: holder, w: b.max.z - b.min.z, d: b.max.x - b.min.x };
}

function tag(o: THREE.Object3D, pid: string, selectable: THREE.Object3D[]) {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.userData.productId = pid;
      selectable.push(c);
    }
  });
}

function ticket(pid: string) {
  const p = PRODUCTS.find((q) => q.id === pid);
  if (!p) return null;
  let m = ticketMats.get(pid);
  if (!m) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = "#1b5e20";
    g.fillRect(0, 0, 256, 30);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#ffffff";
    g.font = "bold 20px Arial";
    g.fillText(p.weight.toUpperCase(), 128, 16);
    g.fillStyle = "#222222";
    g.font = "bold 24px Arial";
    g.fillText(p.name, 128, 56, 240);
    g.fillStyle = "#1b5e20";
    g.font = "bold 36px Arial";
    g.fillText("R" + (p.priceCents / 100).toFixed(2), 128, 98);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.MeshBasicMaterial({ map: t });
    ticketMats.set(pid, m);
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), m);
  mesh.userData.productId = pid;
  return mesh;
}

export async function buildPantry(scene: THREE.Scene, selectable: THREE.Object3D[] = []) {
  const models: Record<string, THREE.Object3D> = {};
  await Promise.all(
    SECTIONS.map(async (sec) => {
      try {
        models[sec.file] = (await loader.loadAsync(`${DIR}${sec.file}-lite.glb`)).scene;
      } catch (e) {
        console.error("[pantry] load failed", sec.file, e);
        stamp("load failed: " + sec.file);
      }
    })
  );
  const group = new THREE.Group();
  const len = AISLE_FRONT_Z - AISLE_END_Z;
  const bays = Math.floor(len / BAY);
  const start = AISLE_FRONT_Z - (len - bays * BAY) / 2;
  const faceX = AISLE_WALLS[1] - WALL_T / 2 - CUP_D;

  SECTIONS.forEach((sec, si) => {
    const first = SECTIONS.slice(0, si).reduce((a, x) => a + x.bays, 0);
    const zFront = start - first * BAY;
    const secLen = sec.bays * BAY;
    SHELF_YS.forEach((sy) => {
      for (let bi = 0; bi < sec.bays; bi++) {
        const tk = ticket(sec.pid);
        if (!tk) continue;
        tk.position.set(faceX - 0.015, sy - 0.045, start - (first + bi + 0.5) * BAY);
        tk.rotation.y = -Math.PI / 2;
        group.add(tk);
        selectable.push(tk);
      }
    });
    const m = models[sec.file];
    if (!m) return;
    const t = fit(m, sec.size, MAX_H, sec.turn);
    const usable = secLen - 0.1;
    const n = Math.min(8, Math.max(1, Math.floor(usable / (t.w * 1.04))));
    const step = usable / n;
    const spots: THREE.Vector3[] = [];
    SHELF_YS.forEach((sy) => {
      for (let k = 0; k < n; k++) {
        for (let r = 0; r < ROWS; r++) {
          spots.push(new THREE.Vector3(
            faceX + EDGE_GAP + t.d / 2 + r * (t.d + 0.03),
            sy + 0.015,
            zFront - 0.05 - (k + 0.5) * step
          ));
        }
      }
    });
    placeInstanced(t.obj, spots, sec.pid, group, selectable, tag);
  });
  scene.add(group);
  stamp("pantry placed");
}
