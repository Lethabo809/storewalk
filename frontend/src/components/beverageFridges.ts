import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { PRODUCTS } from "@/data/storeData";

// ---- tweak these ----
const FRIDGE_X = 32.05;   // right side of aisle 6 (x=30)
const Z_START = 1.25;     // first fridge starts here, runs towards -z
const FRIDGE_COUNT = 3;
const PER_DOOR = 8;       // cans across each door
const CAN_ROWS = 3;       // cans deep (1 = light on phones)
const DRINKS: [string, number][] = [
  ["pepsi", 0.123], ["simple_cola_can", 0.123], ["soda_can", 0.123],
  ["monster_zero_ultra", 0.123], ["monster_energy_pipeline_punch_355ml_jpn", 0.123],
  ["juice", 0.2], ["red_bull_energy_drink_can", 0.123], ["grape_fanta_can", 0.123],
  ["redbull__green_energy_drink_can", 0.123],
];

const loader = new GLTFLoader();

// small white shelf ticket: name on top, big price underneath
const ticketCache = new Map<string, THREE.MeshBasicMaterial>();
function ticketMat(p: { id: string; name: string; priceCents: number }) {
  let m = ticketCache.get(p.id);
  if (m) return m;
  const c = document.createElement("canvas");
  c.width = 256; c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 256, 128);
  g.fillStyle = "#d32f2f"; g.fillRect(0, 0, 256, 14);
  g.fillStyle = "#222"; g.textAlign = "center"; g.textBaseline = "middle";
  let size = 30;
  g.font = `bold ${size}px Arial, sans-serif`;
  while (g.measureText(p.name).width > 236 && size > 14) { size -= 2; g.font = `bold ${size}px Arial, sans-serif`; }
  g.fillText(p.name, 128, 40);
  g.font = "bold 58px Arial, sans-serif";
  g.fillText("R" + (p.priceCents / 100).toFixed(2), 128, 94);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  m = new THREE.MeshBasicMaterial({ map: t });
  ticketCache.set(p.id, m);
  return m;
}
const tmpV = new THREE.Vector3();

function meshesOf(root: THREE.Object3D) {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh); });
  return out;
}

// Matrix that stands a model upright (longest axis = up), scales to height h, sits on y=0 centred.
function uprightMatrix(root: THREE.Object3D, h: number) {
  root.updateMatrixWorld(true);
  const s = new THREE.Box3().setFromObject(root).getSize(tmpV).clone();
  const R = new THREE.Matrix4();
  if (s.z > s.y && s.z >= s.x) R.makeRotationX(-Math.PI / 2);
  else if (s.x > s.y && s.x > s.z) R.makeRotationZ(Math.PI / 2);
  const box = new THREE.Box3().setFromObject(root).applyMatrix4(R);
  const c = box.getCenter(new THREE.Vector3());
  const k = h / (box.max.y - box.min.y);
  return new THREE.Matrix4().makeScale(k, k, k)
    .multiply(new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z))
    .multiply(R);
}

export async function buildBeverageFridges(scene: THREE.Scene, selectable: THREE.Object3D[]) {
  try {
    const [fg, ...dg] = await Promise.all([
      loader.loadAsync("/models/food_shop_showcase_lite.glb"),
      ...DRINKS.map(([f]) => loader.loadAsync(`/models/${f}_lite.glb`)),
    ]);

    // simple clear glass instead of the slow transmission effect
    const glass = new THREE.MeshStandardMaterial({
      color: 0xe3f3ff, roughness: 0.05, transparent: true, opacity: 0.12,
      side: THREE.DoubleSide, depthWrite: false,
    });
    for (const m of meshesOf(fg.scene)) {
      const mat = m.material as any;
      if (!Array.isArray(mat) && (mat.transmission > 0 || /glass/i.test(mat.name || ""))) {
        m.material = glass; m.renderOrder = 5;
      }
    }

    // stand the fridge on the floor, centred
    fg.scene.updateMatrixWorld(true);
    const fb = new THREE.Box3().setFromObject(fg.scene);
    const fc = fb.getCenter(new THREE.Vector3());
    fg.scene.position.set(-fc.x, -fb.min.y, -fc.z);
    const base = new THREE.Group();
    base.add(fg.scene);
    base.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(base);
    const width = size.max.x - size.min.x;

    // find shelf tops + front edge from the model itself
    const tops: number[] = [];
    let front = size.max.z;
    for (const m of meshesOf(base)) {
      const b = new THREE.Box3().setFromObject(m);
      const s = b.getSize(new THREE.Vector3());
      if (s.y < 0.06 && s.x > 0.5 && s.z > 0.4 && b.max.y < 1.6) {
        const y = Math.round(b.max.y * 50) / 50;
        if (!tops.includes(y)) tops.push(y);
        front = Math.min(front, b.max.z);
      }
    }
    tops.sort((a, b) => a - b);
    const realTops = [...tops];
    if (tops.length >= 2) {
      const gap = tops[tops.length - 1] - tops[tops.length - 2];
      if (tops[tops.length - 1] + gap < 1.9) tops.push(tops[tops.length - 1] + gap);
      if (tops[0] - gap > 0.05) tops.unshift(tops[0] - gap);
    }
    if (!tops.length) { console.warn("[beverages] no shelves found, using defaults"); tops.push(0.15, 0.5, 0.85, 1.2); }
    console.info("[beverages] shelf tops", tops, "front z", front, "width", width);

    // drinks: upright matrix + their sub-meshes
    const drinks = dg.map((g, i) => {
      g.scene.updateMatrixWorld(true);
      return {
        id: `k${i + 1}`,
        N: uprightMatrix(g.scene, DRINKS[i][1]),
        parts: meshesOf(g.scene).map((m) => ({ geometry: m.geometry, material: m.material, matrix: m.matrixWorld.clone() })),
        mats: [] as THREE.Matrix4[],
      };
    });

    const doorW = (width - 0.2) / 4;
    const pitch = Math.min(0.09, (doorW - 0.1) / PER_DOOR);
    for (let f = 0; f < FRIDGE_COUNT; f++) {
      const G = new THREE.Group();
      G.add(base.clone(true));
      G.rotation.y = -Math.PI / 2; // doors face the aisle (-x)
      G.position.set(FRIDGE_X, 0, Z_START - width * (f + 0.5));
      scene.add(G);
      G.updateMatrixWorld(true);

      // doors: hinge at the outer edge, click a handle or frame to swing open
      const doors: THREE.Object3D[] = [];
      G.traverse((o) => { if (/^PORTE[_ ]/i.test(o.name)) doors.push(o); });
      for (const dn of doors) {
        const wb = new THREE.Box3().setFromObject(dn);
        const lb = new THREE.Box3();
        for (const x of [wb.min.x, wb.max.x]) for (const y of [wb.min.y, wb.max.y]) for (const z of [wb.min.z, wb.max.z])
          lb.expandByPoint(G.worldToLocal(new THREE.Vector3(x, y, z)));
        const left = (lb.min.x + lb.max.x) / 2 < 0;
        const pivot = new THREE.Group();
        pivot.position.set(left ? lb.min.x : lb.max.x, 0, (lb.min.z + lb.max.z) / 2);
        G.add(pivot);
        pivot.updateMatrixWorld(true);
        pivot.attach(dn);
        const sign = left ? -1 : 1;
        const st = {
          open: false, cur: 0, raf: 0,
          toggle() { st.open = !st.open; if (!st.raf) tick(); },
        };
        const tick = () => {
          const target = st.open ? 1 : 0;
          st.cur += (target - st.cur) * 0.14;
          if (Math.abs(target - st.cur) < 0.002) { st.cur = target; st.raf = 0; }
          else st.raf = requestAnimationFrame(tick);
          pivot.rotation.y = sign * 1.75 * st.cur;
        };
        dn.traverse((m) => {
          if (!(m as THREE.Mesh).isMesh) return;
          let hit = false;
          for (let o: THREE.Object3D | null = m; o && o !== pivot; o = o.parent) {
            if (/poigne|cadre/i.test(o.name)) hit = true;
          }
          if (hit) { m.userData.door = st; selectable.push(m); }
        });
      }
      for (let d = 0; d < 4; d++) {
        const dr = drinks[(f * 4 + d) % drinks.length];
        const cx = size.min.x + 0.1 + (d + 0.5) * doorW;
        const prod = PRODUCTS.find((p) => p.id === dr.id);
        if (prod) for (const y of tops) {
          if (!realTops.some((t) => Math.abs(t - y) < 0.01)) continue;
          const tk = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), ticketMat(prod));
          tk.position.set(cx, y - 0.045, front + 0.006);
          G.add(tk);
        }
        for (const y of tops) for (let r = 0; r < CAN_ROWS; r++) for (let k = 0; k < PER_DOOR; k++) {
          const local = new THREE.Matrix4().makeTranslation(cx + (k - (PER_DOOR - 1) / 2) * pitch, y, front - 0.08 - r * 0.07);
          dr.mats.push(new THREE.Matrix4().multiplyMatrices(G.matrixWorld, local));
        }
      }
    }

    for (const dr of drinks) {
      if (!dr.mats.length) continue;
      for (const p of dr.parts) {
        const im = new THREE.InstancedMesh(p.geometry, p.material, dr.mats.length);
        dr.mats.forEach((w, i) => im.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(w, dr.N).multiply(p.matrix)));
        im.instanceMatrix.needsUpdate = true;
        im.frustumCulled = false;
        im.userData.productId = dr.id;
        selectable.push(im);
        scene.add(im);
      }
    }
  } catch (e) {
    console.error("[beverages] failed", e);
  }
}
