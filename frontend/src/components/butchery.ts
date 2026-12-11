import { buildButcheryDisplays } from "./butcheryDisplays";
import * as THREE from "three";

const BACK_WALL_Z = -14.9;
const LEFT_X = 2.95;
const FALLBACK_RIGHT_X = 20;
const SKIRT_H = 0.35;
const WALL_TOP = 3.2;
const IMG_W = 1672, IMG_H = 941;

let pickList: THREE.Object3D[] = [];
export function buildButchery(scene: THREE.Scene, selectable: THREE.Object3D[] = []) {
  pickList = selectable;
  console.log("[butchery] started");
  const t0 = performance.now();
  const tick = setInterval(() => {
    const right = (window as any).__bakeryLeftX as number | undefined;
    const timedOut = performance.now() - t0 > 8000;
    if (right === undefined && !timedOut) return;
    clearInterval(tick);
    if (right === undefined) console.warn("[butchery] bakery edge missing, using fallback");
    place(scene, LEFT_X, right ?? FALLBACK_RIGHT_X);
  }, 200);
}
function place(scene: THREE.Scene, x0: number, x1: number) {
  const len = x1 - x0;
  const h = WALL_TOP - SKIRT_H;
  const n = Math.max(1, Math.round(len / ((h * IMG_W) / IMG_H)));
  const mat = new THREE.MeshBasicMaterial({ color: 0xff00ff });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, h), mat);
  mesh.position.set((x0 + x1) / 2, SKIRT_H + h / 2, BACK_WALL_Z + 0.02);
  scene.add(mesh);
  console.log("[butchery] placed x", x0.toFixed(2), "to", x1.toFixed(2), "copies", n);
  buildButcheryDisplays(scene, x0, x1 - 2.0, pickList);
  new THREE.TextureLoader().load(
    "/textures/butchery-wall.png",
    (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.repeat.set(n, 1);
      mat.map = t;
      mat.color.set(0xffffff);
      mat.needsUpdate = true;
      console.log("[butchery] wallpaper applied");
    },
    undefined,
    (e) => console.error("[butchery] image failed to load", e)
  );
}
