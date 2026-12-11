import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// set to true if the sign's letters come out mirrored / facing the wall
const FLIP = false;

function addSign(scene: THREE.Scene) {
  new GLTFLoader().load("/models/ice_cream_sign_lite.glb", (gltf) => {
    const m = gltf.scene;
    const b = new THREE.Box3().setFromObject(m);
    const size = b.getSize(new THREE.Vector3());
    const cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2;
    const k = Math.min(2.4 / size.y, 6.4 / size.x);
    m.position.set(-cx, -cy, FLIP ? -b.max.z : -b.min.z);
    const g = new THREE.Group();
    g.add(m);
    g.scale.setScalar(k);
    g.rotation.y = FLIP ? Math.PI / 2 : -Math.PI / 2;
    g.position.set(34.87, 1.75, -11.45);
    scene.add(g);

    // pink light thrown onto the wall and floor
    const lamp = new THREE.PointLight(0xff7ab8, 7, 8, 1.4);
    lamp.position.set(34.0, 1.75, -11.45);
    scene.add(lamp);

    // soft glowing halo behind the sign
    const hc = document.createElement("canvas");
    hc.width = hc.height = 256;
    const hg = hc.getContext("2d")!;
    const rg = hg.createRadialGradient(128, 128, 0, 128, 128, 128);
    rg.addColorStop(0, "rgba(255,120,185,0.95)");
    rg.addColorStop(0.45, "rgba(255,120,185,0.35)");
    rg.addColorStop(1, "rgba(255,120,185,0)");
    hg.fillStyle = rg; hg.fillRect(0, 0, 256, 256);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(hc), transparent: true, opacity: 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.scale.set(7, 4.2, 1);
    halo.position.set(34.84, 1.75, -11.45);
    scene.add(halo);
  }, undefined, (e) => console.error("[ice cream sign]", e));
}

// Freezers continue the fridge row: same x line, same depth, right after fridge 3
// Right-hand wall: freezer section, starting a little before where the fridges end
const WALL_START = -6.6;   // move toward 1.25 for more, toward -8.05 for less
const WALL_END = -14.9;    // back wall
const WALL_LEN = WALL_START - WALL_END;
const WALL_Z = (WALL_START + WALL_END) / 2;

const FREEZER_X = 32.05;               // same centre line as the fridges
const FREEZER_LEN = 3.4;               // width along the aisle, each
const FREEZER_DEPTH = 0.9;             // same depth as the fridges
const FREEZER_H = 1.2;                 // height
const FREEZER_Z = [-9.75, -13.15];     // centres: fills z=-8.05 to the back wall

function addFreezers(scene: THREE.Scene) {
  new GLTFLoader().load("/models/ice_cream_freezer_lite.glb", (gltf) => {
    const b = new THREE.Box3().setFromObject(gltf.scene);
    const size = b.getSize(new THREE.Vector3());
    for (const z of FREEZER_Z) {
      const m = gltf.scene.clone(true);
      m.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
      const g = new THREE.Group();
      g.add(m);
      g.scale.set(FREEZER_LEN / size.x, FREEZER_H / size.y, FREEZER_DEPTH / size.z);
      g.rotation.y = -Math.PI / 2;
      g.position.set(FREEZER_X, 0, z);
      scene.add(g);
    }
  }, undefined, (e) => console.error("[ice cream freezer]", e));
}

// Mature finish for the rest of the right-hand wall: painted wall + wainscot, entrance up to the stripes
const WALL_UPPER = ["#f7f1e6", "#f1e9db"];   // warm white paint (top, bottom)
const WALL_LOWER = ["#e2d6c4", "#d9ccb8"];   // greige wainscot (top, bottom)
const WALL_LINE = "#b9a98f";                 // panel lines and rail shadow
const WAINSCOT_H = 1.1;                      // metres

function addWarmWall(scene: THREE.Scene) {
  const FRONT = 6.9;                       // inside face of the front wall
  const END = WALL_START - 0.02;           // tuck just behind the stripes, no gap
  const len = FRONT - END;
  const W = 4096, H = Math.round((W * 3.2) / len);
  const pxm = W / len;                     // pixels per metre
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  let seed = 9;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  const railY = H - WAINSCOT_H * (H / 3.2);
  // upper wall
  const up = g.createLinearGradient(0, 0, 0, railY);
  up.addColorStop(0, WALL_UPPER[0]); up.addColorStop(1, WALL_UPPER[1]);
  g.fillStyle = up; g.fillRect(0, 0, W, railY);
  // wainscot
  const lo = g.createLinearGradient(0, railY, 0, H);
  lo.addColorStop(0, WALL_LOWER[0]); lo.addColorStop(1, WALL_LOWER[1]);
  g.fillStyle = lo; g.fillRect(0, railY, W, H - railY);

  // recessed panels, about 1.2 m wide
  const n = Math.max(1, Math.round(len / 1.2));
  const pw = W / n, m = pxm * 0.09;
  for (let i = 0; i < n; i++) {
    const x = i * pw + m, y = railY + pxm * 0.17, w = pw - m * 2, h = H - y - pxm * 0.1;
    g.strokeStyle = "rgba(255,255,255,0.55)"; g.lineWidth = 3; g.strokeRect(x + 2, y + 2, w, h);
    g.strokeStyle = WALL_LINE; g.globalAlpha = 0.55; g.lineWidth = 3; g.strokeRect(x, y, w, h);
    g.globalAlpha = 1;
  }
  // slim rail with a soft shadow beneath
  g.fillStyle = "#efe6d7"; g.fillRect(0, railY - pxm * 0.03, W, pxm * 0.06);
  g.fillStyle = "rgba(255,255,255,0.7)"; g.fillRect(0, railY - pxm * 0.03, W, 3);
  const sh = g.createLinearGradient(0, railY + pxm * 0.03, 0, railY + pxm * 0.12);
  sh.addColorStop(0, "rgba(90,70,40,0.22)"); sh.addColorStop(1, "rgba(90,70,40,0)");
  g.fillStyle = sh; g.fillRect(0, railY + pxm * 0.03, W, pxm * 0.09);

  // soft light and shade: lighter mid-wall, a little darker at top and floor
  const lg = g.createLinearGradient(0, 0, 0, H);
  lg.addColorStop(0, "rgba(120,95,60,0.10)"); lg.addColorStop(0.35, "rgba(255,255,255,0.08)");
  lg.addColorStop(1, "rgba(100,80,50,0.12)");
  g.fillStyle = lg; g.fillRect(0, 0, W, H);

  // fine plaster grain
  for (let i = 0; i < 70000; i++) {
    g.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(110,85,50,0.04)";
    g.fillRect(rnd() * W, rnd() * H, 2, 2);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({
    map: t, roughness: 0.95,
    emissive: new THREE.Color(0xffffff), emissiveMap: t, emissiveIntensity: 0.3,
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, 3.2), mat);
  panel.position.set(34.886, 1.6, (FRONT + END) / 2);
  panel.rotation.y = -Math.PI / 2;
  scene.add(panel);

  // taupe skirting over the store's green one, from the entrance to the pink stripes
  const skLen = FRONT - WALL_START;
  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.355, skLen),
    new THREE.MeshStandardMaterial({ color: 0xcbbca4, roughness: 0.5 })
  );
  skirt.position.set(34.9, 0.1775, (FRONT + WALL_START) / 2);
  scene.add(skirt);
}

// Right-hand wall past the fridges: light pink and white vertical stripes
export function buildIceCreamWall(scene: THREE.Scene) {
  const W = 2176, H = 1024, STRIPES = 20;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const sw = W / STRIPES;
  for (let i = 0; i < STRIPES; i++) {
    g.fillStyle = i % 2 === 0 ? "#f7c6d6" : "#fffafb";
    g.fillRect(i * sw, 0, sw + 1, H);
  }
  // soft shading so it reads as paint, not flat colour
  const sh = g.createLinearGradient(0, 0, 0, H);
  sh.addColorStop(0, "rgba(255,255,255,0.18)"); sh.addColorStop(1, "rgba(120,50,80,0.08)");
  g.fillStyle = sh; g.fillRect(0, 0, W, H);
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 30000; i++) {
    g.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.04)" : "rgba(120,60,80,0.035)";
    g.fillRect(rnd() * W, rnd() * H, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(WALL_LEN / 6.8, 1);   // same stripe width, repeated along the wall
  const mat = new THREE.MeshStandardMaterial({
    map: t, roughness: 0.92,
    emissive: new THREE.Color(0xffffff), emissiveMap: t, emissiveIntensity: 0.3,
  });
  // from the end of the fridges (z=-8.05) to the back wall, floor to ceiling
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(WALL_LEN, 3.2), mat);
  panel.position.set(34.885, 1.6, WALL_Z);
  panel.rotation.y = -Math.PI / 2;
  scene.add(panel);
  // pink skirting instead of green along this stretch
  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.355, WALL_LEN),
    new THREE.MeshStandardMaterial({ color: 0xf4a7c0, roughness: 0.45 })
  );
  skirt.position.set(34.9, 0.1775, WALL_Z);
  scene.add(skirt);
  addSign(scene);
  addFreezers(scene);
  addWarmWall(scene);
}
