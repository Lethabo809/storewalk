// The outside of StoreWalk: pavement, car park, a sky that follows the shopper's real
// clock, sliding glass doors that open by themselves, and a bay of trolleys.
// Store.tsx calls buildOutside() once and update() every frame.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mixHex, skyState, type SkyState } from "./timeOfDay";

// ---- Tuning knobs ----
const FORECOURT = { x0: -4, x1: 34, z0: 7.6, z1: 18.6 }; // where the shopper may walk outside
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

  const skyPhotoTex = new THREE.TextureLoader().load("/textures/sky_day.png");
  skyPhotoTex.colorSpace = THREE.SRGBColorSpace;
  const skyPhotoMat = new THREE.MeshBasicMaterial({
    map: skyPhotoTex, side: THREE.BackSide, transparent: true, opacity: 0,
    fog: false, depthWrite: false, toneMapped: false,
  });
  const skyPhoto = new THREE.Mesh(new THREE.SphereGeometry(235, 48, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), skyPhotoMat);
  skyPhoto.renderOrder = -9;
  skyPhoto.frustumCulled = false;
  sky.add(skyPhoto);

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
  const realAsphalt = new THREE.TextureLoader().load("/textures/asphalt/asphalt.jpg");
  realAsphalt.wrapS = realAsphalt.wrapT = THREE.RepeatWrapping;
  realAsphalt.repeat.set(700 / 3, 700 / 3);
  realAsphalt.colorSpace = THREE.SRGBColorSpace;
  realAsphalt.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshStandardMaterial({ map: realAsphalt, color: 0x777b82, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(15, -0.02, 100);
  scene.add(ground);

  const slabTex = new THREE.TextureLoader().load("/textures/paving_white_1k.jpg");
  slabTex.wrapS = slabTex.wrapT = THREE.RepeatWrapping;
  slabTex.repeat.set(80 / 2, 9.9 / 2);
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

  box(14, 2.2, 3.0, 15, 4.15, 8.9, std(0xe8e6e0, 0.7)); // entrance canopy
  const fasciaMat = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false });
  const fasciaSign = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fasciaMat);
  fasciaSign.scale.set(8, 0.8, 1); // placeholder until the PNG loads
  fasciaSign.position.set(DOOR_X, 4.15, 10.41);
  scene.add(fasciaSign);
  new THREE.TextureLoader().load("/storewalk-sign.png", (tex) => {
    // flood-fill from the edges so only the white OUTSIDE the sign becomes see-through
    const src = tex.image as HTMLImageElement;
    const W = src.width, Hh = src.height;
    const cv = makeCanvas(W, Hh);
    const cg = cv.getContext("2d", { willReadFrequently: true })!;
    cg.drawImage(src, 0, 0);
    const data = cg.getImageData(0, 0, W, Hh);
    const px = data.data;
    const seen = new Uint8Array(W * Hh);
    const stack: number[] = [];
    for (let x = 0; x < W; x++) stack.push(x, (Hh - 1) * W + x);
    for (let y = 0; y < Hh; y++) stack.push(y * W, y * W + W - 1);
    while (stack.length) {
      const p = stack.pop()!;
      if (seen[p]) continue;
      seen[p] = 1;
      const i = p * 4;
      if (px[i] < 238 || px[i + 1] < 238 || px[i + 2] < 238) continue;
      px[i + 3] = 0;
      const x = p % W;
      if (x > 0) stack.push(p - 1);
      if (x < W - 1) stack.push(p + 1);
      if (p >= W) stack.push(p - W);
      if (p < W * (Hh - 1)) stack.push(p + W);
    }
    cg.putImageData(data, 0, 0);
    const ct = new THREE.CanvasTexture(cv);
    ct.colorSpace = THREE.SRGBColorSpace;
    ct.anisotropy = 16;
    const ratio = W / Hh;
    const h = Math.min(2.0, 6 / ratio);
    fasciaSign.scale.set(h * ratio, h, 1);
    fasciaMat.map = ct;
    fasciaMat.alphaTest = 0.4;
    fasciaMat.needsUpdate = true;
  });
  for (const px of [8.3, 21.7]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.05, 10), std(0xcfd4d8, 0.35, 0.7));
    post.position.set(px, 1.525, 10.2);
    scene.add(post);
  }
  const soffitMat = new THREE.MeshBasicMaterial({ color: 0xbfc3c7, toneMapped: false });
  for (let k = 0; k < 5; k++) box(0.3, 0.03, 0.3, 9.5 + k * 2.75, 3.04, 8.9, soffitMat);
  const welcomeMatMat = new THREE.MeshStandardMaterial({ roughness: 0.95, transparent: true });
  const welcomeMat = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), welcomeMatMat);
  welcomeMat.rotation.x = -Math.PI / 2;
  welcomeMat.scale.set(8, 4, 1);
  welcomeMat.position.set(DOOR_X, 0.02, 9.3);
  scene.add(welcomeMat);
  new THREE.TextureLoader().load("/welcome-mat.png", (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 16;
    const img = tex.image as HTMLImageElement;
    welcomeMat.scale.set(8, 8 * (img.height / img.width), 1);
    welcomeMatMat.map = tex;
    welcomeMatMat.needsUpdate = true;
  });
  box(8, 0.02, 0.3, DOOR_X, 0.01, DOOR_Z, std(0xcfd4d8, 0.4, 0.7)); // door threshold
  new GLTFLoader().load("/models/bin.glb", (gltf) => {
    const bin = gltf.scene;
    bin.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const b = new THREE.Box3().setFromObject(o);
        const s = b.getSize(new THREE.Vector3());
        console.log("bin-part", o.name, +s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2), "minY", +b.min.y.toFixed(2));
      }
    });
    const total = new THREE.Box3().setFromObject(bin).getSize(new THREE.Vector3());
    console.log("bin-total", +total.x.toFixed(2), +total.y.toFixed(2), +total.z.toFixed(2));
    bin.rotation.y = Math.PI;
    const TARGET_H = 1.35; // bin height in scene units
    const raw = new THREE.Box3().setFromObject(bin).getSize(new THREE.Vector3());
    bin.scale.setScalar(TARGET_H / raw.y);
    bin.updateMatrixWorld(true);
    const fit = new THREE.Box3().setFromObject(bin);
    const mid = fit.getCenter(new THREE.Vector3());
    bin.position.set(DOOR_X + 7.6 - mid.x, -fit.min.y, 10.3 - mid.z);
    bin.updateMatrixWorld(true);
    const placed = new THREE.Box3().setFromObject(bin);
    const signC = makeCanvas(256, 320);
    const sg = signC.getContext("2d")!;
    sg.fillStyle = "#1f7a3a";
    sg.fillRect(0, 0, 256, 320);
    sg.fillStyle = "#ffffff";
    sg.textAlign = "center";
    sg.textBaseline = "middle";
    sg.font = "170px 'Segoe UI Symbol', 'Noto Sans Symbols 2', Arial, sans-serif";
    sg.fillText("\u267B\uFE0E", 128, 120);
    sg.font = "bold 44px Arial, sans-serif";
    sg.fillText("RECYCLE", 128, 270);
    const signTex = new THREE.CanvasTexture(signC);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.42),
      new THREE.MeshBasicMaterial({ map: signTex }),
    );
    sign.position.set((placed.min.x + placed.max.x) / 2, placed.min.y + TARGET_H * 0.33, placed.max.z + 0.01);
    scene.add(sign);
    scene.add(bin);
  });


  // =============== SLIDING DOORS ===============
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xcfe9ff, roughness: 0.05, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false,
  });
  const alu = std(0xcfd4d8, 0.35, 0.7);
  const brushed = std(0xb9c0c6, 0.3, 0.85);
  const doorStreakC = makeCanvas(256, 256);
  {
    const g = doorStreakC.getContext("2d")!;
    g.fillStyle = "rgba(255,255,255,0.16)";
    g.beginPath();
    g.moveTo(90, 0); g.lineTo(150, 0); g.lineTo(40, 256); g.lineTo(-20, 256);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.09)";
    g.beginPath();
    g.moveTo(190, 0); g.lineTo(215, 0); g.lineTo(105, 256); g.lineTo(80, 256);
    g.closePath();
    g.fill();
  }
  const doorStreakTex = new THREE.CanvasTexture(doorStreakC);
  doorStreakTex.colorSpace = THREE.SRGBColorSpace;
  const doorStreakMat = new THREE.MeshBasicMaterial({
    map: doorStreakTex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
  const makePanel = (inner: 1 | -1) => {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W, 2.7), glassMat);
    glass.renderOrder = 5;
    g.add(glass);
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W, 2.7), doorStreakMat);
    streak.position.z = 0.012;
    streak.renderOrder = 6;
    g.add(streak);
    box(PANEL_W, 0.3, 0.09, 0, -1.2, 0, brushed, g); // kick plate
    box(PANEL_W, 0.16, 0.09, 0, 1.27, 0, brushed, g); // top rail
    box(0.12, 2.7, 0.09, -PANEL_W / 2 + 0.06, 0, 0, brushed, g);
    box(0.12, 2.7, 0.09, PANEL_W / 2 - 0.06, 0, 0, brushed, g);
    const barX = inner * (PANEL_W / 2 - 0.24);
    for (const fz of [0.085, -0.085]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 10), brushed);
      bar.position.set(barX, -0.05, fz);
      g.add(bar);
      for (const sy of [-0.5, 0.4]) box(0.03, 0.03, 0.06, barX, sy, fz > 0 ? 0.055 : -0.055, brushed, g);
    }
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
  box(8.5, 0.32, 0.2, DOOR_X, 2.86, 7.22, brushed); // track housing above the doors
  for (const sx of [-4.25, 4.25]) box(0.14, 2.75, 0.16, DOOR_X + sx, 1.375, 7.2, brushed);
  let door = 0; // 0 = closed, 1 = fully open

  // =============== ENTRANCE BUILDING: brick base, shopfront windows, trim, lights ===============
  const darkTrim = std(0x2a2d31, 0.6);

  // brick base along the front wall (both sides of the doors)
  const brickC = makeCanvas(1024, 512);
  const brickB = makeCanvas(1024, 512);
  {
    const g = brickC.getContext("2d")!;
    const h = brickB.getContext("2d")!;
    g.fillStyle = "#b9b2a5";
    g.fillRect(0, 0, 1024, 512);
    h.fillStyle = "#000";
    h.fillRect(0, 0, 1024, 512);
    const palette = ["#8c5a45", "#9a6450", "#7d4f3e", "#a46d56", "#865543", "#6e4636"];
    for (let r = 0; r < 8; r++) {
      const off = r % 2 ? 64 : 0;
      for (let b = -1; b < 9; b++) {
        const x = b * 128 + off + 4;
        const y = r * 64 + 4;
        g.fillStyle = palette[Math.floor(rnd(r * 17 + b + 3) * palette.length)];
        g.fillRect(x, y, 120, 56);
        const v = 170 + Math.floor(rnd(r * 31 + b + 9) * 60);
        h.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
        h.fillRect(x, y, 120, 56);
        for (let k = 0; k < 40; k++) {
          const sx = x + rnd(r * 101 + b * 13 + k) * 120;
          const sy = y + rnd(r * 57 + b * 29 + k + 5) * 56;
          const d = rnd(k + b + r * 7) > 0.5;
          g.fillStyle = d ? "rgba(40,20,10,0.25)" : "rgba(220,170,140,0.18)";
          g.fillRect(sx, sy, 3, 3);
          h.fillStyle = d ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.2)";
          h.fillRect(sx, sy, 3, 3);
        }
      }
    }
  }
  const brickTex = new THREE.CanvasTexture(brickC);
  brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping;
  brickTex.repeat.set(16 / 1.8, 1.0 / 0.6);
  brickTex.colorSpace = THREE.SRGBColorSpace;
  brickTex.anisotropy = 8;
  const brickBump = new THREE.CanvasTexture(brickB);
  brickBump.wrapS = brickBump.wrapT = THREE.RepeatWrapping;
  brickBump.repeat.copy(brickTex.repeat);
  brickBump.anisotropy = 8;
  const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, bumpMap: brickBump, bumpScale: 2, roughness: 0.95 });
  for (const cx of [3, 27]) {
    const base = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.0), brickMat);
    base.position.set(cx, 0.5, 7.12);
    scene.add(base);
    box(16, 0.08, 0.1, cx, 1.04, 7.15, darkTrim); // cap rail on top of the bricks
  }

  // shopfront windows: tinted glass, thin frames, frosted vinyl band, a glimpse of the lit shop
  const interiorC = makeCanvas(256, 128);
  {
    const g = interiorC.getContext("2d")!;
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, "#eaf6fd");
    gr.addColorStop(0.55, "#c4e0f0");
    gr.addColorStop(1, "#9fc6dc");
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = "rgba(255,255,255,0.5)";
    for (const [cx, cy, r] of [[50, 30, 22], [78, 24, 28], [110, 32, 20], [190, 40, 24], [218, 34, 18]]) {
      g.beginPath();
      g.ellipse(cx, cy, r * 1.6, r * 0.6, 0, 0, Math.PI * 2);
      g.fill();
    }
    const hz = g.createLinearGradient(0, 80, 0, 128);
    hz.addColorStop(0, "rgba(120,150,120,0)");
    hz.addColorStop(1, "rgba(120,150,120,0.35)");
    g.fillStyle = hz;
    g.fillRect(0, 80, 256, 48);
  }
  const interiorTex = new THREE.CanvasTexture(interiorC);
  interiorTex.colorSpace = THREE.SRGBColorSpace;
  const interiorMat = new THREE.MeshBasicMaterial({ map: interiorTex, toneMapped: false });

  const streakC = makeCanvas(256, 128);
  {
    const g = streakC.getContext("2d")!;
    g.fillStyle = "rgba(255,255,255,0.34)";
    g.beginPath();
    g.moveTo(60, 0); g.lineTo(120, 0); g.lineTo(60, 128); g.lineTo(0, 128);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.22)";
    g.beginPath();
    g.moveTo(150, 0); g.lineTo(175, 0); g.lineTo(115, 128); g.lineTo(90, 128);
    g.closePath();
    g.fill();
  }
  const streakTex = new THREE.CanvasTexture(streakC);
  streakTex.colorSpace = THREE.SRGBColorSpace;
  const streakMat = new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, depthWrite: false, toneMapped: false });

  const vinylC = makeCanvas(1024, 64);
  {
    const g = vinylC.getContext("2d")!;
    g.fillStyle = "rgba(238,246,242,0.62)";
    g.fillRect(0, 0, 1024, 64);
    g.fillStyle = "#1b5e20";
    g.font = "bold 36px Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (let x = 128; x < 1024; x += 256) g.fillText("STOREWALK", x, 33);
    g.fillStyle = "rgba(27,94,32,0.55)";
    g.fillRect(0, 0, 1024, 4);
    g.fillRect(0, 60, 1024, 4);
  }
  const vinylTex = new THREE.CanvasTexture(vinylC);
  vinylTex.colorSpace = THREE.SRGBColorSpace;
  vinylTex.anisotropy = 8;
  const vinylMat = new THREE.MeshBasicMaterial({ map: vinylTex, transparent: true, depthWrite: false, toneMapped: false });
  const shopGlass = new THREE.MeshPhysicalMaterial({
    color: 0xbcd4e0, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.22, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.5, depthWrite: false,
  });
  const stoneSill = std(0xcfcfcf, 0.8);

  const winBackC = makeCanvas(512, 256);
  {
    const g = winBackC.getContext("2d")!;
    const bg = g.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, "#c4ced3");
    bg.addColorStop(0.72, "#e6ecef");
    bg.addColorStop(0.72, "#b9bec1");
    bg.addColorStop(1, "#d3d7d9");
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = "#ffffff";
    for (let x = 20; x < 512; x += 110) g.fillRect(x, 8, 70, 6);
    const cols = ["#c9645a", "#4f8fb8", "#d1b04f", "#58ad6e", "#9a72b8"];
    for (let row = 0; row < 3; row++) {
      const y = 50 + row * 48;
      g.fillStyle = "#8a9298";
      g.fillRect(0, y + 36, 512, 5);
      for (let x = 0; x < 512; x += 14) {
        g.fillStyle = cols[Math.floor(rnd(row * 97 + x) * cols.length)];
        g.globalAlpha = 0.85;
        g.fillRect(x + 1, y + 8 + rnd(x + row) * 8, 11, 28 - rnd(x + row) * 8);
      }
      g.globalAlpha = 1;
    }
  }
  const winBackTex = new THREE.CanvasTexture(winBackC);
  winBackTex.colorSpace = THREE.SRGBColorSpace;
  const winBackMat = new THREE.MeshBasicMaterial({ map: winBackTex, color: 0xffffff });

  const skyRefC = makeCanvas(256, 256);
  {
    const g = skyRefC.getContext("2d")!;
    const sg = g.createLinearGradient(0, 0, 0, 256);
    sg.addColorStop(0, "rgba(170,205,240,0.7)");
    sg.addColorStop(0.55, "rgba(215,232,248,0.28)");
    sg.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = sg;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "rgba(255,255,255,0.35)";
    for (const [cx, cy, rx] of [[70, 40, 55], [175, 70, 45], [120, 20, 40]]) {
      g.beginPath();
      g.ellipse(cx, cy, rx, 16, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  const skyRefTex = new THREE.CanvasTexture(skyRefC);
  skyRefTex.colorSpace = THREE.SRGBColorSpace;
  const skyRefMat = new THREE.MeshBasicMaterial({ map: skyRefTex, transparent: true, depthWrite: false, toneMapped: false });

  const makeShopWindow = (cx: number) => {
    const WW = 3.8, WH = 1.6, WY = 1.9;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(WW, WH), glassMat);
    glass.position.set(cx, WY, 7.13);
    glass.renderOrder = 4;
    scene.add(glass);
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(WW, WH), doorStreakMat);
    streak.position.set(cx, WY, 7.135);
    streak.renderOrder = 5;
    scene.add(streak);
    const band = new THREE.Mesh(new THREE.PlaneGeometry(WW, 0.24), vinylMat);
    band.position.set(cx, WY - 0.05, 7.14);
    band.renderOrder = 6;
    box(WW + 0.16, 0.08, 0.1, cx, WY + WH / 2 + 0.04, 7.17, darkTrim);
    box(WW + 0.16, 0.08, 0.1, cx, WY - WH / 2 - 0.04, 7.17, darkTrim);
    box(0.08, WH + 0.16, 0.1, cx - WW / 2 - 0.04, WY, 7.17, darkTrim);
    box(0.08, WH + 0.16, 0.1, cx + WW / 2 + 0.04, WY, 7.17, darkTrim);
    box(0.06, WH, 0.08, cx, WY, 7.165, darkTrim);
    box(WW, 0.05, 0.05, cx, WY + WH / 2 - 0.025, 7.115, darkTrim);
    box(WW, 0.05, 0.05, cx, WY - WH / 2 + 0.025, 7.115, darkTrim);
    box(0.05, WH, 0.05, cx - WW / 2 + 0.025, WY, 7.115, darkTrim);
    box(0.05, WH, 0.05, cx + WW / 2 - 0.025, WY, 7.115, darkTrim);
    box(WW + 0.4, 0.07, 0.3, cx, WY - WH / 2 - 0.12, 7.24, stoneSill); // stone sill
  };
  makeShopWindow(0.5);
  makeShopWindow(5.5);
  makeShopWindow(24.5);
  makeShopWindow(29.5);

  const openC = makeCanvas(2048, 110);
  {
    const g = openC.getContext("2d")!;
    g.fillStyle = "#020503";
    g.fillRect(0, 0, 2048, 110);
    g.fillStyle = "#22ff55";
    g.shadowColor = "#22ff55";
    g.shadowBlur = 12;
    g.font = "bold 84px monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (let k = 0; k < 8; k++) g.fillText("OPEN", k * 256 + 128, 58);
    g.shadowBlur = 0;
    g.fillStyle = "rgba(0,0,0,0.6)";
    for (let x = 0; x < 2048; x += 4) g.fillRect(x, 0, 1, 110);
    for (let y = 0; y < 110; y += 4) g.fillRect(0, y, 2048, 1);
  }
  const openTex = new THREE.CanvasTexture(openC);
  openTex.colorSpace = THREE.SRGBColorSpace;
  openTex.wrapS = THREE.RepeatWrapping;
  openTex.repeat.x = 0.5;
  openTex.magFilter = THREE.NearestFilter;
  box(3.2, 0.42, 0.1, DOOR_X, 2.86, 7.38, std(0x050505, 0.6));
  const openSign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.32), new THREE.MeshBasicMaterial({ map: openTex, toneMapped: false }));
  openSign.position.set(DOOR_X, 2.86, 7.435);
  scene.add(openSign);

  // canopy trim: dark top ledge and a green lip under the sign
  box(14.3, 0.14, 3.2, 15, 5.32, 8.9, darkTrim);
  box(14.1, 0.16, 0.1, 15, 3.0, 10.45, green);

  // lamps above the banner, with a light wash that gets stronger at night
  const washC = makeCanvas(4, 64);
  {
    const g = washC.getContext("2d")!;
    const gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, "rgba(255,240,200,0.9)");
    gr.addColorStop(1, "rgba(255,240,200,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 64);
  }
  const bannerWash = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(washC), transparent: true, opacity: 0.15,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 1.4), bannerWash);
  wash.position.set(DOOR_X, 4.55, 10.43);
  scene.add(wash);
  const lampBulb = new THREE.MeshBasicMaterial({ color: 0xfff1c4, toneMapped: false });
  for (const lx of [12.5, 15, 17.5]) {
    box(0.3, 0.1, 0.2, lx, 5.3, 10.62, darkTrim);
    box(0.04, 0.04, 0.25, lx, 5.32, 10.5, darkTrim);
    box(0.18, 0.03, 0.12, lx, 5.24, 10.62, lampBulb);
  }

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
  const PER_ROW = 10, ROWS = 4, ROW_GAP = 0.8;
  const HANDLE_FLIP = false; // set true if the handles point the wrong way
  for (let i = 0; i < PER_ROW; i++) {
    const t = makeTrolley(); // stand-in until the real model loads
    t.position.set(RACK.x - (PER_ROW - 1 - i) * 0.3, 0, RACK.z);
    scene.add(t);
    trolleys.push(t);
  }
  for (let r = 0; r < ROWS; r++) {
    for (const dz of [-0.32, 0.32]) box(3.8, 0.04, 0.06, RACK.x - 1.4, 0.03, RACK.z + r * ROW_GAP + dz, steel);
  }
  new GLTFLoader().load("/models/trolley2.glb", (gltf) => {
    const model = gltf.scene;
    const unit = new THREE.Group();
    unit.add(model);
    let bb = new THREE.Box3().setFromObject(unit);
    const size = bb.getSize(new THREE.Vector3());
    if (size.z > size.x) model.rotation.y = Math.PI / 2;
    if (HANDLE_FLIP) model.rotation.y += Math.PI;
    unit.updateMatrixWorld(true);
    bb = new THREE.Box3().setFromObject(unit);
    const c = bb.getCenter(new THREE.Vector3());
    model.position.set(-c.x, -bb.min.y, -c.z);
    const sc = 1.0 / (bb.max.y - bb.min.y);
    unit.scale.setScalar(sc);
    const pitch = (bb.max.x - bb.min.x) * sc * 0.28;
    trolleys.forEach((t, i) => {
      t.clear();
      t.add(unit.clone(true));
      t.position.x = RACK.x - (PER_ROW - 1 - i) * pitch;
    });
    for (let r = 1; r < ROWS; r++) {
      for (let i = 0; i < PER_ROW; i++) {
        const t = new THREE.Group();
        t.add(unit.clone(true));
        t.position.set(RACK.x - (PER_ROW - 1 - i) * pitch, 0, RACK.z + r * ROW_GAP);
        scene.add(t);
      }
    }
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 8), steel);
  pole.position.set(RACK.x + 1.5, 1.15, RACK.z);
  scene.add(pole);
  const tsMat = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false });
  const trolleySign = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), tsMat);
  trolleySign.scale.set(2.7, 0.9, 1);
  trolleySign.position.set(RACK.x + 1.5, 2.5, RACK.z + 0.07);
  scene.add(trolleySign);
  new THREE.TextureLoader().load("/trolley-sign.png", (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const img = tex.image as HTMLImageElement;
    trolleySign.scale.set(2.7, 2.7 * (img.height / img.width), 1);
    tsMat.map = tex;
    tsMat.needsUpdate = true;
  });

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

  // =============== TREES AND SKYLINE ===============
  const potMat = std(0x6d6f73, 0.8);
  const trunkMat = std(0x5d4037, 0.9);
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x2e6b34 });
  const leafMats = [0x2e6b34, 0x3a7d3e, 0x24592b].map((c) => new THREE.MeshLambertMaterial({ color: c }));
  new GLTFLoader().load("/models/potted_plant.glb", (gltf) => {
    const spots: [number, number][] = [[2.5, 8.6], [27.5, 8.6], [-2.5, 12], [32.5, 12], [DOOR_X - 5.2, 8.2], [DOOR_X + 5.2, 8.2]];
    spots.forEach(([tx, tz], k) => {
      const plant = gltf.scene.clone(true);
      plant.scale.setScalar(2.2);
      plant.position.set(tx, 0, tz);
      plant.rotation.y = k * 1.7;
      scene.add(plant);
    });
  });
  const cityMat = new THREE.MeshLambertMaterial({ color: 0x8f9bab });
  const facadeLoader = new THREE.TextureLoader();
  const facades = ["facade_a", "facade_b", "facade_c"].map((n) => {
    const t = facadeLoader.load(`/textures/city/${n}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  });
  const cityRoofMat = new THREE.MeshLambertMaterial({ color: 0x9aa0a8 });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rnd(i) * 0.2;
    const r = 130 + rnd(i + 3) * 40;
    const w = 10 + rnd(i + 5) * 14;
    const h = 10 + rnd(i + 7) * 35;
    const tile = 10 + rnd(i + 17) * 8; // metres covered by one texture tile, so window size varies
    const wt = facades[i % facades.length].clone();
    wt.needsUpdate = true;
    wt.repeat.set((rnd(i + 23) > 0.5 ? 1 : -1) * Math.max(1, Math.round(w / tile)), Math.max(1, Math.round(h / tile)));
    wt.offset.set(rnd(i + 29), 0);
    const tint = new THREE.Color().setHSL(0.55 + (rnd(i + 31) - 0.5) * 0.12, 0.12 * rnd(i + 37), 0.78 + rnd(i + 41) * 0.2);
    const wall = new THREE.MeshLambertMaterial({ color: tint, map: wt });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), [wall, wall, cityRoofMat, cityRoofMat, wall, wall]);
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
    const ph = Math.min(1, Math.max(0, (Math.min(1, Math.max(0, s.hemi / 1.2)) - 0.5) / 0.4));
    const hz = mixHex(s.horizon, 0xdbe8f2, ph);
    const g = domeCanvas.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, css(s.top));
    grad.addColorStop(0.12, css(s.top));
    grad.addColorStop(0.42, css(mixHex(hz, s.top, 0.3)));
    grad.addColorStop(0.5, css(hz));
    grad.addColorStop(1, css(hz));
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 256);
    domeTex.needsUpdate = true;

    background.setHex(hz);
    fog.color.setHex(hz);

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
    const photo = Math.min(1, Math.max(0, (dayness - 0.5) / 0.4));
    skyPhotoMat.opacity = photo;
    cloudMat.opacity *= 1 - photo;
    (sun.material as THREE.SpriteMaterial).opacity = s.sunVisible * (1 - photo);
    sun.visible = s.sunVisible * (1 - photo) > 0.01;

    bulbMat.color.setHex(mixHex(0x8a8f95, 0xfff1c4, s.lamps));
    soffitMat.color.setHex(mixHex(0xbfc3c7, 0xfff1c4, s.lamps));
    poolMat.opacity = s.lamps * 0.55;
    bannerWash.opacity = 0.12 + s.lamps * 0.5;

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
      openTex.offset.x = (openTex.offset.x + dt * 0.12) % 1;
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

    nearRack: (cam, radius = 1.5) => Math.hypot(cam.position.x - RACK.x, cam.position.z - RACK.z) < radius,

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
