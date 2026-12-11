// Produce aisle with REAL models: one fruit_crate.glb per item, filled with the real
// fruit/veg models (instanced, so it stays fast), plus the two market wallpapers.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { buildBackWall, makeCrateLabelTexture, makeCrateSlatTexture } from "./produceDecor";
import { PRODUCE_END_Z, CROP_PRODUCE_ART, stamp } from "./layout";
import { buildPriceTicket } from "./produceTickets";
import { PRODUCTS } from "../data/storeData";

export type Kind =
  | "tomato" | "apple" | "orange" | "banana" | "carrot"
  | "potato" | "pepper" | "greens" | "onion";

// ---------- tweak these if something looks off ----------
const X = 2.25; // how far each side's crates sit from the aisle centre
const CRATE_LENGTH = 1.5; // crate's long side (runs along the aisle)
const PLINTH_H = 0.5; // wooden stand the crate sits on, so shoppers can see in
const WALL_X = 2.95; // wallpaper distance from the aisle centre
const WALL_LEN = 14.7;
const WALL_H = 2.24;
const WALL_Z = -6.25;
const WALL_LEFT = "/textures/produce_wall_left.png";
const WALL_RIGHT = "/textures/produce_wall_right.png";
// ---------------------------------------------------------

type Orient = "none" | "lie"; // "lie" = make the longest side run along X
type Fruit = {
  file: string;
  size: number; // longest side of ONE piece, metres
  orient?: Orient;
  stepX: number; // spacing along the crate length
  stepZ: number; // spacing across the crate
  stepY: number; // height of each layer
  yawJitter: number; // how much each piece is turned (radians)
  part?: [number, number]; // share of the crate length, 0..1 (for mixed crates)
};
type Item = { fruits: Fruit[] };

const ITEMS: Record<string, Item> = {
  tomato: { fruits: [{ file: "tomato_lite.glb", size: 0.1, stepX: 0.1, stepZ: 0.1, stepY: 0.085, yawJitter: 6.28 }] },
  banana: { fruits: [{ file: "banana_lite.glb", size: 0.22, orient: "lie", stepX: 0.23, stepZ: 0.075, stepY: 0.05, yawJitter: 0.25 }] },
  apple: { fruits: [{ file: "apple_lite.glb", size: 0.09, stepX: 0.095, stepZ: 0.095, stepY: 0.08, yawJitter: 6.28 }] },
  carrot: { fruits: [{ file: "carrot_lite.glb", size: 0.26, orient: "lie", stepX: 0.27, stepZ: 0.05, stepY: 0.045, yawJitter: 0.2 }] },
  cabbage: { fruits: [{ file: "cabbage_lite.glb", size: 0.24, stepX: 0.25, stepZ: 0.25, stepY: 0.2, yawJitter: 6.28 }] },
  onion: { fruits: [{ file: "onion_fixed.glb", size: 0.09, stepX: 0.095, stepZ: 0.095, stepY: 0.08, yawJitter: 6.28 }] },
  redapple: { fruits: [{ file: "red_apple.glb", size: 0.09, stepX: 0.095, stepZ: 0.095, stepY: 0.08, yawJitter: 6.28 }] },
  orange: { fruits: [{ file: "orange_fixed.glb", size: 0.085, stepX: 0.09, stepZ: 0.09, stepY: 0.075, yawJitter: 6.28 }] },
  lemon: { fruits: [{ file: "lemon.glb", size: 0.085, stepX: 0.09, stepZ: 0.09, stepY: 0.07, yawJitter: 6.28 }] },
  pineapple: { fruits: [{ file: "pineapple.glb", size: 0.28, orient: "lie", stepX: 0.29, stepZ: 0.13, stepY: 0.11, yawJitter: 0.25 }] },
  watermelon: { fruits: [{ file: "watermelon.glb", size: 0.3, stepX: 0.31, stepZ: 0.31, stepY: 0.25, yawJitter: 6.28 }] },
  peppers: {
    fruits: [
      { file: "green_pepper_fixed.glb", size: 0.11, stepX: 0.115, stepZ: 0.115, stepY: 0.1, yawJitter: 6.28, part: [0, 0.5] },
      { file: "red_pepper_fixed.glb", size: 0.11, stepX: 0.115, stepZ: 0.115, stepY: 0.1, yawJitter: 6.28, part: [0.5, 1] },
    ],
  },
};

// Crate positions along the aisle (same spots as the old bins / price cards).
const SLOTS: { side: -1 | 1; z: number; item: string }[] = [
  { side: -1, z: -0.25, item: "tomato" },
  { side: -1, z: -1.75, item: "banana" },
  { side: -1, z: -3.25, item: "apple" },
  { side: -1, z: -4.75, item: "redapple" },
  { side: -1, z: -6.25, item: "orange" },
  { side: -1, z: -7.75, item: "lemon" },
  { side: 1, z: -0.25, item: "carrot" },
  { side: 1, z: -1.75, item: "cabbage" },
  { side: 1, z: -3.25, item: "peppers" },
  { side: 1, z: -4.75, item: "onion" },
  { side: 1, z: -6.25, item: "pineapple" },
  { side: 1, z: -7.75, item: "watermelon" },
];

const LABELS: Record<string, { title: string; sub: string }> = {
  tomato: { title: "TOMATOES", sub: "Vine ripened" },
  banana: { title: "BANANAS", sub: "Sweet & ripe" },
  apple: { title: "GREEN APPLES", sub: "Crisp & tart" },
  carrot: { title: "CARROTS", sub: "Crunchy, loose packed" },
  cabbage: { title: "CABBAGE", sub: "Fresh green heads" },
  onion: { title: "ONIONS", sub: "Brown, for everyday cooking" },
  peppers: { title: "PEPPERS", sub: "Green & red" },
  redapple: { title: "RED APPLES", sub: "Crisp & sweet" },
  orange: { title: "ORANGES", sub: "Juicy & sweet" },
  lemon: { title: "LEMONS", sub: "Zesty & fresh" },
  pineapple: { title: "PINEAPPLE", sub: "Golden & sweet" },
  watermelon: { title: "WATERMELON", sub: "Sweet & juicy" },
};

const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

type Part = { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[] };
type Loaded = { parts: Part[]; dims: THREE.Vector3 };

const loader = new GLTFLoader();
const cache = new Map<string, Promise<Loaded>>();

// Load a .glb, scale it so its longest side = `size`, centre it on x/z and sit it on y = 0.
function loadNormalized(file: string, size: number, orient: Orient = "none"): Promise<Loaded> {
  const key = `${file}|${size}|${orient}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const p = loader.loadAsync(`/models/${file}`).then((gltf) => {
    const wrap = new THREE.Group();
    wrap.add(gltf.scene);

    if (orient === "lie") {
      // Bring the longest side round to the X axis.
      wrap.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(wrap).getSize(new THREE.Vector3());
      if (b.y >= b.x && b.y >= b.z) wrap.rotation.z = Math.PI / 2;
      else if (b.z >= b.x && b.z >= b.y) wrap.rotation.y = Math.PI / 2;
    }
    wrap.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(wrap);
    const dim = box.getSize(new THREE.Vector3());
    const ctr = box.getCenter(new THREE.Vector3());
    const s = size / Math.max(dim.x, dim.y, dim.z);

    const N = new THREE.Matrix4()
      .makeScale(s, s, s)
      .multiply(new THREE.Matrix4().makeTranslation(-ctr.x, -box.min.y, -ctr.z));

    const parts: Part[] = [];
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const g = m.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(N, m.matrixWorld));
      parts.push({ geometry: g, material: m.material });
    });
    return { parts, dims: dim.multiplyScalar(s) };
  });

  cache.set(key, p);
  return p;
}

function addInstances(parent: THREE.Object3D, model: Loaded, matrices: THREE.Matrix4[]) {
  if (!matrices.length) return;
  for (const part of model.parts) {
    const im = new THREE.InstancedMesh(part.geometry, part.material, matrices.length);
    matrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = false;
    im.receiveShadow = true;
    parent.add(im);
  }
}

// Which product(s) each crate sells, and where along the crate each ticket stands (-0.5 to 0.5 of the crate length).
const TICKETS: Record<string, { pid: string; x: number }[]> = {
  tomato: [{ pid: "p1", x: 0 }],
  banana: [{ pid: "p2", x: 0 }],
  apple: [{ pid: "p3", x: 0 }],
  carrot: [{ pid: "p4", x: 0 }],
  cabbage: [{ pid: "p5", x: 0 }],
  onion: [{ pid: "p6", x: 0 }],
  redapple: [{ pid: "p7", x: 0 }],
  watermelon: [{ pid: "p8", x: 0 }],
  pineapple: [{ pid: "p9", x: 0 }],
  lemon: [{ pid: "p10", x: 0 }],
  orange: [{ pid: "p11", x: 0 }],
  peppers: [{ pid: "p12", x: -0.2 }, { pid: "p13", x: 0.2 }],
};
// Extra height (metres) for crates whose pile sits high, so the ticket is not buried.
const TICKET_LIFT: Record<string, number> = { cabbage: 0.12, pineapple: 0.08, watermelon: 0.2 };

async function buildCrate(item: Item, seed: number, label: { title: string; sub: string }, side: -1 | 1, key: string) {
  const crate = await loadNormalized("fruit_crate_lite.glb", CRATE_LENGTH, "lie");
  const group = new THREE.Group();

  // Wooden stand under the crate.
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(crate.dims.x * 0.96, PLINTH_H, crate.dims.z * 0.96),
    new THREE.MeshStandardMaterial({ color: 0x5a3d26, roughness: 0.8 })
  );
  stand.position.y = PLINTH_H / 2;
  stand.castShadow = true;
  stand.receiveShadow = true;
  group.add(stand);

    // Painted label on the stand face that looks into the aisle.
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(crate.dims.x * 0.9, PLINTH_H * 0.82),
      new THREE.MeshStandardMaterial({ map: makeCrateLabelTexture(label.title, label.sub), roughness: 0.8 })
    );
    plate.position.set(0, PLINTH_H / 2, -side * (crate.dims.z * 0.48 + 0.003));
    plate.rotation.y = side === 1 ? Math.PI : 0;
    group.add(plate);

    // Stencilled paint on the crate slats themselves.
    const slat = new THREE.Mesh(
      new THREE.PlaneGeometry(crate.dims.x * 0.62, crate.dims.y * 0.5),
      new THREE.MeshStandardMaterial({
        map: makeCrateSlatTexture(label.title, label.sub),
        transparent: true, roughness: 0.85, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      })
    );
    slat.position.set(0, PLINTH_H + crate.dims.y * 0.42, -side * (crate.dims.z * 0.5 + 0.012));
    slat.rotation.y = side === 1 ? Math.PI : 0;
    group.add(slat);

  const inner = new THREE.Group();
  inner.position.y = PLINTH_H;
  group.add(inner);

  addInstances(inner, crate, [new THREE.Matrix4()]);

  // Usable space inside the crate (leave room for the walls).
  const innerX = crate.dims.x * 0.8;
  const innerZ = crate.dims.z * 0.8;
  const floorY = crate.dims.y * 0.1;
  const rimY = crate.dims.y * 0.9;

  let s = seed;
  for (const f of item.fruits) {
    const model = await loadNormalized(f.file, f.size, f.orient ?? "none");
    const [a, b] = f.part ?? [0, 1];
    const x0 = -innerX / 2 + innerX * a;
    const x1 = -innerX / 2 + innerX * b;
    const mats: THREE.Matrix4[] = [];
    const layers = Math.max(1, Math.ceil((rimY - floorY) / f.stepY)) + 1; // +1 = heap above the rim

    for (let l = Math.max(0, layers - 3); l < layers; l++) {
      const heap = l === layers - 1 ? 0.6 : 1; // top layer is a smaller heap
      const y = floorY + l * f.stepY;
      const w = (x1 - x0) * heap;
      const d = innerZ * heap;
      const cx = (x0 + x1) / 2;
      const nx = Math.max(1, Math.floor(w / f.stepX));
      const nz = Math.max(1, Math.floor(d / f.stepZ));
      for (let i = 0; i < nx; i++) {
        for (let k = 0; k < nz; k++) {
          s++;
          const px = cx - w / 2 + (i + 0.5) * (w / nx) + (rnd(s) - 0.5) * f.stepX * 0.3;
          const pz = -d / 2 + (k + 0.5) * (d / nz) + (rnd(s + 77) - 0.5) * f.stepZ * 0.3;
          const yaw = (rnd(s + 13) - 0.5) * f.yawJitter;
          const m = new THREE.Matrix4().compose(
            new THREE.Vector3(px, y + (rnd(s + 5) - 0.5) * 0.01, pz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)),
            new THREE.Vector3(1, 1, 1)
          );
          mats.push(m);
        }
      }
    }
    addInstances(inner, model, mats);
  }
  // Price tickets: metal stick pushed into the fruit, ticket holder on top, facing the aisle.
  for (const t of TICKETS[key] ?? []) {
    const product = PRODUCTS.find((p) => p.id === t.pid);
    if (!product) continue;
    const baseY = floorY + 0.05;
    const topY = rimY + 0.1 + (TICKET_LIFT[key] ?? 0);
    const ticket = buildPriceTicket(product.name, product.priceCents, topY - baseY, side, t.pid);
    ticket.position.set(t.x * crate.dims.x, baseY, -side * crate.dims.z * 0.43);
    inner.add(ticket);
  }

  return group;
}

function buildWalls(scene: THREE.Scene) {
  const tl = new THREE.TextureLoader();
  for (const side of [-1, 1] as const) {
    const tex = tl.load(side === -1 ? WALL_LEFT : WALL_RIGHT);
    const front = WALL_Z + WALL_LEN / 2;
    const len = front - PRODUCE_END_Z;
    if (CROP_PRODUCE_ART) {
      tex.repeat.x = len / WALL_LEN;
      tex.offset.x = side === -1 ? 0 : 1 - len / WALL_LEN;
    }
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(len, WALL_H),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    wall.position.set(side * WALL_X, WALL_H / 2, (front + PRODUCE_END_Z) / 2);
    wall.rotation.y = -side * Math.PI / 2; // face into the aisle
    stamp("produce wall " + side + " len " + len.toFixed(1));
    scene.add(wall);
  }
}

// Which shop product each crate sells (peppers have no product yet).
const PRODUCT_OF: Record<string, string> = {
  tomato: "p1", banana: "p2", apple: "p3", carrot: "p4", cabbage: "p5", onion: "p6",
  redapple: "p7", watermelon: "p8", pineapple: "p9", lemon: "p10", orange: "p11",
};

export function buildProduceDisplays(scene: THREE.Scene, pickables?: THREE.Object3D[]) {
  buildWalls(scene);
  // buildBackWall(scene, WALL_X * 2, WALL_H, WALL_Z - WALL_LEN / 2 + 0.02); // tweak the z if it floats or hides
  SLOTS.forEach(async (slot, i) => {
    try {
      const crate = await buildCrate(ITEMS[slot.item], 1000 + i * 97, LABELS[slot.item], slot.side, slot.item);
      crate.rotation.y = Math.PI / 2; // long side runs along the aisle
      crate.position.set(slot.side * X, 0, slot.z);
      scene.add(crate);
        const pid = PRODUCT_OF[slot.item];
        if (pickables) {
          crate.traverse((o) => {
            const tp = (o.userData.ticketPid as string | undefined) ?? pid;
            if ((o as THREE.Mesh).isMesh && tp) { o.userData.productId = tp; pickables.push(o); }
          });
        }
    } catch (e) {
      console.error("produce crate failed:", slot.item, e);
    }
  });
}
