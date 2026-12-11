import { setTileFront } from "./layout";
import * as THREE from "three";
import { PRODUCTS } from "@/data/storeData";

export type UnitBox = { cx: number; cz: number; w: number; d: number; h: number; kind: "case" | "rack" };
export type AmbienceOpts = {
  startX: number;
  endX: number;
  wallRightX: number;
  backWallZ: number;
  offWall: number;
  deepest: number;
  units: UnitBox[];
};

const CEILING_Y = 3.2;
const BOARD_W = 5.5;
const BOARD_H = 0.95;
const FRAME = 0.09;
const SIGN_Y = 2.5;
const WARM = 0xffd29a;

const LIGHT_GAIN = 1;
const REAL_LIGHTS = true;
const FLOOR_PATCH = true;

function seeded(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return { c, g: c.getContext("2d")! };
}

function tex(c: HTMLCanvasElement, aniso = 8) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

let glowTex: THREE.CanvasTexture | null = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const { c, g } = canvas(256, 256);
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, "rgba(255,214,150,1)");
  r.addColorStop(0.35, "rgba(255,190,110,0.35)");
  r.addColorStop(1, "rgba(255,170,80,0)");
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

let beamTex: THREE.CanvasTexture | null = null;
function beamTexture() {
  if (beamTex) return beamTex;
  const { c, g } = canvas(8, 128);
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, "#ffffff");
  gr.addColorStop(1, "#000000");
  g.fillStyle = gr; g.fillRect(0, 0, 8, 128);
  beamTex = new THREE.CanvasTexture(c);
  return beamTex;
}

function spaced(g: CanvasRenderingContext2D, text: string, cx: number, y: number, size: number, gap: number, color: string) {
  g.font = `bold ${size}px Georgia, "Times New Roman", serif`;
  g.textAlign = "left";
  g.textBaseline = "middle";
  const widths = Array.from(text).map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1);
  let x = cx - total / 2;
  g.fillStyle = "rgba(20,8,0,0.45)";
  Array.from(text).forEach((ch, i) => { g.fillText(ch, x + i * 0 + 3, y + 4); x += widths[i] + gap; });
  x = cx - total / 2;
  g.fillStyle = color;
  Array.from(text).forEach((ch, i) => { g.fillText(ch, x, y); x += widths[i] + gap; });
}

function wheat(g: CanvasRenderingContext2D, x: number, y: number, s: number, tilt: number) {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.scale(s, s);
  g.strokeStyle = "#6b4420"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, 55); g.lineTo(0, -45); g.stroke();
  g.fillStyle = "#fff1d6"; g.strokeStyle = "rgba(90,50,20,0.6)"; g.lineWidth = 1.5;
  for (let k = 0; k < 6; k++) {
    const yy = -40 + k * 14;
    for (const sd of [-1, 1]) {
      g.beginPath(); g.ellipse(sd * 8, yy, 5.5, 13, sd * 0.55, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  }
  g.beginPath(); g.ellipse(0, -58, 5.5, 13, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.restore();
}

function signTexture() {
  const W = 2048, H = Math.round((W * BOARD_H) / BOARD_W);
  const { c, g } = canvas(W, H);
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
  g.strokeStyle = "rgba(60,30,10,0.7)"; g.lineWidth = 10; g.strokeRect(18, 18, W - 36, H - 36);
  g.strokeStyle = "rgba(255,235,200,0.55)"; g.lineWidth = 4; g.strokeRect(34, 34, W - 68, H - 68);
  for (const [nx, ny] of [[56, 56], [W - 56, 56], [56, H - 56], [W - 56, H - 56]]) {
    g.fillStyle = "#3a2411"; g.beginPath(); g.arc(nx, ny, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,230,190,0.5)"; g.beginPath(); g.arc(nx - 2, ny - 2, 3, 0, Math.PI * 2); g.fill();
  }

  const fs = Math.round(H * 0.56);
  g.font = `bold ${fs}px Georgia, "Times New Roman", serif`;
  g.textAlign = "center"; g.textBaseline = "middle";
  const ty = H * 0.42;
  g.fillStyle = "rgba(20,8,0,0.5)"; g.fillText("BAKERY", W / 2 + 16, ty + 22);
  for (let i = 10; i >= 1; i--) {
    g.fillStyle = i > 5 ? "#a9814b" : "#c29a5f";
    g.fillText("BAKERY", W / 2 + i * 0.7, ty + i);
  }
  const grad = g.createLinearGradient(0, ty - fs / 2, 0, ty + fs / 2);
  grad.addColorStop(0, "#fffaf0"); grad.addColorStop(1, "#f2d9a8");
  g.fillStyle = grad; g.fillText("BAKERY", W / 2, ty);
  g.lineWidth = 3; g.strokeStyle = "rgba(90,50,20,0.55)"; g.strokeText("BAKERY", W / 2, ty);

  spaced(g, "FRESH BAKED DAILY", W / 2, H * 0.86, Math.round(H * 0.1), 12, "#fff1d6");

  const s = H / 150;
  wheat(g, W * 0.15, H * 0.47, s, -0.22);
  wheat(g, W * 0.85, H * 0.47, s, 0.22);
  return tex(c);
}

function woodSign(scene: THREE.Scene, x: number, z: number) {
  const outerW = BOARD_W + FRAME * 2;
  const outerH = BOARD_H + FRAME * 2;
  const grp = new THREE.Group();
  grp.position.set(x, SIGN_Y, z);
  scene.add(grp);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x4a2a12, roughness: 0.6 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a4f2a, roughness: 0.75 });
  const face = new THREE.MeshStandardMaterial({
    map: signTexture(), roughness: 0.7,
    emissive: new THREE.Color(0xffffff), emissiveMap: null, emissiveIntensity: 0.3,
  });
  face.emissiveMap = face.map;

  const board = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W, BOARD_H, 0.1), [wood, wood, wood, wood, face, wood]);
  grp.add(board);

  const bar = (w: number, h: number, px: number, py: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), frameMat);
    m.position.set(px, py, 0);
    grp.add(m);
  };
  bar(outerW, FRAME, 0, BOARD_H / 2 + FRAME / 2);
  bar(outerW, FRAME, 0, -(BOARD_H / 2 + FRAME / 2));
  bar(FRAME, BOARD_H, -(BOARD_W / 2 + FRAME / 2), 0);
  bar(FRAME, BOARD_H, BOARD_W / 2 + FRAME / 2, 0);

  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(BOARD_W * 0.9, 0.02, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xffe3b0 })
  );
  strip.position.set(0, -outerH / 2 - 0.012, 0.04);
  grp.add(strip);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(outerW * 1.35, outerH * 2.6),
    new THREE.MeshBasicMaterial({
      map: glowTexture(), color: 0xffc27a, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  glow.position.set(0, 0, -0.12);
  glow.renderOrder = 2;
  grp.add(glow);

  const top = outerH / 2;
  const wireLen = CEILING_Y - (SIGN_Y + top);
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.3 });
  for (const dx of [-BOARD_W * 0.4, BOARD_W * 0.4]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, wireLen), wireMat);
    w.position.set(dx, top + wireLen / 2, 0);
    grp.add(w);
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 8, 14), wireMat);
    eye.position.set(dx, top + 0.01, 0);
    grp.add(eye);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16), wireMat);
    plate.position.set(dx, CEILING_Y - SIGN_Y - 0.01, 0);
    grp.add(plate);
  }

  if (REAL_LIGHTS) {
    const l = new THREE.PointLight(WARM, 4 * LIGHT_GAIN, 9, 1.5);
    l.position.set(x, SIGN_Y - 0.2, z + 1.4);
    scene.add(l);
  }
}

function pendant(scene: THREE.Scene, x: number, y: number, z: number, real: boolean) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const prof = [
    new THREE.Vector2(0.015, 0.26),
    new THREE.Vector2(0.05, 0.245),
    new THREE.Vector2(0.13, 0.2),
    new THREE.Vector2(0.2, 0.12),
    new THREE.Vector2(0.235, 0.0),
  ];
  const shade = new THREE.Mesh(
    new THREE.LatheGeometry(prof, 28),
    new THREE.MeshStandardMaterial({
      color: 0xb87333, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide,
      emissive: new THREE.Color(0x442200), emissiveIntensity: 0.6,
    })
  );
  g.add(shade);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe6b8 }));
  bulb.position.y = 0.09;
  g.add(bulb);

  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(), color: 0xffc27a, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  sprite.scale.set(1.1, 1.1, 1);
  sprite.position.y = 0.0;
  g.add(sprite);

  const len = CEILING_Y - (y + 0.26);
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.006, len),
    new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.6 })
  );
  cord.position.y = 0.26 + len / 2;
  g.add(cord);
  const canopy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 0.03, 16),
    new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.6, roughness: 0.4 })
  );
  canopy.position.y = CEILING_Y - y - 0.015;
  g.add(canopy);

  if (real) {
    const l = new THREE.PointLight(WARM, 3.2 * LIGHT_GAIN, 6.5, 1.6);
    l.position.set(0, -0.05, 0);
    g.add(l);
  }
  scene.add(g);
}

function trackSpot(scene: THREE.Scene, from: THREE.Vector3, to: THREE.Vector3) {
  const dir = to.clone().sub(from);
  const len = dir.length();
  dir.normalize();
  const gp = new THREE.Group();
  gp.position.copy(from);
  gp.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.05, 0.14, 16),
    new THREE.MeshStandardMaterial({ color: 0x1e1e1e, metalness: 0.5, roughness: 0.4 })
  );
  body.position.y = -0.07;
  gp.add(body);

  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.038, 16), new THREE.MeshBasicMaterial({ color: 0xfff0d0 }));
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -0.141;
  gp.add(lens);

  const coneH = Math.max(0.5, len - 0.14);
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(Math.tan(0.3) * coneH, coneH, 28, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffd9a0, alphaMap: beamTexture(), transparent: true, opacity: 0.16,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    })
  );
  beam.position.y = -0.14 - coneH / 2;
  gp.add(beam);
  scene.add(gp);
}

function chalkTexture() {
  const W = 1024, H = 768;
  const { c, g } = canvas(W, H);
  const rnd = seeded(33);
  g.fillStyle = "#1d2824"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(255,255,255,${0.01 + rnd() * 0.02})`;
    g.beginPath(); g.ellipse(rnd() * W, rnd() * H, 30 + rnd() * 120, 10 + rnd() * 40, rnd() * 3, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = "#f4f1e6";
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.font = 'italic bold 70px Georgia, "Times New Roman", serif';
  g.fillText("Today’s Bakes", W / 2, 100);
  g.strokeStyle = "rgba(244,241,230,0.8)"; g.lineWidth = 3;
  g.beginPath();
  for (let x = 150; x <= W - 150; x += 10) {
    const y = 122 + Math.sin(x / 18) * 3;
    if (x === 150) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();

  const items = PRODUCTS.filter((p) => p.id.startsWith("bk"));
  const step = Math.min(58, (H - 190) / Math.max(1, items.length));
  g.font = `${Math.round(step * 0.62)}px "Comic Sans MS", "Segoe Print", cursive`;
  items.forEach((p, i) => {
    const y = 185 + i * step;
    g.textAlign = "left";
    g.fillText(p.name, 70, y);
    const nw = g.measureText(p.name).width;
    const price = "R" + (p.priceCents / 100).toFixed(2);
    g.textAlign = "right";
    g.fillText(price, W - 70, y);
    const pw = g.measureText(price).width;
    g.fillStyle = "rgba(244,241,230,0.55)";
    for (let dx = 70 + nw + 16; dx < W - 70 - pw - 16; dx += 12) {
      g.beginPath(); g.arc(dx, y - 6, 1.6, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = "#f4f1e6";
  });
  return tex(c);
}

function chalkboard(scene: THREE.Scene, x: number, y: number, z: number, w: number) {
  const h = w * 0.75;
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  const t = chalkTexture();
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map: t, roughness: 0.9,
      emissive: new THREE.Color(0xffffff), emissiveMap: t, emissiveIntensity: 0.35,
    })
  );
  grp.add(board);
  const fm = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.65 });
  const f = 0.05;
  const bar = (bw: number, bh: number, px: number, py: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.05), fm);
    m.position.set(px, py, 0.012);
    grp.add(m);
  };
  bar(w + f * 2, f, 0, h / 2 + f / 2);
  bar(w + f * 2, f, 0, -h / 2 - f / 2);
  bar(f, h, -w / 2 - f / 2, 0);
  bar(f, h, w / 2 + f / 2, 0);

  const lampBar = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.5, 0.03, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.8, roughness: 0.3 })
  );
  lampBar.position.set(0, h / 2 + 0.09, 0.07);
  grp.add(lampBar);
  const lampGlow = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.46, 0.012, 0.05),
    new THREE.MeshBasicMaterial({ color: 0xffe3b0 })
  );
  lampGlow.position.set(0, h / 2 + 0.07, 0.07);
  grp.add(lampGlow);
  scene.add(grp);
}

function wickerTexture() {
  const { c, g } = canvas(128, 128);
  g.fillStyle = "#6b4520"; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    for (let x = -32; x < 128; x += 32) {
      const off = (y / 16) % 2 ? 16 : 0;
      g.fillStyle = ((x + 32) / 32) % 2 ? "#b5834a" : "#8a5c2b";
      g.fillRect(x + off, y + 1, 30, 14);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 2);
  return t;
}

function baguetteTexture() {
  const { c, g } = canvas(128, 256);
  const gr = g.createLinearGradient(0, 0, 128, 0);
  gr.addColorStop(0, "#9b5f22"); gr.addColorStop(0.5, "#d89a48"); gr.addColorStop(1, "#9b5f22");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 6; i++) {
    g.save();
    g.translate(64, 24 + i * 40);
    g.rotate(-0.9);
    g.fillStyle = "#f0cf8a";
    g.beginPath(); g.ellipse(0, 0, 6, 24, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  const rnd = seeded(9);
  for (let i = 0; i < 160; i++) {
    g.fillStyle = "rgba(255,245,225,0.25)";
    g.fillRect(rnd() * 128, rnd() * 256, 2, 2);
  }
  return tex(c, 4);
}

function breadBasket(scene: THREE.Scene, x: number, z: number) {
  const grp = new THREE.Group();
  grp.position.set(x, 0.012, z);
  grp.scale.setScalar(0.9);
  const wick = new THREE.MeshStandardMaterial({ map: wickerTexture(), roughness: 0.9, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.23, 0.4, 28, 1, true), wick);
  body.position.y = 0.2;
  grp.add(body);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.23, 24), wick);
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.01;
  grp.add(bottom);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.018, 8, 28), new THREE.MeshStandardMaterial({ color: 0x8a5c2b, roughness: 0.8 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.4;
  grp.add(rim);

  const bagMat = new THREE.MeshStandardMaterial({ map: baguetteTexture(), roughness: 0.8 });
  const rnd = seeded(14);
  const count = 7;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rnd() * 0.3;
    const lean = 0.18 + rnd() * 0.15;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(a) * 0.09, 0.08, Math.sin(a) * 0.09);
    pivot.rotation.set(Math.sin(a) * lean, 0, -Math.cos(a) * lean);
    const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.55, 6, 14), bagMat);
    bag.position.y = 0.32;
    bag.rotation.y = rnd() * Math.PI * 2;
    pivot.add(bag);
    grp.add(pivot);
  }
  scene.add(grp);
}

function parquetTexture() {
  const S = 1024;
  const { c, g } = canvas(S, S);
  const rnd = seeded(11);
  g.fillStyle = "#4a2e16"; g.fillRect(0, 0, S, S);
  const rows = 8, rh = S / rows;
  const tones = ["#b98a55", "#a97a47", "#c39461", "#b0814d", "#9f7240"];
  for (let r = 0; r < rows; r++) {
    let x = -rnd() * 300;
    while (x < S) {
      const len = 260 + rnd() * 260;
      g.fillStyle = tones[Math.floor(rnd() * tones.length)];
      g.fillRect(x + 1.5, r * rh + 1.5, len - 3, rh - 3);
      for (let k = 0; k < 7; k++) {
        g.strokeStyle = `rgba(70,40,15,${0.05 + rnd() * 0.08})`;
        g.lineWidth = 1;
        const y = r * rh + 10 + rnd() * (rh - 20);
        g.beginPath(); g.moveTo(x + 4, y); g.lineTo(x + len - 4, y + (rnd() - 0.5) * 6); g.stroke();
      }
      x += len;
    }
  }
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function floorPatch(scene: THREE.Scene, x0: number, x1: number, z0: number, z1: number) {
  const len = x1 - x0, dep = z1 - z0;
  const t = parquetTexture();
  t.repeat.set(len / 2, dep / 2);
  const mat = new THREE.MeshStandardMaterial({
    map: t, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(len, dep), mat);
  p.rotation.x = -Math.PI / 2;
  p.position.set((x0 + x1) / 2, 0.01, (z0 + z1) / 2);
  scene.add(p);

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b2312, roughness: 0.6 });
  const trim = (w: number, d: number, px: number, pz: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.014, d), trimMat);
    m.position.set(px, 0.012, pz);
    scene.add(m);
  };
  trim(len, 0.05, (x0 + x1) / 2, z1);
  trim(0.05, dep, x0, (z0 + z1) / 2);
  trim(0.05, dep, x1, (z0 + z1) / 2);
}

export function buildBakeryAmbience(scene: THREE.Scene, o: AmbienceOpts) {
  const L = o.startX - o.endX;
  const midX = (o.startX + o.endX) / 2;
  const unitFront = o.backWallZ + o.offWall + o.deepest;
  console.log("[bakery] unitFront z =", unitFront.toFixed(2), "| deepest =", o.deepest.toFixed(2));
  const signZ = unitFront + 1.0;

  woodSign(scene, midX, signZ);

  const n = Math.max(3, Math.min(7, Math.round(L / 1.8)));
  for (let i = 0; i < n; i++) {
    const px = o.endX + (L * (i + 0.5)) / n;
    pendant(scene, px, 2.15, unitFront + 0.4, REAL_LIGHTS && i % 2 === 0);
  }

  const railZ = unitFront + 0.15;
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(L + 0.4, 0.04, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x1e1e1e, metalness: 0.5, roughness: 0.4 })
  );
  rail.position.set(midX, 3.17, railZ);
  scene.add(rail);
  for (const u of o.units) {
    const target = new THREE.Vector3(u.cx, u.kind === "case" ? 0.75 : 1.3, unitFront - 0.2);
    trackSpot(scene, new THREE.Vector3(u.cx, 3.1, railZ), target);
    if (u.kind === "rack") {
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(u.w * 0.9, 0.012, 0.02),
        new THREE.MeshBasicMaterial({ color: 0xfff1d0 })
      );
      led.position.set(u.cx, u.h - 0.04, u.cz + u.d / 2 - 0.04);
      scene.add(led);
    }
  }

  if (REAL_LIGHTS) {
    const cases = o.units.filter((u) => u.kind === "case");
    const casesX = cases.length ? cases.reduce((a, u) => a + u.cx, 0) / cases.length : o.startX - 1;
    const wash = (px: number, tx: number) => {
      const s = new THREE.SpotLight(WARM, 16 * LIGHT_GAIN, 7, 0.75, 1, 1.5);
      s.position.set(px, 3.1, o.backWallZ + o.offWall * 0.6);
      s.target.position.set(tx, 1.6, o.backWallZ);
      scene.add(s);
      scene.add(s.target);
    };
    wash(casesX, casesX);
    wash(o.endX + 0.2, o.endX - 0.3);
  }

  const signRight = midX + (BOARD_W + FRAME * 2) / 2;
  const gapL = signRight + 0.3;
  const gapR = o.wallRightX - 0.15;
  const gw = gapR - gapL;
  const bw = gw >= 0.9 ? Math.min(1.4, gw) : 1.2;
  const bx = gw >= 0.9 ? (gapL + gapR) / 2 : o.wallRightX - 0.75;
  chalkboard(scene, bx, 2.15, o.backWallZ + 0.06, bw);

  breadBasket(scene, o.endX - 0.3, o.backWallZ + o.offWall + 0.35);

  setTileFront(signZ + 0.9);
  if (FLOOR_PATCH) {
    floorPatch(scene, o.endX - 0.6, o.wallRightX, o.backWallZ, signZ + 0.9);
  }
}
