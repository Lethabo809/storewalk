// The outside of StoreWalk: pavement, car park, a sky that follows the shopper's real
// clock, sliding glass doors that open by themselves, and a bay of trolleys.
// Store.tsx calls buildOutside() once and update() every frame.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mixHex, skyState, type SkyState } from "./timeOfDay";

// ---- Tuning knobs ----
const FORECOURT = { x0: -4, x1: 34, z0: 7.6, z1: 16.6 }; // where the shopper may walk outside
const DOOR_X = 15; // middle of the entrance
const DOOR_Z = 7.17; // the glass sits just in front of the front wall
const PANEL_W = 4.1; // width of each sliding glass panel
const SLIDE = 3.9; // how far each panel slides open
const DOOR_SECONDS = 1.0; // time the doors take to open
const SENSOR = 6; // doors open when you are this close (metres)
const RACK = { x: 7.9, z: 9.6 }; // the handle end of the front trolley

export type StoreLights = { hemi: THREE.HemisphereLight; baseLight: number; baseEnv: number };

export type Outside = {
  update: (dt: number, camera: THREE.Camera, hasTrolley: boolean) => void;
  doorOpen: () => boolean; // open wide enough to walk through
  walkable: (x: number, z: number) => boolean; // outside floor and the open doorway
  isOutside: (camera: THREE.Camera) => boolean;
  nearRack: (camera: THREE.Camera, radius?: number) => boolean;
  takeTrolley: () => void; // removes the front trolley from the bay
  rackObjects: THREE.Object3D[]; // for tapping
};

const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const css = (hex: number) => "#" + hex.toString(16).padStart(6, "0");
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function readClock() {
  const q = new URLSearchParams(window.location.search);
  const raw = q.get("hour");
  const fixed = raw !== null && raw !== "" && !Number.isNaN(Number(raw)) ? Number(raw) : null;
  return { fixed, lapse: q.has("timelapse") };
}

// One coloured part of a merged model (same trick as the 3D food).
const SPHERE = new THREE.SphereGeometry(1, 8, 6);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
function part(geo: THREE.BufferGeometry, color: number, pos: [number, number, number],
  scale: [number, number, number] = [1, 1, 1], rot: [number, number, number] = [0, 0, 0]) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, "YXZ")),
    new THREE.Vector3(...scale)
  );
  const g = geo.clone();
  g.applyMatrix4(m);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
}

function carGeometry(paint: number) {
  const parts = [
    part(BOX, paint, [0, 0.55, 0], [1.8, 0.55, 4.2]),
    part(BOX, 0x1d2733, [0, 1.07, 0.15], [1.55, 0.5, 2.3]),
    part(BOX, paint, [0, 1.34, 0.15], [1.62, 0.06, 2.4]),
    part(BOX, 0xfff5d0, [-0.6, 0.62, -2.1], [0.3, 0.12, 0.05]),
    part(BOX, 0xfff5d0, [0.6, 0.62, -2.1], [0.3, 0.12, 0.05]),
    part(BOX, 0xc62828, [-0.65, 0.66, 2.1], [0.3, 0.12, 0.05]),
    part(BOX, 0xc62828, [0.65, 0.66, 2.1], [0.3, 0.12, 0.05]),
  ];
  parts.push(
    part(BOX, 0x1a1a1a, [0, 0.3, -2.12], [1.82, 0.2, 0.1]),
    part(BOX, 0x1a1a1a, [0, 0.3, 2.12], [1.82, 0.2, 0.1]),
    part(BOX, 0xf2f2f2, [0, 0.55, 2.13], [0.5, 0.12, 0.03]),
    part(BOX, paint, [-0.93, 0.98, -0.75], [0.1, 0.1, 0.2]),
    part(BOX, paint, [0.93, 0.98, -0.75], [0.1, 0.1, 0.2])
  );
  for (const sx of [-0.9, 0.9]) for (const sz of [-1.35, 1.35]) {
    parts.push(part(CYL, 0xb9bec3, [sx + Math.sign(sx) * 0.12, 0.33, sz], [0.2, 0.02, 0.2], [0, 0, Math.PI / 2]));
  }
  for (const sx of [-0.9, 0.9]) {
    for (const sz of [-1.35, 1.35]) parts.push(part(CYL, 0x111111, [sx, 0.33, sz], [0.33, 0.24, 0.33], [0, 0, Math.PI / 2]));
  }
  return mergeGeometries(parts)!;
}

export function buildOutside(scene: THREE.Scene, renderer: THREE.WebGLRenderer,
  camera: THREE.Camera, env: StoreLights): Outside {
  const clock = readClock();
  const hourNow = () => {
    if (clock.lapse) return ((performance.now() / 1000) * 24 / 60) % 24; // a whole day in one minute
    if (clock.fixed !== null) return clock.fixed;
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60;
  };

  const std = (color: number, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number,
    mat: THREE.Material, parent: THREE.Object3D = scene) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // =============== SKY (follows the camera so it is always far away) ===============
  const sky = new THREE.Group();
  scene.add(sky);

  const domeCanvas = makeCanvas(4, 256);
  const domeTex = new THREE.CanvasTexture(domeCanvas);
  domeTex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(240, 24, 16),
    new THREE.MeshBasicMaterial({ map: domeTex, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  sky.add(dome);

  const starPos = new Float32Array(500 * 3);
  for (let i = 0; i < 500; i++) {
    const a = rnd(i * 2 + 1) * Math.PI * 2;
    const e = 0.06 + rnd(i * 2 + 2) * 1.45;
    starPos[i * 3] = Math.cos(a) * Math.cos(e) * 225;
    starPos[i * 3 + 1] = Math.sin(e) * 225;
    starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 225;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0,
    fog: false, depthWrite: false, toneMapped: false,
  }));
  stars.frustumCulled = false;
  sky.add(stars);

  const glowTexture = (stops: [number, string][]) => {
    const c = makeCanvas(128, 128);
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, color] of stops) grad.addColorStop(at, color);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture([[0, "rgba(255,255,255,1)"], [0.14, "rgba(255,255,255,1)"], [0.2, "rgba(255,244,214,0.55)"],
      [0.5, "rgba(255,236,190,0.16)"], [1, "rgba(255,236,190,0)"]]),
    fog: false, depthWrite: false, transparent: true, toneMapped: false,
  }));
  sun.scale.set(60, 60, 1);
  sky.add(sun);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture([[0, "rgba(255,255,255,1)"], [0.3, "rgba(245,248,255,1)"], [0.34, "rgba(220,230,255,0.35)"],
      [0.6, "rgba(200,215,255,0.1)"], [1, "rgba(200,215,255,0)"]]),
    fog: false, depthWrite: false, transparent: true, toneMapped: false,
  }));
  moon.scale.set(34, 34, 1);
  sky.add(moon);

  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.8, fog: false, depthWrite: false, toneMapped: false,
  });
  const clouds = new THREE.Group();
  sky.add(clouds);
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Group();
    const puffs = 4 + Math.floor(rnd(i + 50) * 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(SPHERE, cloudMat);
      m.position.set((p - puffs / 2) * 9 + rnd(i * 7 + p) * 4, rnd(i * 3 + p) * 3, rnd(i * 5 + p) * 5);
      m.scale.set(9 + rnd(i * 11 + p) * 5, 3.5 + rnd(i * 13 + p) * 2, 6);
      c.add(m);
    }
    const a = (i / 9) * Math.PI * 2 + rnd(i) * 0.5;
    c.position.set(Math.cos(a) * 150, 38 + rnd(i + 9) * 30, Math.sin(a) * 150);
    c.rotation.y = -a + Math.PI / 2;
    clouds.add(c);
  }

  const fog = new THREE.Fog(0xcfe6f5, 70, 190);
  scene.fog = fog;
  const background = new THREE.Color(0xcfe6f5);
  scene.background = background;

  const sunLight = new THREE.DirectionalLight(0xffffff, 0);
  scene.add(sunLight);

  // =============== GROUND ===============
  const asphaltCanvas = makeCanvas(128, 128);
  {
    const g = asphaltCanvas.getContext("2d")!;
    g.fillStyle = "#4a4e54";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1400; i++) {
      const v = 60 + Math.floor(Math.random() * 40);
      g.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      g.fillRect(Math.floor(Math.random() * 128), Math.floor(Math.random() * 128), 2, 2);
    }
  }
  {
    const g = asphaltCanvas.getContext("2d")!;
    for (let i = 0; i < 5; i++) {
      g.fillStyle = "rgba(30,32,36,0.35)";
      g.fillRect(Math.random() * 100, Math.random() * 100, 10 + Math.random() * 24, 6 + Math.random() * 18);
    }
    g.strokeStyle = "rgba(25,26,30,0.6)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(10, 20); g.lineTo(40, 34); g.lineTo(58, 30); g.lineTo(90, 52);
    g.stroke();
  }
  const asphaltTex = new THREE.CanvasTexture(asphaltCanvas);
  asphaltTex.wrapS = asphaltTex.wrapT = THREE.RepeatWrapping;
  asphaltTex.repeat.set(70, 70);
  asphaltTex.colorSpace = THREE.SRGBColorSpace;
  asphaltTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(15, -0.02, 100);
  scene.add(ground);

  const slabCanvas = makeCanvas(256, 256);
  {
    const g = slabCanvas.getContext("2d")!;
    g.fillStyle = "#8f8c85";
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 2; x++) {
        const v = 188 + Math.floor(Math.random() * 14);
        g.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
        g.fillRect(x * 128 + 2, y * 128 + 2, 124, 124);
      }
    }
  }
  {
    const g = slabCanvas.getContext("2d")!;
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = i % 2 ? "rgba(70,66,58,0.12)" : "rgba(255,255,255,0.12)";
      g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    g.fillStyle = "rgba(40,38,32,0.45)";
    g.fillRect(0, 125, 256, 6);
    g.fillRect(125, 0, 6, 256);
    g.fillRect(0, 0, 256, 3);
    g.fillRect(0, 0, 3, 256);
  }
  const slabTex = new THREE.CanvasTexture(slabCanvas);
  slabTex.wrapS = slabTex.wrapT = THREE.RepeatWrapping;
  slabTex.repeat.set(80 / 2.4, 9.9 / 2.4);
  slabTex.colorSpace = THREE.SRGBColorSpace;
  slabTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const pavement = new THREE.Mesh(new THREE.PlaneGeometry(80, 9.9), new THREE.MeshStandardMaterial({ map: slabTex, roughness: 0.85 }));
  pavement.rotation.x = -Math.PI / 2;
  pavement.position.set(15, 0.005, 12.05);
  scene.add(pavement);
  box(80, 0.14, 0.25, 15, 0.07, 17.2, std(0xcfcfcf, 0.8)); // kerb
  const bollardMat = std(0xf2c230, 0.5);
  for (let x = -4; x <= 34; x += 4) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 10), bollardMat);
    b.position.set(x, 0.45, 17.0);
    scene.add(b);
  }

  // Parking bay lines (one merged mesh)
  const lineGeos: THREE.BufferGeometry[] = [];
  for (const [z0, z1] of [[20.5, 25], [31.5, 36]]) {
    for (let k = 0; k <= 15; k++) {
      lineGeos.push(new THREE.PlaneGeometry(0.1, z1 - z0).rotateX(-Math.PI / 2).translate(-7.5 + 3 * k, 0.0, (z0 + z1) / 2));
    }
    lineGeos.push(new THREE.PlaneGeometry(45, 0.1).rotateX(-Math.PI / 2).translate(15, 0.0, z0));
  }
  const lines = new THREE.Mesh(mergeGeometries(lineGeos)!, new THREE.MeshBasicMaterial({ color: 0xe9e9e4, toneMapped: false }));
  lines.position.y = -0.005; // just above the asphalt (which sits at -0.02)
  scene.add(lines);

  // =============== STORE FRONT ===============
  const roofMat = std(0x666b72, 0.8);
  const green = std(0x1b5e20, 0.6);
  box(40.6, 0.3, 22.6, 15, 3.35, -4, roofMat); // roof
  box(40.6, 1.0, 0.2, 15, 3.7, 7.3, green); // fascia band above the front wall
  const signCanvas = makeCanvas(1024, 96);
  {
    const g = signCanvas.getContext("2d")!;
    g.fillStyle = "#1b5e20";
    g.fillRect(0, 0, 1024, 96);
    g.fillStyle = "#ffffff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 58px sans-serif";
    g.fillText("StoreWalk", 280, 50);
    g.font = "italic 34px sans-serif";
    g.fillText("Shop like you're there.", 720, 52);
  }
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const mainSign = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.8), new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }));
  mainSign.position.set(15, 3.7, 7.41);
  scene.add(mainSign);

  box(14, 0.25, 3.0, 15, 3.175, 8.9, std(0xe8e6e0, 0.7)); // entrance canopy
  for (const px of [8.3, 21.7]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.05, 10), std(0xcfd4d8, 0.35, 0.7));
    post.position.set(px, 1.525, 10.2);
    scene.add(post);
  }
  const soffitMat = new THREE.MeshBasicMaterial({ color: 0xbfc3c7, toneMapped: false });
  for (let k = 0; k < 5; k++) box(0.3, 0.03, 0.3, 9.5 + k * 2.75, 3.04, 8.9, soffitMat);
  box(6, 0.02, 1.4, DOOR_X, 0.01, 8.2, std(0x222427, 0.95)); // entrance mat
  box(8, 0.02, 0.3, DOOR_X, 0.01, DOOR_Z, std(0xcfd4d8, 0.4, 0.7)); // door threshold

  // =============== SLIDING DOORS ===============
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xcfe9ff, roughness: 0.05, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false,
  });
  const alu = std(0xcfd4d8, 0.35, 0.7);
  const makePanel = (inner: 1 | -1) => {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W, 2.7), glassMat);
    glass.renderOrder = 5;
    g.add(glass);
    box(PANEL_W, 0.14, 0.07, 0, 1.28, 0, alu, g);
    box(PANEL_W, 0.14, 0.07, 0, -1.28, 0, alu, g);
    box(0.1, 2.7, 0.07, -PANEL_W / 2 + 0.05, 0, 0, alu, g);
    box(0.1, 2.7, 0.07, PANEL_W / 2 - 0.05, 0, 0, alu, g);
    box(0.04, 0.7, 0.1, inner * (PANEL_W / 2 - 0.14), 0, 0, alu, g); // pull handle
    g.position.set(0, 1.35, DOOR_Z);
    scene.add(g);
    return g;
  };
  const LEFT_CLOSED = DOOR_X - PANEL_W / 2 + 0.05;
  const RIGHT_CLOSED = DOOR_X + PANEL_W / 2 - 0.05;
  const leftPanel = makePanel(1);
  const rightPanel = makePanel(-1);
  leftPanel.position.x = LEFT_CLOSED;
  rightPanel.position.x = RIGHT_CLOSED;
  box(0.5, 0.14, 0.14, DOOR_X, 2.78, 7.3, std(0x222427, 0.5)); // sensor
  let door = 0; // 0 = closed, 1 = fully open

  // =============== TROLLEY BAY ===============
  const steel = std(0xaeb6bd, 0.35, 0.8);
  const basketMat = new THREE.MeshStandardMaterial({
    color: 0xb9c2c9, roughness: 0.4, metalness: 0.7, transparent: true, opacity: 0.4,
  });
  const redMat = std(0xd32f2f, 0.5);
  const rubber = std(0x1b1b1b, 0.9);
  const makeTrolley = () => {
    const g = new THREE.Group();
    box(0.8, 0.45, 0.5, 0, 0.62, 0, basketMat, g);
    box(0.86, 0.04, 0.42, 0, 0.16, 0, steel, g);
    for (const sx of [-0.35, 0.35]) for (const sz of [-0.18, 0.18]) box(0.1, 0.1, 0.04, sx, 0.07, sz, rubber, g);
    for (const sz of [-0.22, 0.22]) box(0.03, 0.62, 0.03, 0.48, 0.72, sz, steel, g);
    box(0.04, 0.04, 0.5, 0.5, 1.02, 0, redMat, g);
    return g;
  };
  const trolleys: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const t = makeTrolley();
    t.position.set(RACK.x - 1.5 + i * 0.3, 0, RACK.z);
    scene.add(t);
    trolleys.push(t);
  }
  for (const dz of [-0.32, 0.32]) box(2.6, 0.04, 0.06, RACK.x - 0.5, 0.03, RACK.z + dz, steel);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 8), steel);
  pole.position.set(RACK.x + 1.5, 1.15, RACK.z);
  scene.add(pole);
  const tsCanvas = makeCanvas(256, 96);
  {
    const g = tsCanvas.getContext("2d")!;
    g.fillStyle = "#f2c230";
    g.fillRect(0, 0, 256, 96);
    g.fillStyle = "#1a1a1a";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 46px sans-serif";
    g.fillText("TROLLEYS", 128, 50);
  }
  const tsTex = new THREE.CanvasTexture(tsCanvas);
  tsTex.colorSpace = THREE.SRGBColorSpace;
  const trolleySign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.56), new THREE.MeshBasicMaterial({ map: tsTex, toneMapped: false }));
  trolleySign.position.set(RACK.x + 1.5, 2.0, RACK.z + 0.07);
  scene.add(trolleySign);

  // =============== STREET LAMPS ===============
  const poleMat = std(0x3a3f45, 0.6, 0.6);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0x8a8f95, toneMapped: false });
  const poolMat = new THREE.MeshBasicMaterial({
    map: glowTexture([[0, "rgba(255,226,160,0.95)"], [0.5, "rgba(255,206,130,0.35)"], [1, "rgba(255,200,120,0)"]]),
    transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const poolGeo = new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2);
  for (const [lx, lz] of [[1, 16], [29, 16], [8, 30], [24, 30]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 6, 8), poleMat);
    p.position.set(lx, 3, lz);
    scene.add(p);
    box(0.7, 0.12, 0.3, lx, 6.05, lz, poleMat);
    box(0.55, 0.04, 0.22, lx, 5.97, lz, bulbMat);
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.position.set(lx, 0.02, lz);
    scene.add(pool);
  }
  const canopyPool = new THREE.Mesh(new THREE.PlaneGeometry(14, 5).rotateX(-Math.PI / 2), poolMat);
  canopyPool.position.set(15, 0.02, 9);
  scene.add(canopyPool);

  // =============== CARS ===============
  const carMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 });
  const shadowCanvas = makeCanvas(128, 128);
  {
    const g = shadowCanvas.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, "rgba(0,0,0,0.75)");
    grad.addColorStop(0.6, "rgba(0,0,0,0.45)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  const shadowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const shadowGeo = new THREE.PlaneGeometry(2.6, 5.4).rotateX(-Math.PI / 2);
  const paints = [0xc62828, 0x1565c0, 0xeeeeee, 0x212121, 0x9e9e9e, 0xf9a825, 0x2e7d32];
  const carGeos = paints.map(carGeometry);
  [[22.8, [0, 1, 3, 4, 6, 8, 9, 11, 13, 14]], [33.8, [1, 2, 5, 7, 10, 12, 14, 15]]].forEach(([z, ks], row) => {
    (ks as number[]).forEach((k, i) => {
      const car = new THREE.Mesh(carGeos[(i * 3 + row * 2) % carGeos.length], carMat);
      car.position.set(-6 + 3 * k, 0, z as number);
      const blob = new THREE.Mesh(shadowGeo, shadowMat);
      blob.position.set(-6 + 3 * k, -0.01, z as number);
      scene.add(blob);
      scene.add(car);
    });
  });

  // =============== TREES AND SKYLINE ===============
  const potMat = std(0x6d6f73, 0.8);
  const trunkMat = std(0x5d4037, 0.9);
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x2e6b34 });
  const leafMats = [0x2e6b34, 0x3a7d3e, 0x24592b].map((c) => new THREE.MeshLambertMaterial({ color: c }));
  for (const [tx, tz] of [[2.5, 8.6], [27.5, 8.6], [-2.5, 12], [32.5, 12]]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.42, 0.6, 12), potMat);
    pot.position.set(tx, 0.3, tz);
    scene.add(pot);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.6, 8), trunkMat);
    trunk.position.set(tx, 1.4, tz);
    scene.add(trunk);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 10), leafMat);
    crown.position.set(tx, 2.5, tz);
    scene.add(crown);
    const crown2 = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), leafMat);
    crown2.position.set(tx + 0.4, 3.0, tz + 0.2);
    scene.add(crown2);
    for (let k = 0; k < 6; k++) {
      const r = rnd(tx * 7 + tz * 3 + k * 11);
      const clump = new THREE.Mesh(new THREE.SphereGeometry(0.35 + r * 0.3, 10, 8), leafMats[k % 3]);
      clump.position.set(tx + (rnd(k + tx) - 0.5) * 1.5, 2.2 + rnd(k * 5 + tz) * 1.1, tz + (rnd(k * 3 + tx + 1) - 0.5) * 1.5);
      scene.add(clump);
    }
  }
  const cityMat = new THREE.MeshLambertMaterial({ color: 0x8f9bab });
  const winCanvas = makeCanvas(64, 64);
  {
    const g = winCanvas.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#7d8da3";
    for (let wy = 0; wy < 2; wy++) for (let wx = 0; wx < 2; wx++) g.fillRect(6 + wx * 32, 6 + wy * 32, 20, 20);
  }
  const winTex = new THREE.CanvasTexture(winCanvas);
  winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
  winTex.colorSpace = THREE.SRGBColorSpace;
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rnd(i) * 0.2;
    const r = 130 + rnd(i + 3) * 40;
    const w = 10 + rnd(i + 5) * 14;
    const h = 10 + rnd(i + 7) * 35;
    const wt = winTex.clone();
    wt.needsUpdate = true;
    wt.repeat.set(Math.round(w / 3), Math.round(h / 3));
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshLambertMaterial({ color: cityMat.color, map: wt }));
    b.position.set(15 + Math.cos(a) * r, h / 2, Math.sin(a) * r);
    scene.add(b);
  }

  // =============== TIME OF DAY ===============
  const white = new THREE.Color(0xffffff);
  const tmp = new THREE.Color();
  const dirOf = (a: number) => new THREE.Vector3(Math.cos(a), Math.sin(a), -0.45).normalize();
  let now: SkyState = skyState(12);
  let moonish = false;

  const paintSky = (s: SkyState) => {
    now = s;
    const g = domeCanvas.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, css(s.top));
    grad.addColorStop(0.12, css(s.top));
    grad.addColorStop(0.42, css(mixHex(s.horizon, s.top, 0.3)));
    grad.addColorStop(0.5, css(s.horizon));
    grad.addColorStop(1, css(s.horizon));
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 256);
    domeTex.needsUpdate = true;

    background.setHex(s.horizon);
    fog.color.setHex(s.horizon);

    (stars.material as THREE.PointsMaterial).opacity = s.stars;
    stars.visible = s.stars > 0.02;

    const sd = dirOf(s.sunAngle);
    sun.position.set(sd.x * 210, sd.y * 210, sd.z * 210);
    (sun.material as THREE.SpriteMaterial).opacity = s.sunVisible;
    (sun.material as THREE.SpriteMaterial).color.setHex(mixHex(0xffffff, s.sunColor, 0.7));
    sun.visible = s.sunVisible > 0.01;
    const md = dirOf(s.moonAngle);
    moon.position.set(md.x * 210, md.y * 210, md.z * 210);
    (moon.material as THREE.SpriteMaterial).opacity = s.moonVisible;
    moon.visible = s.moonVisible > 0.01;

    const dayness = Math.min(1, Math.max(0, s.hemi / 1.2));
    cloudMat.color.setHex(s.horizon).lerp(white, 0.75 * dayness);
    cloudMat.opacity = 0.2 + 0.7 * dayness;

    bulbMat.color.setHex(mixHex(0x8a8f95, 0xfff1c4, s.lamps));
    soffitMat.color.setHex(mixHex(0xbfc3c7, 0xfff1c4, s.lamps));
    poolMat.opacity = s.lamps * 0.55;

    moonish = s.sunVisible < 0.05 && s.moonVisible > 0.05;
    sunLight.color.setHex(moonish ? 0x9db4ff : s.sunColor);
    const ld = dirOf(moonish ? s.moonAngle : s.sunAngle);
    sunLight.position.set(ld.x * 100, ld.y * 100, ld.z * 100);
  };
  paintSky(skyState(hourNow()));

  let acc = 0;
  const FRONT_Z = 7.3;

  return {
    rackObjects: trolleys,

    update(dt, cam, hasTrolley) {
      const cx = cam.position.x;
      const cz = cam.position.z;

      acc += dt;
      if (clock.lapse || acc > 4) {
        acc = 0;
        paintSky(skyState(hourNow()));
      }

      // 0 inside the shop, 1 on the pavement: the shop keeps its own lighting
      const o = smooth(6.2, 8.8, cz);
      env.hemi.intensity = lerp(env.baseLight, now.hemi, o);
      env.hemi.color.setHex(0xffffff).lerp(tmp.setHex(now.horizon), o * 0.4);
      scene.environmentIntensity = env.baseEnv * lerp(1, Math.max(0.12, now.hemi / 1.4), o);
      sunLight.intensity = (moonish ? 0.35 * now.moonVisible : now.sunIntensity) * o;

      // sliding doors: open when someone who may enter is close
      const near = Math.hypot(cx - DOOR_X, cz - DOOR_Z) < SENSOR && Math.abs(cx - DOOR_X) < SENSOR;
      const want = near && (hasTrolley || cz < 7);
      door = Math.min(1, Math.max(0, door + ((want ? 1 : -1) * dt) / DOOR_SECONDS));
      const e = door * door * (3 - 2 * door);
      leftPanel.position.x = LEFT_CLOSED - SLIDE * e;
      rightPanel.position.x = RIGHT_CLOSED + SLIDE * e;

      sky.position.copy(cam.position);
      clouds.rotation.y += dt * 0.003;
    },

    doorOpen: () => door > 0.85,

    walkable: (x, z) =>
      (z >= FORECOURT.z0 && z <= FORECOURT.z1 && x >= FORECOURT.x0 && x <= FORECOURT.x1) ||
      (z > 6 && z < FORECOURT.z0 && x >= 11.8 && x <= 18.2 && door > 0.85),

    isOutside: (cam) => cam.position.z > FRONT_Z,

    nearRack: (cam, radius = 3.5) => Math.hypot(cam.position.x - RACK.x, cam.position.z - RACK.z) < radius,

    takeTrolley: () => {
      for (let i = trolleys.length - 1; i >= 0; i--) {
        if (trolleys[i].visible) {
          trolleys[i].visible = false;
          break;
        }
      }
    },
  };
}
