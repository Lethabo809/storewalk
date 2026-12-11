import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { PRODUCTS } from "@/data/storeData";
import { buildBakeryAmbience } from "./bakeryAmbience";
import type { UnitBox } from "./bakeryAmbience";

const BACK_WALL_Z = -14.9;
const START_X = 27.3;
const WALL_RIGHT_X = 27.6;
const OFF_WALL = 1.0;
const GAP = 0.15;
const RACK_FILE = "/models/bakery/the_display_rack-lite.glb";
const CASE_FILE = "/models/bakery/vitrina_de_pan_bakery_display_case-lite.glb";
const RACK_H = 2.8;
const CASE_H = 1.4;
const RACK_TURN = 0;
const CASE_TURN = 3;
const WALL_PAD = 0.6;
const SIGN_W = 5.5, SIGN_H = 1.0, SIGN_Y = 2.55, CEILING_Y = 3.2;

const SNAP_UP = 0.25;
const SNAP_DOWN = 0.3;
const FRONT_INSET = 0.1;
const ROWS = 3;
const FILL = 0.92;
const SPACING = 1.04;
const TICKET_DROP = 0.045;
const TICKET_OUT = 0.012;
const DETECT_BACK = 0.25;
const LEVEL_MERGE = 0.2;

const ITEMS: Record<string, { file: string; size: number }> = {
  bk1: { file: "bread-lite.glb", size: 0.46 },
  bk2: { file: "bread_1-lite.glb", size: 0.46 },
  bk3: { file: "bread_with_seeds-lite.glb", size: 0.46 },
  bk4: { file: "nut_bread-lite.glb", size: 0.38 },
  bk5: { file: "blueberry_muffin-lite.glb", size: 0.17 },
  bk6: { file: "chocolate_starbucks_muffin-lite.glb", size: 0.17 },
  bk7: { file: "chocolate_chip_muffin_with_raytracing_baked-lite.glb", size: 0.17 },
  bk8: { file: "extra_chocolate_marshmallow_cupcake-lite.glb", size: 0.18 },
  bk9: { file: "carrot_cake-lite.glb", size: 0.26 },
  bk10: { file: "midnight_slice_-_cake-lite.glb", size: 0.24 },
};

const CASE_QUEUE = ["bk5", "bk8", "bk9", "bk6", "bk7", "bk10"];
const RACK_LIST = ["bk1", "bk3", "bk2", "bk4"];
const LAYOUT: ("case" | "rack")[] = ["case", "case", "rack", "rack", "rack", "rack"];

type ItemData = {
  N: THREE.Matrix4;
  fx: number;
  fz: number;
  parts: { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[]; matrix: THREE.Matrix4 }[];
  mats: THREE.Matrix4[];
};

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

function seeded(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

function meshesOf(root: THREE.Object3D) {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh); });
  return out;
}

function prep(root: THREE.Object3D, h: number, turns: number) {
  const g = new THREE.Group();
  g.add(root);
  root.rotation.y = (turns * Math.PI) / 2;
  g.updateMatrixWorld(true);
  let b = new THREE.Box3().setFromObject(g);
  root.scale.multiplyScalar(h / (b.max.y - b.min.y));
  g.updateMatrixWorld(true);
  b = new THREE.Box3().setFromObject(g);
  const c = b.getCenter(new THREE.Vector3());
  root.position.set(-c.x, -b.min.y, -c.z);
  g.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
  return { g, size };
}

const rc = new THREE.Raycaster();
const DOWN = new THREE.Vector3(0, -1, 0);

function upHits(unit: THREE.Object3D, x: number, z: number, fromY: number, far: number) {
  rc.set(new THREE.Vector3(x, fromY, z), DOWN);
  rc.far = far;
  const out: number[] = [];
  for (const h of rc.intersectObject(unit, true)) {
    if (!h.face) continue;
    const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
    if (n.y > 0.3) out.push(h.point.y);
  }
  return out;
}

function detectLevels(unit: THREE.Object3D, x: number, z: number, top: number, maxY: number) {
  const ys = upHits(unit, x, z, top + 0.2, top + 1).filter((y) => y > 0.1 && y < maxY).sort((a, b) => a - b);
  const out: number[] = [];
  for (const y of ys) {
    if (out.length && y - out[out.length - 1] < LEVEL_MERGE) continue;
    out.push(y);
  }
  return out;
}

function snapY(unit: THREE.Object3D, x: number, z: number, level: number) {
  const ys = upHits(unit, x, z, level + SNAP_UP, SNAP_UP + SNAP_DOWN);
  return ys.length ? ys[0] : null;
}

const ticketCache = new Map<string, THREE.MeshBasicMaterial>();
function ticketMat(p: { id: string; name: string; priceCents: number }) {
  let m = ticketCache.get(p.id);
  if (m) return m;
  const c = document.createElement("canvas");
  c.width = 256; c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fffaf0"; g.fillRect(0, 0, 256, 128);
  g.fillStyle = "#6d4c41"; g.fillRect(0, 0, 256, 14);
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

function brownWall(scene: THREE.Scene, x0: number, x1: number) {
  const len = x1 - x0;
  const W = 2048, H = Math.max(256, Math.round((W * 3.2) / len));
  const pxm = W / len;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const rnd = seeded(21);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#7a4e2d"); bg.addColorStop(1, "#5a3720");
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += pxm * 0.25) {
    g.fillStyle = "rgba(35,18,8,0.55)"; g.fillRect(x, 0, 3, H);
    g.fillStyle = "rgba(255,220,180,0.08)"; g.fillRect(x + 3, 0, 2, H);
  }
  for (let i = 0; i < 20000; i++) {
    g.fillStyle = rnd() > 0.5 ? "rgba(255,225,190,0.05)" : "rgba(30,15,5,0.06)";
    g.fillRect(rnd() * W, rnd() * H, 2, 6 + rnd() * 14);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({
    map: t, roughness: 0.85,
    emissive: new THREE.Color(0xffffff), emissiveMap: t, emissiveIntensity: 0.25,
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, 3.2), mat);
  panel.position.set((x0 + x1) / 2, 1.6, BACK_WALL_Z + 0.015);
  scene.add(panel);
  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(len, 0.355, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x3e2414, roughness: 0.5 })
  );
  skirt.position.set((x0 + x1) / 2, 0.1775, BACK_WALL_Z);
  scene.add(skirt);
}

function signFace() {
  const W = 2048, H = Math.round((W * SIGN_H) / SIGN_W);
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const rnd = seeded(7);
  const ph = H / 3;
  const tones = ["#a8743f", "#9c6a37", "#ad7a45"];
  for (let i = 0; i < 3; i++) {
    g.fillStyle = tones[i]; g.fillRect(0, i * ph, W, ph);
    for (let k = 0; k < 60; k++) {
      const y0 = i * ph + rnd() * ph, f = 110 + rnd() * 60, a = 2 + rnd() * 4;
      g.strokeStyle = `rgba(70,40,15,${0.08 + rnd() * 0.12})`;
      g.lineWidth = 1 + rnd() * 2;
      g.beginPath();
      for (let x = 0; x <= W; x += 32) {
        const y = y0 + Math.sin(x / f + k) * a;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = "rgba(40,20,5,0.45)"; g.fillRect(0, i * ph, W, 4);
  }
  g.strokeStyle = "#5a3618"; g.lineWidth = 28; g.strokeRect(14, 14, W - 28, H - 28);
  g.font = `bold ${Math.round(H * 0.68)}px Georgia, "Times New Roman", serif`;
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "rgba(30,15,5,0.6)"; g.fillText("BAKERY", W / 2 + 6, H / 2 + 12);
  g.fillStyle = "#fff1d6"; g.fillText("BAKERY", W / 2, H / 2 + 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({
    map: t, roughness: 0.7,
    emissive: new THREE.Color(0xffffff), emissiveMap: t, emissiveIntensity: 0.3,
  });
}

function hangingSign(scene: THREE.Scene, x: number, z: number) {
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a4f2a, roughness: 0.75 });
  const face = signFace();
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(SIGN_W, SIGN_H, 0.1),
    [wood, wood, wood, wood, face, wood]
  );
  sign.position.set(x, SIGN_Y, z);
  scene.add(sign);
  const top = SIGN_Y + SIGN_H / 2;
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.3 });
  for (const dx of [-SIGN_W * 0.4, SIGN_W * 0.4]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, CEILING_Y - top), wireMat);
    w.position.set(x + dx, (top + CEILING_Y) / 2, z);
    scene.add(w);
  }
  const lamp = new THREE.PointLight(0xffd29a, 5, 10, 1.4);
  lamp.position.set(x, 2.9, z - 0.6);
  scene.add(lamp);
}

export async function buildBakery(scene: THREE.Scene, selectable: THREE.Object3D[] = []) {
  try {
    const ids = Object.keys(ITEMS);
    const itemsP = Promise.all(
      ids.map((id) =>
        loader.loadAsync(`/models/bakery/${ITEMS[id].file}`).catch((e) => {
          console.error("[bakery item]", id, e);
          return null;
        })
      )
    );
    const [rg, cg] = await Promise.all([loader.loadAsync(RACK_FILE), loader.loadAsync(CASE_FILE)]);
    const ig = await itemsP;

    const rack = prep(rg.scene, RACK_H, RACK_TURN);
    const vcase = prep(cg.scene, CASE_H, CASE_TURN);
    const kz = Math.max(1, vcase.size.z / rack.size.z);
    rack.g.scale.z = kz;
    rack.size.z *= kz;

    const data = new Map<string, ItemData>();
    ids.forEach((id, i) => {
      const g = ig[i];
      if (!g) return;
      g.scene.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(g.scene);
      const s = b.getSize(new THREE.Vector3());
      const c = b.getCenter(new THREE.Vector3());
      const k = ITEMS[id].size / Math.max(s.x, s.y, s.z);
      data.set(id, {
        N: new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -b.min.y, -c.z)),
        fx: s.x * k,
        fz: s.z * k,
        parts: meshesOf(g.scene).map((m) => ({ geometry: m.geometry, material: m.material, matrix: m.matrixWorld.clone() })),
        mats: [],
      });
    });

    const rnd = seeded(5);
    const levelCache: Record<string, number[]> = {};
    let caseIdx = 0;
    let rackIdx = 0;
    const unitBoxes: UnitBox[] = [];
    let x = START_X;
    let deepest = 0;
    for (const kind of LAYOUT) {
      const u = kind === "case" ? vcase : rack;
      const m = u.g.clone(true);
      const cx = x - u.size.x / 2;
      const cz = BACK_WALL_Z + OFF_WALL + u.size.z / 2;
      m.position.set(cx, 0, cz);
      unitBoxes.push({ cx, cz, w: u.size.x, d: u.size.z, h: u.size.y, kind });
      scene.add(m);
      m.updateMatrixWorld(true);

      const usable = u.size.x * FILL;
      const front = cz + u.size.z / 2;

      if (!levelCache[kind]) {
        const top = kind === "case" ? CASE_H : RACK_H;
        levelCache[kind] = detectLevels(m, cx, front - DETECT_BACK, top, top * (kind === "case" ? 0.85 : 0.95));
        console.info("[bakery] detected", kind, "shelf levels", levelCache[kind].map((y) => +y.toFixed(2)));
      }
      const levels = levelCache[kind];

      levels.forEach((level, li) => {
        const id = kind === "case" ? CASE_QUEUE[caseIdx++] : RACK_LIST[(li + rackIdx) % RACK_LIST.length];
        const d = id ? data.get(id) : undefined;
        if (!d) return;
        const n = Math.max(1, Math.floor(usable / (d.fx * SPACING)));
        const rows = Math.max(1, Math.min(ROWS, Math.floor((u.size.z - FRONT_INSET * 2) / (d.fz * SPACING))));
        const px = usable / n;
        for (let r = 0; r < rows; r++) {
          for (let k = 0; k < n; k++) {
            const ix = cx - usable / 2 + px * (k + 0.5);
            const iz = front - FRONT_INSET - d.fz / 2 - r * d.fz * SPACING;
            const iy = snapY(m, ix, iz, level);
            if (iy === null) continue;
            const yaw = new THREE.Matrix4().makeRotationY((rnd() - 0.5) * 0.4);
            d.mats.push(new THREE.Matrix4().makeTranslation(ix, iy, iz).multiply(yaw));
          }
        }
        const prod = PRODUCTS.find((p) => p.id === id);
        if (prod) {
          const tk = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), ticketMat(prod));
          tk.position.set(cx, level - TICKET_DROP, front + TICKET_OUT);
          scene.add(tk);
        }
      });

      if (kind === "rack") rackIdx++;
      x -= u.size.x + GAP;
      deepest = Math.max(deepest, u.size.z);
    }
    const endX = x + GAP;

    data.forEach((d, id) => {
      if (!d.mats.length) return;
      for (const p of d.parts) {
        const im = new THREE.InstancedMesh(p.geometry, p.material, d.mats.length);
        d.mats.forEach((w, i) => im.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(w, d.N).multiply(p.matrix)));
        im.instanceMatrix.needsUpdate = true;
        im.frustumCulled = false;
        im.userData.productId = id;
        selectable.push(im);
        scene.add(im);
      }
    });

    brownWall(scene, endX - WALL_PAD, WALL_RIGHT_X);
    (window as any).__bakeryLeftX = endX - WALL_PAD;
    buildBakeryAmbience(scene, { startX: START_X, endX, wallRightX: WALL_RIGHT_X, backWallZ: BACK_WALL_Z, offWall: OFF_WALL, deepest, units: unitBoxes });
  } catch (e) {
    console.error("[bakery] failed", e);
  }
}
