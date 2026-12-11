import * as THREE from "three";
import { stamp } from "./layout";

// White walls between the new aisles (x positions). Each aisle sits between two neighbouring walls.
export const AISLE_WALLS = [2.85, 6.92, 10.98, 15.05, 19.12, 23.18, 27.25];
export const AISLE_FRONT_Z = 2.2;  // front of the aisles (the front passage starts at 2.5)
export const AISLE_END_Z = -7.25;  // back of the aisles; the lane behind is about 3.3 m
const WALL_T = 0.1, WALL_H = 2.4;
const CUP_D = 0.6;                 // cupboard depth
const CUP_H = 2.0;                 // cupboard height
const BAY = 1.2;                   // width of one cupboard bay along the aisle
const SHELF_YS = [0.12, 0.5, 0.88, 1.26, 1.64]; // shelf heights, bottom to top
const PAD = 0.3;                   // how close shoppers can walk to a cupboard or wall

export function aisleCentres() {
  const c: number[] = [];
  for (let i = 0; i < AISLE_WALLS.length - 1; i++) c.push((AISLE_WALLS[i] + AISLE_WALLS[i + 1]) / 2);
  return c;
}

// false when (x, z) is inside a wall or cupboard of the new aisles
export function aisleOpen(x: number, z: number) {
  if (z > AISLE_FRONT_Z + PAD || z < AISLE_END_Z - PAD) return true;
  for (let i = 0; i < AISLE_WALLS.length; i++) {
    const w = AISLE_WALLS[i];
    const left = i > 0 ? CUP_D : 0, right = i < AISLE_WALLS.length - 1 ? CUP_D : 0;
    if (x > w - WALL_T / 2 - left - PAD && x < w + WALL_T / 2 + right + PAD) return false;
  }
  return true;
}

// Where to walk to when leaving an aisle: the middle of the aisle you are in.
export function walkCentre(x: number) {
  if (x < AISLE_WALLS[0]) return 0;
  for (const c of aisleCentres()) if (Math.abs(x - c) <= 2) return c;
  return x;
}

// Off-white painted board: faint speckle, light at the top, one panel seam per cupboard bay.
function wallTexture(len: number) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f1f0eb"; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 4000; i++) {
    const v = 222 + Math.random() * 28;
    g.fillStyle = `rgba(${v},${v},${v - 4},0.25)`;
    g.fillRect(Math.random() * 256, Math.random() * 512, 2, 2);
  }
  const shade = g.createLinearGradient(0, 0, 0, 512);
  shade.addColorStop(0, "rgba(255,255,255,0.15)");
  shade.addColorStop(1, "rgba(0,0,0,0.07)");
  g.fillStyle = shade; g.fillRect(0, 0, 256, 512);
  g.fillStyle = "rgba(120,118,110,0.35)"; g.fillRect(0, 0, 2, 512); // panel seam
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(len / BAY, 1);
  return t;
}

export function buildAisles(scene: THREE.Scene) {
  const len = AISLE_FRONT_Z - AISLE_END_Z, zc = (AISLE_FRONT_Z + AISLE_END_Z) / 2;
  const white = new THREE.MeshStandardMaterial({ map: wallTexture(len), roughness: 0.85 });
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.6 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.3, metalness: 0.8 });
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0xd7dadd, roughness: 0.5, metalness: 0.3 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x8c939a, roughness: 0.45, metalness: 0.5 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.7 });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const add = (m: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
    const b = new THREE.Mesh(unit, m);
    b.scale.set(sx, sy, sz);
    b.position.set(x, y, z);
    scene.add(b);
  };
  const bays = Math.floor(len / BAY);
  const start = AISLE_FRONT_Z - (len - bays * BAY) / 2; // centre the bays along the aisle
  const runZ = start - (bays * BAY) / 2;

  AISLE_WALLS.forEach((w, i) => {
    add(white, WALL_T, WALL_H, len, w, WALL_H / 2, zc);
    add(skirtMat, WALL_T + 0.03, 0.12, len, w, 0.06, zc);                  // skirting
    add(capMat, WALL_T + 0.04, 0.04, len + 0.02, w, WALL_H, zc);          // top cap
    for (const ez of [AISLE_FRONT_Z, AISLE_END_Z]) add(capMat, WALL_T + 0.06, WALL_H, 0.06, w, WALL_H / 2, ez); // end posts
    for (const dir of [-1, 1]) {
      if ((dir === -1 && i === 0) || (dir === 1 && i === AISLE_WALLS.length - 1)) continue;
      const back = w + (dir * WALL_T) / 2;
      const cx = back + (dir * CUP_D) / 2;
      add(plinthMat, CUP_D, 0.1, bays * BAY, cx, 0.05, runZ);   // kick plate
      add(shelfMat, CUP_D, 0.03, bays * BAY, cx, CUP_H, runZ);   // top
      for (let b = 0; b <= bays; b++) add(postMat, CUP_D, CUP_H, 0.04, cx, CUP_H / 2, start - b * BAY); // side panels
      for (let b = 0; b < bays; b++) {
        const bz = start - (b + 0.5) * BAY;
        for (const y of SHELF_YS) {
          add(shelfMat, CUP_D, 0.03, BAY - 0.04, cx, y, bz);                      // shelf
          add(postMat, 0.02, 0.05, BAY - 0.04, back + dir * CUP_D, y - 0.01, bz); // price rail
        }
      }
    }
  });
  stamp("aisles built: " + aisleCentres().length + " aisles, " + bays + " bays per side");
}
