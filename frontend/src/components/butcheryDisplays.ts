import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { stamp, onTileFront } from "./layout";
import { PRODUCTS } from "@/data/storeData";

const DIR = "/models/butchery/";
const BACK_WALL_Z = -14.9;
const FRIDGE_H = 2.5;       // fridge height in metres
const DEPTH_STRETCH = 1.0;  // how much deeper than the real model
const FRONT_Z = -11.1;      // first guess for the fronts; moved to the bakery tile edge once it is known
const MAX_STRETCH = 4;      // how far a fridge may be widened beyond its real shape
const SIDE_GAP = 0.15;      // space at each end of the butchery
const BACK_SHIFT = 0.4;  // how far the fridges sit back from the tile edge
const FRIDGE_TURN = 0;      // change to Math.PI if the fridges face the wall
const TICKET_Z = 0.3;       // how far forward tickets sit, as a share of fridge depth from its middle
// shelf heights as a share of fridge height, top shelf first, bottom well last (used if the scan fails)
const FALLBACK_SHELVES = [0.79, 0.68, 0.57, 0.46, 0.3];

// pid = product id in storeData.ts; turn = extra spin (radians) so the model faces shoppers
const ITEMS: Record<string, { file: string; size: number; pid: string; turn?: number }> = {
  steak: { file: "meat_piece_raw", size: 0.22, pid: "bu2" },
  lowpoly: { file: "low-poly_raw_meat", size: 0.22, pid: "bu3" },
  stew: { file: "pork_thanksgivingday_koreanfood", size: 0.22, pid: "bu4", turn: Math.PI },
  bacon: { file: "bacon", size: 0.22, pid: "bu5" },
  sausages: { file: "package_of_yummy_sausages", size: 0.24, pid: "bu6" },
  chicken: { file: "raw_chicken", size: 0.26, pid: "bu8" },
  fish: { file: "fish", size: 0.4, pid: "bu9" },
};

// Per fridge, per level (top shelf first, bottom well last): [left half, right half]
const LAYOUT: string[][][] = [
  [[], ["steak", "steak"], ["lowpoly", "lowpoly"], ["stew", "stew"], ["bacon", "sausages"]],
  [[], ["chicken", "chicken"], ["sausages", "sausages"], ["bacon", "bacon"], ["fish", "fish"]],
];

const loader = new GLTFLoader();
let current: THREE.Group | null = null;
const picked: THREE.Object3D[] = []; // everything this file made clickable, so a rebuild can remove it

// Copy a model, turn it, shrink it to `size` (and no taller than maxH), and stand it on y = 0.
function fit(src: THREE.Object3D, size: number, maxH: number, turn: number) {
  const g = src.clone(true);
  g.rotation.y += turn;
  let b = new THREE.Box3().setFromObject(g);
  const s = b.getSize(new THREE.Vector3());
  g.scale.multiplyScalar(Math.min(size / Math.max(s.x, s.y, s.z), maxH / s.y));
  b = new THREE.Box3().setFromObject(g);
  const c = b.getCenter(new THREE.Vector3());
  g.position.x -= c.x; g.position.y -= b.min.y; g.position.z -= c.z;
  const holder = new THREE.Group();
  holder.add(g);
  return { obj: holder, w: b.max.x - b.min.x };
}

// Drop a line straight down through the fridge and note every upward-facing surface it hits.
function findShelves(fridge: THREE.Object3D, x: number, z: number, H: number) {
  fridge.updateMatrixWorld(true);
  const rc = new THREE.Raycaster(new THREE.Vector3(x, H + 1, z), new THREE.Vector3(0, -1, 0));
  const ys: number[] = [];
  for (const h of rc.intersectObject(fridge, true)) {
    if (!h.face) continue;
    const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
    const y = h.point.y;
    if (n.y > 0.5 && y > 0.1 * H && y < 0.9 * H && !ys.some((v) => Math.abs(v - y) < 0.05)) ys.push(y);
  }
  return ys.sort((a, b) => b - a);
}

// Every mesh in o opens product pid when clicked.
function tag(o: THREE.Object3D, pid: string, selectable: THREE.Object3D[]) {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) { c.userData.productId = pid; selectable.push(c); picked.push(c); }
  });
}

// One shared ticket picture per product, so every ticket for it shows the same name and price.
const ticketMats = new Map<string, THREE.MeshBasicMaterial>();
function ticket(pid: string) {
  const p = PRODUCTS.find((q) => q.id === pid);
  if (!p) return null;
  let m = ticketMats.get(pid);
  if (!m) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, 256, 128);
    g.fillStyle = "#b71c1c"; g.fillRect(0, 0, 256, 30);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#ffffff"; g.font = "bold 20px Arial";
    g.fillText(p.weight.toUpperCase(), 128, 16);
    g.fillStyle = "#222222"; g.font = "bold 22px Arial";
    g.fillText(p.name, 128, 56, 240);
    g.fillStyle = "#b71c1c"; g.font = "bold 36px Arial";
    g.fillText("R" + (p.priceCents / 100).toFixed(2), 128, 98);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.MeshBasicMaterial({ map: t });
    ticketMats.set(pid, m);
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), m);
  mesh.userData.productId = pid;
  return mesh;
}

export async function buildButcheryDisplays(scene: THREE.Scene, x0: number, x1: number, selectable: THREE.Object3D[] = []) {
  if (current) scene.remove(current);
  for (const o of picked.splice(0)) {
    const i = selectable.indexOf(o);
    if (i >= 0) selectable.splice(i, 1);
  }
  const mine = new THREE.Group();
  current = mine;
  const files = ["market_refrigerator", ...new Set(Object.values(ITEMS).map((i) => i.file))];
  const models: Record<string, THREE.Object3D> = {};
  await Promise.all(files.map(async (f) => {
    try { models[f] = (await loader.loadAsync(`${DIR}${f}-lite.glb`)).scene; }
    catch (e) { console.error("[butchery] load failed", f, e); stamp("load failed: " + f); }
  }));
  if (current !== mine) return; // a newer call replaced this one
  const src = models["market_refrigerator"];
  if (!src) return;
  src.rotation.y = FRIDGE_TURN;
  const raw = new THREE.Box3().setFromObject(src).getSize(new THREE.Vector3());
  const slotW = (x1 - x0 - SIDE_GAP * 2) / 2;
  const sy = FRIDGE_H / raw.y;
  const sx = Math.min(slotW / raw.x, sy * MAX_STRETCH);

  for (let i = 0; i < 2; i++) {
    const f = src.clone(true);
    f.scale.set(sx, sy, sy * DEPTH_STRETCH);
    mine.add(f);
    let b = new THREE.Box3().setFromObject(f);
    const cx = (x0 + x1) / 2 + (i - 0.5) * raw.x * sx; // side by side, touching
    f.position.x += cx - (b.min.x + b.max.x) / 2;
    f.position.y -= b.min.y;
    f.position.z += Math.max(FRONT_Z - b.max.z, BACK_WALL_Z + 0.08 - b.min.z);
    b = new THREE.Box3().setFromObject(f);
    const W = b.max.x - b.min.x, H = b.max.y, D = b.max.z - b.min.z, zc = (b.min.z + b.max.z) / 2;
    const found = findShelves(f, b.min.x + W / 4, zc, H);
    const shelves = found.length === 5 ? found : FALLBACK_SHELVES.map((r) => r * H);
    stamp(`fridge ${i + 1}: ${W.toFixed(1)}m wide, shelves found ${found.length}`);
    const halfW = (W * 0.88) / 2;
    shelves.forEach((y, lvl) => {
      const gap = (lvl === 0 ? 0.9 * H : shelves[lvl - 1]) - y;
      LAYOUT[i][lvl].forEach((id, half) => {
        const it = ITEMS[id], m = models[it.file];
        const left = b.min.x + W * 0.06 + half * halfW;
        const tk = ticket(it.pid);
        if (tk) {
          tk.position.set(left + halfW / 2, y - 0.04, zc + TICKET_Z * D);
          mine.add(tk); selectable.push(tk); picked.push(tk);
        }
        if (!m) return;
        const turn = it.turn ?? 0;
        const n = Math.max(1, Math.floor(halfW / (fit(m, it.size, gap * 0.6, turn).w * 1.15)));
        for (let k = 0; k < n; k++) {
          for (const dz of [-0.12, 0.12]) {
            const p = fit(m, it.size, gap * 0.6, turn).obj;
            p.position.set(left + (k + 0.5) * (halfW / n), y + 0.01, zc + dz * D);
            p.rotation.y = (Math.random() - 0.5) * 0.3;
            mine.add(p);
            tag(p, it.pid, selectable);
          }
        }
      });
    });
  }
  scene.add(mine);
  stamp("butchery items placed");
  onTileFront((z) => {
    mine.position.z = z - 0.05 - FRONT_Z - BACK_SHIFT;
    stamp("fridges moved to tile edge z " + z.toFixed(2));
  });
}
