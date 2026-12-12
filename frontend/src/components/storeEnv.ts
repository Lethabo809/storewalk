// StoreWalk "real store" environment: tiled floor, ceiling lights, glass fridges,
// walls, signs hanging from the ceiling. Store.tsx calls buildEnvironment() once.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

// ---- Tuning knobs (change these if it looks too dark / too bright) ----
const CEILING_Y = 3.2;
const BASE_LIGHT = 1.1; // overall brightness of the store
const SPOT_INTENSITY = 30; // brightness of the coloured light over each department
const REFLECTIONS = 1.0; // how shiny floor and glass look

const AISLES = [0, 6, 12, 18, 24, 30];
// Light colour over each department: produce, meat, bakery, dairy, frozen, pantry
const DEPT_LIGHT = [0xfff4dc, 0xfff8ec, 0xfff8ec, 0xfff8ec, 0xfff8ec, 0xfff6e6];
// Header colour on top of each shelf run
const DEPT_HEADER = [0x2e7d32, 0xb71c1c, 0x8d6e63, 0x1565c0, 0x0277bd, 0xf9a825];

const std = (color: number, roughness = 0.8, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const glow = (color = 0xffffff) => new THREE.MeshBasicMaterial({ color });

function noiseDots(g: CanvasRenderingContext2D, w: number, h: number, n: number, dark: string, light: string) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? dark : light;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}
function plasterTexture(renderer: THREE.WebGLRenderer) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f3f0e9";
  g.fillRect(0, 0, 512, 512);
  noiseDots(g, 512, 512, 5000, "rgba(150,140,120,0.10)", "rgba(255,255,255,0.35)");
  const stain = g.createLinearGradient(0, 512, 0, 400);
  stain.addColorStop(0, "rgba(110,100,85,0.22)");
  stain.addColorStop(1, "rgba(110,100,85,0)");
  g.fillStyle = stain;
  g.fillRect(0, 400, 512, 112);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
function ceilingTexture(renderer: THREE.WebGLRenderer) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#efede7";
  g.fillRect(0, 0, 512, 512);
  noiseDots(g, 512, 512, 7000, "rgba(120,115,105,0.16)", "rgba(255,255,255,0.4)");
  g.strokeStyle = "#a9adb1";
  g.lineWidth = 6;
  for (const p of [3, 259]) {
    g.beginPath();
    g.moveTo(p, 0); g.lineTo(p, 512);
    g.moveTo(0, p); g.lineTo(512, p);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(40 / 1.2, 28 / 1.2); // 2 x 2 tiles of 0.6 m per picture
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
// Dull and shiny patches on the floor (darker = shinier)
function smudgeTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgb(55,55,55)";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 20 + Math.random() * 40;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(120,120,120,0.5)");
    grad.addColorStop(1, "rgba(120,120,120,0)");
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(40 / 6, 28 / 6);
  return t;
}


function box(parent: THREE.Object3D, w: number, h: number, d: number,
  x: number, y: number, z: number, mat: THREE.Material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// Floor tile picture: 4 x 4 tiles with grout lines and a little colour variation.
function tileTexture(renderer: THREE.WebGLRenderer) {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d")!;
  g.fillStyle = "#a9a49a";
  g.fillRect(0, 0, 1024, 1024);
  const n = 2, s = 1024 / n, gap = 6;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = 224 + Math.floor(Math.random() * 16) - 8;
      const grad = g.createLinearGradient(x * s, y * s, x * s + s, y * s + s);
      grad.addColorStop(0, `rgb(${v + 6},${v + 5},${v})`);
      grad.addColorStop(1, `rgb(${v - 8},${v - 9},${v - 14})`);
      g.fillStyle = grad;
      g.fillRect(x * s + gap / 2, y * s + gap / 2, s - gap, s - gap);
      g.fillStyle = 'rgba(90,85,75,0.05)';
      for (let k = 0; k < 300; k++) g.fillRect(x * s + Math.random() * s, y * s + Math.random() * s, 2, 2);
      if (Math.random() < 0.5) { const sx = x * s + Math.random() * s, sy = y * s + Math.random() * s; g.strokeStyle = 'rgba(90,85,75,0.10)'; g.lineWidth = 1; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (Math.random() - 0.5) * 60, sy + (Math.random() - 0.5) * 20); g.stroke(); }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(40 / 2.4, 28 / 2.4); // each tile is 0.6 m
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

// One run of fridge / shelf frame along one side of an aisle.
function fixtureRun(scene: THREE.Scene, ax: number, side: -1 | 1, i: number,
  doors: boolean, frozen: boolean) {
  const x = ax + side * 1.95;
  const frame = std(0xcfd4d8, 0.35, 0.7);
  const header = std(DEPT_HEADER[i], 0.6);
  // kick plate at the bottom, header on top, LED strip under the header
  box(scene, 0.45, 0.32, 15.0, x, 0.16, -6.25, std(0x37474f, 0.5, 0.3));
  box(scene, 0.5, 0.35, 15.0, x, 2.175, -6.25, header);
  box(scene, 0.03, 0.04, 14.8, ax + side * 1.7, 2.0, -6.25, glow(frozen ? 0xdff2ff : 0xffffff));
  if (!doors) return;
  const glass = new THREE.MeshStandardMaterial({
    color: frozen ? 0xcfe6ff : 0xe3f3ff, roughness: 0.04, metalness: 0,
    transparent: true, opacity: frozen ? 0.22 : 0.13, side: THREE.DoubleSide,
    depthWrite: false, envMapIntensity: 2,
  });
  const gx = ax + side * 1.78;
  for (let k = 0; k <= 6; k++) box(scene, 0.08, 1.9, 0.1, gx, 1.27, 1.25 - k * 2.5, frame);
  for (let b = 0; b < 6; b++) {
    const z = 1 - b * 2.5;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.85), glass);
    pane.position.set(gx, 1.27, z);
    pane.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    pane.renderOrder = 5;
    scene.add(pane);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 8), frame);
    handle.position.set(gx - side * 0.04, 1.27, z + 1.0);
    scene.add(handle);
  }
}

function signText(text: string, w: number, h: number, bg: string, size: number) {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = Math.round(1024 * h / w);
  const g = c.getContext("2d")!;
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#fff"; g.font = `bold ${size}px sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildEnvironment(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;

  // Soft reflections for the glossy floor and fridge glass
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = REFLECTIONS;
  pmrem.dispose();

  // Real outdoor reflections. Loads async, the room map above stays until it arrives.
  new RGBELoader().load("/textures/versveldpas_1k.hdr", (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const p = new THREE.PMREMGenerator(renderer);
    scene.environment = p.fromEquirectangular(hdr).texture;
    p.dispose();
    hdr.dispose();
  });

  // Lighting: even base light + a coloured light over each department
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8b2a8, BASE_LIGHT));

  // Shadows: one soft light from above does all the shadow work (cheap on phones)
  renderer.shadowMap.enabled = !window.matchMedia("(pointer: coarse)").matches;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const shadowLight = new THREE.DirectionalLight(0xffffff, 0.45);
  shadowLight.position.set(18, 12, -1);
  shadowLight.target.position.set(15, 0, -4);
  shadowLight.castShadow = true;
  shadowLight.shadow.mapSize.set(2048, 2048);
  shadowLight.shadow.camera.left = -22;
  shadowLight.shadow.camera.right = 22;
  shadowLight.shadow.camera.top = 16;
  shadowLight.shadow.camera.bottom = -16;
  shadowLight.shadow.camera.near = 1;
  shadowLight.shadow.camera.far = 30;
  shadowLight.shadow.bias = -0.0005;
  shadowLight.shadow.normalBias = 0.02;
  scene.add(shadowLight, shadowLight.target);
  AISLES.forEach((ax, i) => {
    const l = new THREE.PointLight(DEPT_LIGHT[i], SPOT_INTENSITY, 18, 1.5);
    l.position.set(ax, CEILING_Y - 0.4, -5);
    scene.add(l);
  });

  // Floor: glossy tiles
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 28),
    new THREE.MeshPhysicalMaterial({ map: tileTexture(renderer), roughness: 0.6, roughnessMap: smudgeTexture(), metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(15, 0, -4);
  scene.add(floor);

  // Ceiling
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(40, 28), new THREE.MeshStandardMaterial({ map: ceilingTexture(renderer), roughness: 0.95 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(15, CEILING_Y, -4);
  scene.add(ceiling);

  // Walls with a green skirting band
  const wallMat = new THREE.MeshStandardMaterial({ map: plasterTexture(renderer), roughness: 0.92 });
  const skirt = std(0x1b5e20, 0.45, 0.1);
  const H = CEILING_Y;
  box(scene, 40, H, 0.2, 15, H / 2, -15, wallMat); // back
  box(scene, 40, 0.35, 0.22, 15, 0.175, -14.9, skirt);
  box(scene, 0.2, H, 28, -5, H / 2, -4, wallMat); // left
  box(scene, 0.22, 0.35, 28, -4.9, 0.175, -4, skirt);
  box(scene, 0.2, H, 28, 35, H / 2, -4, wallMat); // right
  box(scene, 0.22, 0.35, 28, 34.9, 0.175, -4, skirt);
  const WIN_LO = 1.1, WIN_HI = 2.7;
  const frontSegs: [number, number, [number, number][]][] = [
    [-5, 11, [[-1.4, 2.4], [3.6, 7.4]]],
    [19, 35, [[22.6, 26.4], [27.6, 31.4]]],
  ];
  for (const [x0, x1, gaps] of frontSegs) {
    box(scene, x1 - x0, WIN_LO, 0.2, (x0 + x1) / 2, WIN_LO / 2, 7, wallMat);
    box(scene, x1 - x0, H - WIN_HI, 0.2, (x0 + x1) / 2, WIN_HI + (H - WIN_HI) / 2, 7, wallMat);
    let cur = x0;
    for (const [g0, g1] of gaps) {
      box(scene, g0 - cur, WIN_HI - WIN_LO, 0.2, (cur + g0) / 2, (WIN_LO + WIN_HI) / 2, 7, wallMat);
      cur = g1;
    }
    box(scene, x1 - cur, WIN_HI - WIN_LO, 0.2, (cur + x1) / 2, (WIN_LO + WIN_HI) / 2, 7, wallMat);
  }
  box(scene, 8, H - 2.7, 0.2, 15, 2.7 + (H - 2.7) / 2, 7, wallMat);
  const door = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 2.7),
    new THREE.MeshStandardMaterial({ color: 0xdff0ff, roughness: 0.05, transparent: true,
      opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
  );
  door.position.set(15, 1.35, 7);
  scene.add(door);
  for (const dx of [11, 15, 19]) box(scene, 0.1, 2.7, 0.12, dx, 1.35, 7, std(0xcfd4d8, 0.35, 0.7));
  const welcome = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 0.4),
    new THREE.MeshBasicMaterial({ map: signText("Welcome to StoreWalk", 4, 0.4, "#1b5e20", 120) })
  );
  welcome.position.set(15, 2.95, 6.88);
  welcome.rotation.y = Math.PI;
  scene.add(welcome);

  // Ceiling light panels over every aisle + the two cross passages
  const panelFrame = std(0xb0b4b8, 0.5, 0.4);
  AISLES.forEach((ax, i) => {
    const panel = new THREE.MeshBasicMaterial({ color: DEPT_LIGHT[i] });
    for (const z of [-1, -6, -11]) {
      box(scene, 0.75, 0.04, 3.35, ax, CEILING_Y - 0.02, z, panelFrame);
      box(scene, 0.6, 0.04, 3.2, ax, CEILING_Y - 0.045, z, panel);
    }
  });
  const crossPanel = new THREE.MeshBasicMaterial({ color: 0xfffaf0 });
  for (let k = 0; k < 6; k++) {
    for (const z of [4, -13.5]) {
      box(scene, 3.35, 0.04, 0.75, 3 + k * 6, CEILING_Y - 0.02, z, panelFrame);
      box(scene, 3.2, 0.04, 0.6, 3 + k * 6, CEILING_Y - 0.045, z, crossPanel);
    }
  }

  // Air-conditioning ducts
  const duct = std(0xc9cdd0, 0.4, 0.6);
  for (const z of [-3, -9]) {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 39, 16), duct);
    d.rotation.z = Math.PI / 2;
    d.position.set(15, CEILING_Y - 0.25, z);
    scene.add(d);
  }

  // Fridges and shelf runs: produce, meat (open chiller), bakery, dairy (doors),
  // frozen (doors), pantry
  AISLES.forEach((ax, i) => {
    for (const side of [-1, 1] as const) {
      if (i === 5 && side === -1) fixtureRun(scene, ax, side, i, false, false);
    }
  });

  // Department signs hang from the ceiling on wires
  for (const x of [0, 30]) {
    for (const dx of [-1.0, 1.0]) {
      const wire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, CEILING_Y - 2.8, 6), std(0x555555, 0.5, 0.8));
      wire.position.set(x + dx, 2.8 + (CEILING_Y - 2.8) / 2, 2.2);
      scene.add(wire);
    }
  }
}

// ---- Product shapes (width, height, depth in metres). Anything not listed is a 0.4 box. ----
const SIZES: Record<string, [number, number, number]> = {
  p1: [0.4, 0.2, 0.32], p2: [0.42, 0.2, 0.28], p3: [0.4, 0.2, 0.32], p4: [0.36, 0.17, 0.34],
  p5: [0.34, 0.14, 0.32], p6: [0.34, 0.3, 0.3],
  m1: [0.4, 0.2, 0.34], m2: [0.4, 0.2, 0.3], m3: [0.36, 0.2, 0.3], m4: [0.4, 0.2, 0.3],
  m5: [0.4, 0.2, 0.3], m6: [0.4, 0.2, 0.3],
  b1: [0.2, 0.28, 0.42], b2: [0.2, 0.28, 0.42], b3: [0.4, 0.22, 0.3], b4: [0.36, 0.2, 0.3],
  b5: [0.4, 0.2, 0.3], b6: [0.38, 0.2, 0.3],
  d1: [0.22, 0.4, 0.22], d2: [0.22, 0.4, 0.22], d3: [0.34, 0.2, 0.26], d4: [0.28, 0.3, 0.28],
  d5: [0.2, 0.18, 0.32], d6: [0.4, 0.2, 0.32],
  f1: [0.2, 0.4, 0.28], f2: [0.2, 0.4, 0.28], f3: [0.14, 0.3, 0.3], f4: [0.3, 0.3, 0.3],
  f5: [0.06, 0.4, 0.4], f6: [0.14, 0.4, 0.28],
  g1: [0.2, 0.44, 0.34], g2: [0.16, 0.36, 0.26], g3: [0.1, 0.3, 0.26], g4: [0.2, 0.4, 0.2],
  g5: [0.16, 0.36, 0.26], g6: [0.2, 0.2, 0.2],
  k1: [0.07, 0.123, 0.07], k2: [0.07, 0.123, 0.07], k3: [0.07, 0.123, 0.07],
  k4: [0.07, 0.123, 0.07], k5: [0.07, 0.123, 0.07], k6: [0.1, 0.2, 0.07],
  k7: [0.06, 0.123, 0.06], k8: [0.07, 0.123, 0.07], k9: [0.06, 0.123, 0.06],
};
export const sizeOf = (id: string): [number, number, number] => SIZES[id] ?? [0.4, 0.35, 0.4];

const geoCache = new Map<string, THREE.BoxGeometry>();
export function productGeometry(id: string) {
  let g = geoCache.get(id);
  if (!g) {
    const [w, h, d] = sizeOf(id);
    g = new THREE.BoxGeometry(w, h, d);
    geoCache.set(id, g);
  }
  return g;
}

// Call once, AFTER everything has been added to the scene
export function enableShadows(scene: THREE.Scene) {
  const p = new THREE.Vector3();
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.getWorldPosition(p);
    if (p.y > CEILING_Y - 0.6) return; // ceiling, lamps, ducts: no shadows
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m instanceof THREE.MeshBasicMaterial || m.transparent) return; // lamps, signs, glass
    o.castShadow = true;
    o.receiveShadow = true;
  });
}
