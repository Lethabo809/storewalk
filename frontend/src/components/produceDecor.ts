import * as THREE from "three";

function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function noise(ctx: CanvasRenderingContext2D, w: number, h: number, amt: number, r: () => number) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * amt;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

type RGB = [number, number, number];

// One wooden plank with grain, a knot, a dark seam and a light top edge.
function wood(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: RGB, r: () => number) {
  const v = 0.9 + r() * 0.2;
  ctx.fillStyle = `rgb(${(base[0] * v) | 0},${(base[1] * v) | 0},${(base[2] * v) | 0})`;
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let i = 0; i < h * 1.5; i++) {
    const yy = y + r() * h;
    const a = 0.03 + r() * 0.09;
    ctx.strokeStyle = r() < 0.65 ? `rgba(35,18,8,${a})` : `rgba(255,220,170,${a * 0.8})`;
    ctx.lineWidth = 0.5 + r() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    const ph = r() * 6;
    for (let s = 1; s <= 10; s++) ctx.lineTo(x + (w * s) / 10, yy + Math.sin(ph + s * 0.9) * (0.6 + r() * 0.8));
    ctx.stroke();
  }
  if (r() < 0.5 && h > 20) {
    const kx = x + r() * w, ky = y + h * (0.3 + r() * 0.4);
    const g = ctx.createRadialGradient(kx, ky, 1, kx, ky, h * 0.35);
    g.addColorStop(0, "rgba(40,20,8,0.55)");
    g.addColorStop(0.5, "rgba(60,32,14,0.2)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save();
    ctx.translate(kx, ky);
    ctx.scale(2.6, 1);
    ctx.translate(-kx, -ky);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(kx, ky, h * 0.35, 0, 6.3);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = "rgba(20,10,4,0.55)";
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillStyle = "rgba(255,225,180,0.18)";
  ctx.fillRect(x, y, w, 1.5);
}

function sprig(ctx: CanvasRenderingContext2D, x: number, y: number, flip: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  ctx.beginPath();
  ctx.moveTo(0, 90);
  ctx.quadraticCurveTo(10, 20, 50, -70);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const px = t * 45 + 4, py = 80 - t * 140;
    ctx.beginPath(); ctx.ellipse(px + 18, py - 6, 22, 9, -0.6, 0, 6.3); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(px - 16, py - 10, 22, 9, 0.6, 0, 6.3); ctx.stroke();
  }
  ctx.restore();
}

function finish(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------------- back wall at the end of the aisle ----------------
export function makeBackWallTexture() {
  const W = 2048, H = 780;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const r = rng(7);

  // plaster
  const wall = ctx.createLinearGradient(0, 0, 0, 520);
  wall.addColorStop(0, "#d6ccb0");
  wall.addColorStop(1, "#ece5d1");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, 520);
  for (let i = 0; i < 160; i++) {
    const x = r() * W, y = r() * 520, rad = 40 + r() * 140;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() < 0.5;
    g.addColorStop(0, dark ? "rgba(90,70,40,0.045)" : "rgba(255,255,245,0.06)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // wooden lower panel, same family as the side walls
  const rows = 6, ph = (H - 526) / rows;
  for (let k = 0; k < rows; k++) wood(ctx, 0, 526 + k * ph, W, ph, [142, 94, 54], r);
  wood(ctx, 0, 504, W, 24, [96, 62, 34], r);

  // chalkboard frame + board
  const bx = 360, by = 60, bw = 1328, bh = 400, f = 22;
  wood(ctx, bx - f, by - f, bw + 2 * f, f, [110, 72, 40], r);
  wood(ctx, bx - f, by + bh, bw + 2 * f, f, [110, 72, 40], r);
  wood(ctx, bx - f, by, f, bh, [110, 72, 40], r);
  wood(ctx, bx + bw, by, f, bh, [110, 72, 40], r);
  const board = ctx.createLinearGradient(0, by, 0, by + bh);
  board.addColorStop(0, "#2a3a30");
  board.addColorStop(1, "#1a251e");
  ctx.fillStyle = board;
  ctx.fillRect(bx, by, bw, bh);
  for (let i = 0; i < 26; i++) {
    const x = bx + r() * bw, y = by + r() * bh, rad = 80 + r() * 160;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, "rgba(235,240,230,0.05)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(bx, by, bw, bh);
  }

  // chalk drawn on its own layer so it can be scuffed
  const layer = document.createElement("canvas");
  layer.width = bw; layer.height = bh;
  const lc = layer.getContext("2d")!;
  const chalkCol = "rgba(246,244,232,0.92)";
  lc.fillStyle = chalkCol;
  lc.strokeStyle = chalkCol;
  lc.textAlign = "center";
  lc.textBaseline = "middle";
  lc.shadowColor = "rgba(255,255,255,0.35)";
  lc.shadowBlur = 3;
  lc.font = 'italic bold 124px "Segoe Script","Brush Script MT","Comic Sans MS",cursive';
  lc.fillText("Fresh from the farm", bw / 2, 140);
  lc.lineWidth = 5;
  lc.beginPath();
  lc.moveTo(300, 215);
  lc.quadraticCurveTo(480, 190, 664, 218);
  lc.quadraticCurveTo(850, 245, 1030, 212);
  lc.stroke();
  lc.font = 'italic 54px Georgia, serif';
  lc.fillText("Picked daily  \u2022  Washed & ready", bw / 2, 275);
  lc.font = 'bold 40px Georgia, serif';
  lc.fillText("SEASONAL   \u2022   LOCAL   \u2022   FRESH", bw / 2, 345);
  lc.lineWidth = 4;
  sprig(lc, 120, 200, 1);
  sprig(lc, bw - 120, 200, -1);
  lc.shadowBlur = 0;
  lc.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 1100; i++) {
    lc.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.5})`;
    lc.beginPath();
    lc.arc(r() * bw, r() * bh, 0.4 + r() * 1.8, 0, 6.3);
    lc.fill();
  }
  for (let i = 0; i < 40; i++) {
    lc.strokeStyle = `rgba(0,0,0,${0.15 + r() * 0.3})`;
    lc.lineWidth = 1 + r() * 2;
    const x = r() * bw, y = r() * bh;
    lc.beginPath(); lc.moveTo(x, y); lc.lineTo(x + (r() - 0.5) * 90, y + (r() - 0.5) * 30); lc.stroke();
  }
  ctx.drawImage(layer, bx, by);

  // warm lamps over the board
  for (const lx of [bx + 170, bx + bw - 170]) {
    ctx.fillStyle = "#2b2b2b";
    ctx.fillRect(lx - 3, by - f - 22, 6, 18);
    ctx.beginPath();
    ctx.moveTo(lx - 46, by - f - 6);
    ctx.lineTo(lx + 46, by - f - 6);
    ctx.lineTo(lx + 28, by - f - 30);
    ctx.lineTo(lx - 28, by - f - 30);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = "screen";
    const g = ctx.createRadialGradient(lx, by - f, 0, lx, by - f, 380);
    g.addColorStop(0, "rgba(255,214,150,0.5)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(lx - 380, by - f - 40, 760, 640);
    ctx.globalCompositeOperation = "source-over";
  }

  // vignette + darker floor edge
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.4)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  const fl = ctx.createLinearGradient(0, H - 90, 0, H);
  fl.addColorStop(0, "rgba(0,0,0,0)");
  fl.addColorStop(1, "rgba(0,0,0,0.25)");
  ctx.fillStyle = fl;
  ctx.fillRect(0, H - 90, W, 90);

  noise(ctx, W, H, 10, r);
  return finish(c);
}

export function buildBackWall(scene: THREE.Scene, width: number, height: number, z: number) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: makeBackWallTexture() })
  );
  mesh.position.set(0, height / 2, z);
  // scene.add(mesh);
}

// ---------------- green fascia strip along both sides ----------------
export function makeFasciaTexture() {
  const W = 4096, H = 100;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const r = rng(21);

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#348850");
  g.addColorStop(0.45, "#256c3c");
  g.addColorStop(0.55, "#1f5c33");
  g.addColorStop(1, "#153d23");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.05)";
    ctx.fillRect(0, r() * H, W, 1);
  }
  for (const y of [5, H - 8]) {
    ctx.fillStyle = "#c9a24f";
    ctx.fillRect(0, y, W, 3);
    ctx.fillStyle = "rgba(255,240,190,0.7)";
    ctx.fillRect(0, y, W, 1);
  }

  ctx.font = 'bold 54px Georgia, "Times New Roman", serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const unit = "FRESH PRODUCE   \u2022   FRUIT & VEGETABLES   \u2022   ";
  const uw = ctx.measureText(unit).width;
  for (let x = 40; x < W; x += uw) {
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillText(unit, x + 2, H / 2 + 3);
    const tg = ctx.createLinearGradient(0, 25, 0, 75);
    tg.addColorStop(0, "#fffbe8");
    tg.addColorStop(1, "#e3d6a8");
    ctx.fillStyle = tg;
    ctx.fillText(unit, x, H / 2);
  }
  noise(ctx, W, H, 8, r);
  return finish(c);
}

// ---------------- hanging wooden sign over the aisle ----------------
function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, flip: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  ctx.beginPath();
  ctx.moveTo(-34, 24);
  ctx.bezierCurveTo(-30, -26, 10, -34, 36, -28);
  ctx.bezierCurveTo(32, 6, 6, 30, -34, 24);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(80,50,25,0.7)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-34, 24);
  ctx.quadraticCurveTo(0, 0, 30, -22);
  ctx.stroke();
  ctx.restore();
}

export function makeSignTexture() {
  const W = 2048, H = 137;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const r = rng(99);

  wood(ctx, 0, 0, W, H / 2, [92, 60, 34], r);
  wood(ctx, 0, H / 2, W, H / 2, [88, 57, 32], r);

  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0,0,0,0.5)";
  ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.strokeStyle = "rgba(255,225,180,0.22)";
  ctx.strokeRect(17, 17, W - 34, H - 34);

  ctx.font = 'bold 92px Georgia, "Times New Roman", serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  (ctx as unknown as { letterSpacing: string }).letterSpacing = "8px";
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillText("FRESH PRODUCE", W / 2 + 3, H / 2 + 5);
  const tg = ctx.createLinearGradient(0, 28, 0, 108);
  tg.addColorStop(0, "#fff7dc");
  tg.addColorStop(1, "#e6d6a2");
  ctx.fillStyle = tg;
  ctx.fillText("FRESH PRODUCE", W / 2, H / 2 + 2);
  (ctx as unknown as { letterSpacing: string }).letterSpacing = "0px";

  ctx.fillStyle = "#cfe3a6";
  leaf(ctx, 380, H / 2, 1);
  leaf(ctx, W - 380, H / 2, -1);
  noise(ctx, W, H, 8, r);
  return finish(c);
}

// ---------------- painted label on the front of each crate stand ----------------
export function makeCrateLabelTexture(title: string, sub: string) {
  const W = 2048, H = 622;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const r = rng(title.length * 31 + 5);

  // same stand colour as the plinth, three planks
  for (let k = 0; k < 3; k++) wood(ctx, 0, (k * H) / 3, W, H / 3, [90, 61, 38], r);

  // paint on its own layer so it can be chipped
  const layer = document.createElement("canvas");
  layer.width = W; layer.height = H;
  const lc = layer.getContext("2d")!;
  lc.textAlign = "center";
  lc.textBaseline = "middle";
  (lc as unknown as { letterSpacing: string }).letterSpacing = "10px";
  let size = 210;
  lc.font = `bold ${size}px Impact, "Arial Narrow", "Arial Black", sans-serif`;
  while (lc.measureText(title).width > W * 0.84 && size > 60) {
    size -= 6;
    lc.font = `bold ${size}px Impact, "Arial Narrow", "Arial Black", sans-serif`;
  }
  lc.fillStyle = "rgba(242,232,204,0.94)";
  lc.fillText(title, W / 2, 245);
  (lc as unknown as { letterSpacing: string }).letterSpacing = "4px";
  lc.font = 'italic 72px Georgia, "Times New Roman", serif';
  lc.fillText(sub, W / 2, 440);

  // painted rules above and below
  lc.fillRect(160, 70, W - 320, 7);
  lc.fillRect(160, H - 77, W - 320, 7);

  // chipped paint
  lc.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 1400; i++) {
    lc.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.6})`;
    lc.beginPath();
    lc.arc(r() * W, r() * H, 0.5 + r() * 2.4, 0, 6.3);
    lc.fill();
  }
  for (let i = 0; i < 60; i++) {
    lc.strokeStyle = `rgba(0,0,0,${0.2 + r() * 0.4})`;
    lc.lineWidth = 1 + r() * 2.5;
    const x = r() * W, y = r() * H;
    lc.beginPath(); lc.moveTo(x, y); lc.lineTo(x + (r() - 0.5) * 140, y + (r() - 0.5) * 24); lc.stroke();
  }
  ctx.drawImage(layer, 0, 0);

  noise(ctx, W, H, 8, r);
  return finish(c);
}

// ---------------- stencilled paint on the crate slats (transparent, wood shows through) ----------------
export function makeCrateSlatTexture(title: string, sub: string) {
  const W = 1024, H = 320;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const r = rng(title.length * 53 + 11);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  (ctx as unknown as { letterSpacing: string }).letterSpacing = "8px";
  let size = 150;
  ctx.font = `bold ${size}px Impact, "Arial Narrow", "Arial Black", sans-serif`;
  while (ctx.measureText(title).width > W * 0.88 && size > 50) {
    size -= 5;
    ctx.font = `bold ${size}px Impact, "Arial Narrow", "Arial Black", sans-serif`;
  }
  ctx.fillStyle = "rgba(244,238,220,0.93)";
  ctx.fillText(title, W / 2, 125);
  (ctx as unknown as { letterSpacing: string }).letterSpacing = "3px";
  ctx.font = 'italic 52px Georgia, "Times New Roman", serif';
  ctx.fillText(sub, W / 2, 240);

  // chipped, scuffed paint
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.6})`;
    ctx.beginPath();
    ctx.arc(r() * W, r() * H, 0.5 + r() * 2.2, 0, 6.3);
    ctx.fill();
  }
  for (let i = 0; i < 45; i++) {
    ctx.strokeStyle = `rgba(0,0,0,${0.2 + r() * 0.4})`;
    ctx.lineWidth = 1 + r() * 2.5;
    const x = r() * W, y = r() * H;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 120, y + (r() - 0.5) * 20); ctx.stroke();
  }
  // faint horizontal gaps where the slats meet
  for (const y of [H * 0.33, H * 0.66]) ctx.clearRect(0, y - 2, W, 4);
  return finish(c);
}
