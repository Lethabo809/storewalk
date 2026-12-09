// Procedural produce displays: one heaped wooden bin per fruit/veg, built in code.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Kind = "tomato" | "apple" | "orange" | "banana" | "carrot" | "potato" | "pepper" | "greens" | "onion";
type G = THREE.BufferGeometry;

const L = 2.0; // bin length (along the aisle)
const D = 1.1; // bin depth (front faces the aisle)
const BASE_H = 0.55; // height of the wooden base

const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const shade = (hex: number, amount: number, seed: number) =>
  new THREE.Color(hex).multiplyScalar(1 + (rnd(seed) - 0.5) * amount);

const SPHERE = new THREE.SphereGeometry(1, 8, 6);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 6);
const CONE = new THREE.ConeGeometry(1, 1, 7);
const BANANA = (() => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    pts.push(new THREE.Vector3(-0.18 + 0.36 * t, 0.055 * (2 * t - 1) * (2 * t - 1), 0));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.026, 5, false);
})();

function part(geo: G, color: THREE.Color | number, pos: [number, number, number],
  scale: [number, number, number] = [1, 1, 1], rot: [number, number, number] = [0, 0, 0]) {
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

type Spec = { r: number; spacing: number; peak: number; make: (x: number, y: number, z: number, s: number) => G[] };
const size = (r: number, s: number) => r * (0.92 + rnd(s) * 0.16);

const SPECS: Record<Kind, Spec> = {
  tomato: { r: 0.05, spacing: 0.105, peak: 0.2, make: (x, y, z, s) => {
    const k = size(0.05, s);
    return [
      part(SPHERE, shade(0xd32f2f, 0.25, s), [x, y, z], [k, k * 0.88, k]),
      part(SPHERE, 0x3d7a33, [x, y + k * 0.8, z], [k * 0.4, k * 0.12, k * 0.4]),
    ];
  } },
  apple: { r: 0.05, spacing: 0.105, peak: 0.2, make: (x, y, z, s) => {
    const k = size(0.05, s);
    const c = rnd(s + 7) > 0.25 ? 0xc62828 : 0x8bc34a;
    return [part(SPHERE, shade(c, 0.2, s), [x, y, z], [k, k * 0.92, k])];
  } },
  orange: { r: 0.058, spacing: 0.12, peak: 0.2, make: (x, y, z, s) => {
    const k = size(0.058, s);
    return [part(SPHERE, shade(0xf57c00, 0.18, s), [x, y, z], [k, k * 0.95, k])];
  } },
  potato: { r: 0.05, spacing: 0.11, peak: 0.18, make: (x, y, z, s) => {
    const k = size(0.05, s);
    return [part(SPHERE, shade(0xb89368, 0.3, s), [x, y, z], [k * 1.3, k * 0.85, k], [0, rnd(s + 3) * Math.PI, 0])];
  } },
  pepper: { r: 0.05, spacing: 0.11, peak: 0.2, make: (x, y, z, s) => {
    const k = size(0.05, s);
    const c = [0xd32f2f, 0xfbc02d, 0x43a047][Math.floor(rnd(s + 5) * 3)];
    return [
      part(SPHERE, shade(c, 0.15, s), [x, y, z], [k * 0.9, k * 1.1, k * 0.9]),
      part(CYL, 0x2e7d32, [x, y + k * 1.05, z], [k * 0.12, k * 0.25, k * 0.12]),
    ];
  } },
  banana: { r: 0.03, spacing: 0.13, peak: 0.14, make: (x, y, z, s) =>
    [part(BANANA, shade(0xf2c94c, 0.15, s), [x, y, z], [1, 1, 1], [(rnd(s + 2) - 0.5) * 0.3, rnd(s) * Math.PI * 2, 0])] },
  carrot: { r: 0.026, spacing: 0.075, peak: 0.12, make: (x, y, z, s) => {
    const yaw = rnd(s) * Math.PI * 2;
    return [
      part(CONE, shade(0xf2994a, 0.2, s), [x, y, z], [0.026, 0.24, 0.026], [-Math.PI / 2, yaw, 0]),
      part(CYL, 0x2e7d32, [x + Math.sin(yaw) * 0.13, y, z + Math.cos(yaw) * 0.13], [0.012, 0.05, 0.012], [Math.PI / 2, yaw, 0]),
    ];
  } },
  onion: { r: 0.05, spacing: 0.105, peak: 0.2, make: (x, y, z, s) => {
    const k = size(0.05, s);
    return [
      part(SPHERE, shade(0xc8964e, 0.25, s), [x, y, z], [k, k * 0.9, k]),
      part(CONE, 0xe6d3a3, [x, y + k * 0.95, z], [k * 0.18, k * 0.35, k * 0.18]),
    ];
  } },
  greens: { r: 0.09, spacing: 0.17, peak: 0.12, make: (x, y, z, s) => {
    const k = size(0.09, s);
    return [
      part(SPHERE, shade(0x4caf50, 0.3, s), [x, y, z], [k, k * 0.85, k]),
      part(SPHERE, shade(0x9ccc65, 0.2, s + 9), [x, y + k * 0.3, z], [k * 0.6, k * 0.5, k * 0.6]),
    ];
  } },
};

function buildDisplay(kind: Kind, seed: number) {
  const sp = SPECS[kind];
  const wood = 0x7a5233;
  const parts: G[] = [
    part(BOX, 0x4a3220, [0, BASE_H / 2, 0], [L, BASE_H, D]),
    part(BOX, 0x1b5e20, [0, 0.07, D / 2 + 0.005], [L - 0.02, 0.14, 0.02]),
    part(BOX, wood, [0, BASE_H + 0.04, D / 2 - 0.03], [L, 0.08, 0.06]),
    part(BOX, wood, [0, BASE_H + 0.12, -D / 2 + 0.03], [L, 0.24, 0.06]),
    part(BOX, wood, [L / 2 - 0.03, BASE_H + 0.06, 0], [0.06, 0.12, D]),
    part(BOX, wood, [-L / 2 + 0.03, BASE_H + 0.06, 0], [0.06, 0.12, D]),
  ];
  const hx = L / 2 - 0.1, hz = D / 2 - 0.1;
  let s = seed;
  for (let x = -hx + sp.spacing / 2; x <= hx; x += sp.spacing) {
    for (let z = -hz + sp.spacing / 2; z <= hz; z += sp.spacing) {
      s++;
      const px = x + (rnd(s) - 0.5) * sp.spacing * 0.5;
      const pz = z + (rnd(s + 500) - 0.5) * sp.spacing * 0.5;
      const nx = px / hx, nz = pz / hz;
      const dome = Math.max(0, 1 - (nx * nx * 0.55 + nz * nz * 0.9));
      parts.push(...sp.make(px, BASE_H + sp.r + sp.peak * dome, pz, s));
    }
  }
  return mergeGeometries(parts)!;
}

const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });

export function buildProduceDisplays(
  scene: THREE.Scene,
  layout: { left: Kind[]; right: Kind[] } = {
    left: ["tomato", "banana", "apple"],
    right: ["carrot", "greens", "onion"],
  },
  zs: number[] = [-0.25, -5.25, -10.25],
  x = 2.25
) {
  for (const side of [-1, 1]) {
    const kinds = side === -1 ? layout.left : layout.right;
    kinds.forEach((kind, bay) => {
      const mesh = new THREE.Mesh(buildDisplay(kind, (side + 2) * 1000 + bay * 97), material);
      mesh.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      mesh.position.set(side * x, 0, zs[bay]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    });
  }
}
