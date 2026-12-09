// Real 3D food for the shelves. Each model is built from simple shapes (spheres,
// tubes, cones) and merged into ONE mesh, so it stays fast on phones.
// One shelf spot = one pack (a punnet of tomatoes, a bunch of bananas, ...).
// Products without a model here keep their box. Add more models to MODELS below.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sizeOf } from "./storeEnv";

export const modelMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });

// Small repeatable "random" so every tomato is a slightly different red.
const rnd = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const shade = (hex: number, amount: number, seed: number) => {
  const c = new THREE.Color(hex);
  const f = 1 + (rnd(seed) - 0.5) * amount;
  return c.multiplyScalar(f);
};

// Colour a shape, move it into place and return it ready to merge.
function part(geo: THREE.BufferGeometry, color: THREE.Color | number,
  pos: [number, number, number], scale: [number, number, number] = [1, 1, 1],
  rot: [number, number, number] = [0, 0, 0]) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, "YXZ")),
    new THREE.Vector3(...scale)
  );
  const g = geo.clone();
  g.applyMatrix4(m);
  const c = color instanceof THREE.Color ? color : new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
}

const SPHERE = new THREE.SphereGeometry(1, 18, 14);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const CONE = new THREE.ConeGeometry(1, 1, 12);

// A low plastic tray: floor plus four thin walls. Top of the floor is y = 0.03.
function tray(w: number, d: number, color: number, wall = 0.05) {
  return [
    part(BOX, color, [0, 0.015, 0], [w, 0.03, d]),
    part(BOX, color, [0, wall / 2, d / 2 - 0.005], [w, wall, 0.01]),
    part(BOX, color, [0, wall / 2, -d / 2 + 0.005], [w, wall, 0.01]),
    part(BOX, color, [w / 2 - 0.005, wall / 2, 0], [0.01, wall, d]),
    part(BOX, color, [-w / 2 + 0.005, wall / 2, 0], [0.01, wall, d]),
  ];
}

// Round fruit in a tray: tomatoes, apples. Two layers, a stem cap on each.
function fruitTray(base: number, r: number, cap: number | null, seed: number) {
  const parts = tray(0.4, 0.32, 0xb9a078, 0.045);
  let s = seed;
  const addFruit = (x: number, y: number, z: number) => {
    s++;
    const rr = r * (0.94 + rnd(s) * 0.12);
    parts.push(part(SPHERE, shade(base, 0.22, s), [x, y, z], [rr, rr * 0.9, rr]));
    if (cap !== null) {
      parts.push(part(SPHERE, cap, [x, y + rr * 0.85, z], [rr * 0.35, rr * 0.14, rr * 0.35]));
      parts.push(part(CYL, 0x386b2d, [x, y + rr * 1.02, z], [rr * 0.055, rr * 0.16, rr * 0.055]));
    } else {
      parts.push(part(CYL, 0x765239, [x, y + rr * 0.98, z], [rr * 0.07, rr * 0.22, rr * 0.07]));
      parts.push(part(SPHERE, 0x5b8d35, [x + rr * 0.28, y + rr * 0.92, z], [rr * 0.28, rr * 0.07, rr * 0.13]));
    }
  };
  for (const x of [-0.135, -0.045, 0.045, 0.135]) {
    for (const z of [-0.09, 0, 0.09]) addFruit(x, 0.03 + r * 0.9, z);
  }
  for (const x of [-0.09, 0, 0.09]) {
    for (const z of [-0.045, 0.045]) addFruit(x, 0.03 + r * 0.9 + r * 1.45, z);
  }
  return parts;
}

// Bananas: curved tubes in a bunch, brown tips.
function bananas() {
  const parts: THREE.BufferGeometry[] = [];
  const one = (z: number, y: number, tilt: number, seed: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      pts.push(new THREE.Vector3(-0.19 + 0.38 * t, 0.055 * (2 * t - 1) * (2 * t - 1), 0));
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.03, 9, false);
    parts.push(part(tube, shade(0xf2c94c, 0.12, seed), [0, y, z], [1, 1, 1], [0, tilt, 0]));
    parts.push(part(SPHERE, 0x5d4037, [0.19, y + 0.055, z], [0.022, 0.022, 0.022]));
    parts.push(part(SPHERE, 0x5d4037, [-0.19, y + 0.055, z], [0.02, 0.02, 0.02]));
  };
  [-0.12, -0.06, 0, 0.06, 0.12].forEach((z, i) => one(z, 0.03, (i - 2) * 0.02, i));
  [-0.06, 0, 0.06].forEach((z, i) => one(z, 0.085, (i - 1) * 0.02, 10 + i));
  return parts;
}

// Carrots lying side by side in three layers, green tops at the back.
function carrots() {
  const parts: THREE.BufferGeometry[] = [];
  let s = 20;
  const row = (count: number, y: number) => {
    for (let i = 0; i < count; i++) {
      s++;
      const x = (i - (count - 1) / 2) * 0.062;
      parts.push(part(CONE, shade(0xf2994a, 0.18, s), [x, y, -0.03], [0.027, 0.27, 0.027], [-Math.PI / 2, 0, 0]));
      parts.push(part(CYL, 0x2e7d32, [x, y, 0.14], [0.012, 0.07, 0.012], [Math.PI / 2, 0, 0]));
    }
  };
  row(6, 0.03);
  row(5, 0.082);
  row(4, 0.134);
  return parts;
}

// Spinach: a bunch of flat green leaves fanned out from pale stems.
function spinach() {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const ang = (i % 8 - 3.5) * 0.15;
    const y = 0.025 + (i % 3) * 0.03 + Math.floor(i / 6) * 0.02;
    const base = new THREE.Vector3(0, y, 0.08);
    const g = SPHERE.clone();
    const m = new THREE.Matrix4()
      .makeTranslation(base.x, base.y, base.z)
      .multiply(new THREE.Matrix4().makeRotationY(ang))
      .multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.12))
      .multiply(new THREE.Matrix4().makeScale(0.065, 0.012, 0.13));
    g.applyMatrix4(m);
    const c = shade(i % 2 ? 0x2e7d32 : 0x3b8f3f, 0.2, 40 + i);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { arr[k * 3] = c.r; arr[k * 3 + 1] = c.g; arr[k * 3 + 2] = c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    parts.push(g);
  }
  parts.push(part(CYL, 0xaed581, [0, 0.05, 0.12], [0.03, 0.09, 0.03], [Math.PI / 2, 0, 0]));
  return parts;
}

// Onions piled in a wicker tray.
function onions() {
  const parts = tray(0.34, 0.3, 0xa1887f, 0.045);
  let s = 60;
  const addOnion = (x: number, y: number, z: number) => {
    s++;
    parts.push(part(SPHERE, shade(0xb08968, 0.2, s), [x, y, z], [0.055, 0.05, 0.055]));
    parts.push(part(CONE, 0x8d6e63, [x, y + 0.05, z], [0.014, 0.035, 0.014]));
  };
  for (const x of [-0.07, 0.07]) for (const z of [-0.07, 0.07]) addOnion(x, 0.03 + 0.05, z);
  for (const z of [-0.04, 0.04]) addOnion(0, 0.03 + 0.05 + 0.08, z);
  addOnion(0, 0.03 + 0.05 + 0.08 + 0.075, 0);
  return parts;
}

const MODELS: Record<string, () => THREE.BufferGeometry[]> = {
  p1: () => fruitTray(0xd9381e, 0.045, 0x2e7d32, 100), // tomatoes
  p2: bananas,
  p3: () => fruitTray(0x7cb342, 0.046, null, 200), // green apples
  p4: carrots,
  p5: spinach,
  p6: onions,
};

const cache = new Map<string, THREE.BufferGeometry | null>();

// Returns the merged 3D model for a product, or null (keep the box) if there is none.
export function modelGeometry(id: string): THREE.BufferGeometry | null {
  if (/^p[1-6]$/.test(id)) return null; // fake produce models removed
  if (cache.has(id)) return cache.get(id)!;
  let out: THREE.BufferGeometry | null = null;
  const build = MODELS[id];
  if (build) {
    try {
      const merged = mergeGeometries(build());
      if (merged) {
        // Shelf code places the middle of each item, so centre the model vertically.
        merged.translate(0, -sizeOf(id)[1] / 2, 0);
        merged.computeBoundingSphere();
        out = merged;
      }
    } catch {
      out = null;
    }
  }
  cache.set(id, out);
  return out;
}
