import * as THREE from "three";

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildBeverageWall(scene: THREE.Scene) {
  const W = 3072, H = 1263;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const R = rng(7);
  const rr = (a: number, b: number) => a + R() * (b - a);

  // ---- background: deep blue to icy cyan, glow in the middle ----
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#04305c"); bg.addColorStop(0.55, "#0b6fb3"); bg.addColorStop(1, "#4cc3ec");
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, H * 0.45, 50, W / 2, H * 0.45, W * 0.55);
  glow.addColorStop(0, "rgba(150,230,255,0.55)"); glow.addColorStop(1, "rgba(150,230,255,0)");
  g.fillStyle = glow; g.fillRect(0, 0, W, H);

  // soft bokeh
  for (let i = 0; i < 70; i++) {
    const x = rr(0, W), y = rr(0, H), r = rr(25, 110);
    const b = g.createRadialGradient(x, y, 0, x, y, r);
    b.addColorStop(0, "rgba(200,240,255,0.22)"); b.addColorStop(0.8, "rgba(200,240,255,0.08)"); b.addColorStop(1, "rgba(200,240,255,0)");
    g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }

  // ---- helpers ----
  const drop = (x: number, y: number, r: number) => {
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255,0.95)");
    gr.addColorStop(0.35, "rgba(200,235,255,0.25)");
    gr.addColorStop(1, "rgba(10,50,90,0.4)");
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 0.85, r, 0, 0, 6.283); g.fill();
  };

  const can = (x: number, y: number, w: number, h: number, tilt: number, dark: string, mid: string, light: string) => {
    g.save();
    g.translate(x, y); g.rotate(tilt);
    g.shadowColor = "rgba(0,20,50,0.5)"; g.shadowBlur = 40; g.shadowOffsetY = 25;
    const body = new Path2D();
    body.moveTo(-w * 0.39, -h);
    body.lineTo(w * 0.39, -h);
    body.bezierCurveTo(w * 0.5, -h * 0.97, w * 0.5, -h * 0.9, w * 0.5, -h * 0.88);
    body.lineTo(w * 0.5, -h * 0.07);
    body.bezierCurveTo(w * 0.5, -h * 0.03, w * 0.44, 0, w * 0.4, 0);
    body.lineTo(-w * 0.4, 0);
    body.bezierCurveTo(-w * 0.44, 0, -w * 0.5, -h * 0.03, -w * 0.5, -h * 0.07);
    body.lineTo(-w * 0.5, -h * 0.88);
    body.bezierCurveTo(-w * 0.5, -h * 0.9, -w * 0.5, -h * 0.97, -w * 0.39, -h);
    body.closePath();
    const bd = g.createLinearGradient(-w / 2, 0, w / 2, 0);
    bd.addColorStop(0, dark); bd.addColorStop(0.22, mid); bd.addColorStop(0.38, light);
    bd.addColorStop(0.55, mid); bd.addColorStop(1, dark);
    g.fillStyle = bd; g.fill(body);
    g.shadowColor = "transparent";
    g.save(); g.clip(body);
    // white wave label
    g.fillStyle = "rgba(255,255,255,0.92)";
    g.beginPath(); g.moveTo(-w / 2, -h * 0.5);
    g.bezierCurveTo(-w * 0.2, -h * 0.62, w * 0.15, -h * 0.38, w / 2, -h * 0.5);
    g.lineTo(w / 2, -h * 0.4);
    g.bezierCurveTo(w * 0.15, -h * 0.28, -w * 0.2, -h * 0.52, -w / 2, -h * 0.4);
    g.closePath(); g.fill();
    g.fillStyle = dark; g.globalAlpha = 0.35;
    g.beginPath(); g.moveTo(-w / 2, -h * 0.38);
    g.bezierCurveTo(-w * 0.2, -h * 0.5, w * 0.15, -h * 0.26, w / 2, -h * 0.38);
    g.lineTo(w / 2, -h * 0.36);
    g.bezierCurveTo(w * 0.15, -h * 0.24, -w * 0.2, -h * 0.48, -w / 2, -h * 0.36);
    g.closePath(); g.fill(); g.globalAlpha = 1;
    // gloss streaks
    const gl = g.createLinearGradient(0, -h, 0, 0);
    gl.addColorStop(0, "rgba(255,255,255,0.55)"); gl.addColorStop(0.7, "rgba(255,255,255,0.12)"); gl.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gl; g.fillRect(-w * 0.34, -h * 0.95, w * 0.07, h * 0.85);
    g.fillRect(w * 0.3, -h * 0.9, w * 0.025, h * 0.75);
    // condensation
    for (let i = 0; i < 110; i++) drop(rr(-w / 2, w / 2), rr(-h, 0), rr(3, 11));
    for (let i = 0; i < 14; i++) { // runs
      const dx = rr(-w * 0.45, w * 0.45), dy = rr(-h * 0.95, -h * 0.3), len = rr(40, 130);
      const rg = g.createLinearGradient(0, dy, 0, dy + len);
      rg.addColorStop(0, "rgba(255,255,255,0.4)"); rg.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = rg; g.fillRect(dx, dy, 4, len); drop(dx + 2, dy + len, 7);
    }
    g.restore();
    // metal top and bottom rims
    const rim = g.createLinearGradient(-w / 2, 0, w / 2, 0);
    rim.addColorStop(0, "#8d949a"); rim.addColorStop(0.4, "#f4f6f8"); rim.addColorStop(1, "#7d858c");
    g.fillStyle = rim;
    g.beginPath(); g.ellipse(0, -h, w * 0.39, w * 0.07, 0, 0, 6.283); g.fill();
    g.fillStyle = "#cfd4d8"; g.beginPath(); g.ellipse(0, -h, w * 0.31, w * 0.045, 0, 0, 6.283); g.fill();
    g.fillStyle = "#9aa1a7"; g.beginPath(); g.ellipse(0, -h, w * 0.1, w * 0.02, 0, 0, 6.283); g.fill();
    g.restore();
  };

  const splash = (x: number, y: number, count: number, spread: number) => {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * rr(0.05, 0.95);
      const d = rr(20, spread * 0.35), len = rr(40, spread), wid = rr(5, 18);
      g.save();
      g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6); g.rotate(a);
      const sg = g.createLinearGradient(0, 0, len, 0);
      sg.addColorStop(0, "rgba(235,250,255,0.75)"); sg.addColorStop(1, "rgba(120,205,245,0.2)");
      g.fillStyle = sg;
      g.beginPath(); g.moveTo(0, 0);
      g.quadraticCurveTo(len * 0.5, -wid, len, 0);
      g.quadraticCurveTo(len * 0.5, wid, 0, 0); g.fill();
      g.beginPath(); g.ellipse(len, 0, wid * 0.8, wid * 0.7, 0, 0, 6.283); g.fill();
      g.strokeStyle = "rgba(255,255,255,0.45)"; g.lineWidth = 1.5; g.stroke();
      g.restore();
    }
  };

  const cube = (x: number, y: number, s: number, rot: number) => {
    g.save(); g.translate(x, y); g.rotate(rot);
    const cg = g.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
    cg.addColorStop(0, "rgba(255,255,255,0.7)"); cg.addColorStop(0.5, "rgba(190,235,255,0.35)"); cg.addColorStop(1, "rgba(130,205,245,0.5)");
    g.fillStyle = cg; g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 3;
    g.beginPath(); g.roundRect(-s / 2, -s / 2, s, s, s * 0.18); g.fill(); g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.5)"; g.lineWidth = 2;
    g.beginPath(); g.roundRect(-s * 0.32, -s * 0.32, s * 0.64, s * 0.64, s * 0.1); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.8)"; g.beginPath(); g.ellipse(-s * 0.25, -s * 0.28, s * 0.12, s * 0.05, -0.6, 0, 6.283); g.fill();
    g.restore();
  };

  // ---- cans: back row, then splash, then front row ----
  const BASE = H * 0.9;
  can(560, BASE - 20, 250, 640, -0.1, "#06396b", "#1565c0", "#64b5f6");   // blue
  can(2500, BASE - 20, 250, 640, 0.1, "#0b3d1c", "#2e7d32", "#81c784");   // green
  splash(330, BASE, 55, 330); splash(2740, BASE, 55, 330);
  can(330, BASE, 310, 780, -0.17, "#5c0a0a", "#c62828", "#ff8a80");       // red
  can(2740, BASE, 310, 780, 0.17, "#0a0a0a", "#2a2a2a", "#8a8a8a");       // black
  for (const [x, y, s, r] of [[170, BASE + 30, 90, 0.3], [470, BASE + 50, 78, -0.4], [600, BASE + 20, 66, 0.5], [2600, BASE + 45, 84, -0.3], [2890, BASE + 25, 94, 0.4], [2470, BASE + 10, 62, 0.2]] as number[][]) cube(x, y, s, r);

  // ---- frost creeping in from the edges ----
  g.strokeStyle = "rgba(255,255,255,0.4)"; g.lineWidth = 1.6; g.lineCap = "round";
  const flake = (x: number, y: number, len: number, a: number, d: number) => {
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    if (d > 0) {
      const mx = (x + x2) / 2, my = (y + y2) / 2;
      flake(mx, my, len * 0.55, a + 0.8, d - 1); flake(mx, my, len * 0.55, a - 0.8, d - 1);
    }
  };
  for (let i = 0; i < 1800; i++) flake(rr(0, W), H - Math.pow(R(), 2.6) * 300, rr(14, 42), rr(0, 6.283), 2);
  for (let i = 0; i < 700; i++) flake(rr(0, W), Math.pow(R(), 3) * 170, rr(12, 34), rr(0, 6.283), 2);
  for (let i = 0; i < 500; i++) flake(Math.pow(R(), 3) * 200, rr(0, H), rr(12, 34), rr(0, 6.283), 2);
  for (let i = 0; i < 500; i++) flake(W - Math.pow(R(), 3) * 200, rr(0, H), rr(12, 34), rr(0, 6.283), 2);
  const fb = g.createLinearGradient(0, H - 230, 0, H);
  fb.addColorStop(0, "rgba(235,248,255,0)"); fb.addColorStop(1, "rgba(235,248,255,0.5)");
  g.fillStyle = fb; g.fillRect(0, H - 230, W, 230);

  // ---- "Stay Cool" lettering ----
  const FONT = `"Segoe Script","Brush Script MT","Lucida Handwriting",cursive`;
  const TY = H * 0.4;
  let size = 440;
  g.font = `italic ${size}px ${FONT}`;
  while (g.measureText("Stay Cool").width > 1720 && size > 120) { size -= 6; g.font = `italic ${size}px ${FONT}`; }
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  g.shadowColor = "rgba(120,220,255,0.9)"; g.shadowBlur = 60; g.fillStyle = "rgba(255,255,255,0.5)";
  g.fillText("Stay Cool", W / 2, TY);
  g.shadowColor = "rgba(0,25,60,0.55)"; g.shadowBlur = 18; g.shadowOffsetX = 8; g.shadowOffsetY = 12;
  const tg = g.createLinearGradient(0, TY - size * 0.5, 0, TY + size * 0.5);
  tg.addColorStop(0, "#ffffff"); tg.addColorStop(0.55, "#e9f8ff"); tg.addColorStop(1, "#a9dcf5");
  g.fillStyle = tg; g.fillText("Stay Cool", W / 2, TY);
  g.shadowColor = "transparent"; g.shadowOffsetX = 0; g.shadowOffsetY = 0;
  g.strokeStyle = "rgba(90,190,235,0.7)"; g.lineWidth = 4; g.strokeText("Stay Cool", W / 2, TY);

  // brush underline
  const ug = g.createLinearGradient(W / 2 - 800, 0, W / 2 + 800, 0);
  ug.addColorStop(0, "rgba(255,255,255,0)"); ug.addColorStop(0.2, "rgba(255,255,255,0.95)"); ug.addColorStop(0.8, "rgba(255,255,255,0.95)"); ug.addColorStop(1, "rgba(255,255,255,0)");
  g.strokeStyle = ug; g.lineCap = "round"; g.lineWidth = 12;
  g.beginPath(); g.moveTo(W / 2 - 800, TY + size * 0.58); g.bezierCurveTo(W / 2 - 300, TY + size * 0.5, W / 2 + 300, TY + size * 0.66, W / 2 + 800, TY + size * 0.55); g.stroke();
  g.lineWidth = 5; g.globalAlpha = 0.7;
  g.beginPath(); g.moveTo(W / 2 - 560, TY + size * 0.64); g.bezierCurveTo(W / 2 - 200, TY + size * 0.6, W / 2 + 200, TY + size * 0.72, W / 2 + 560, TY + size * 0.62); g.stroke();
  g.globalAlpha = 1;

  // sub line
  g.fillStyle = "#e8f8ff"; g.font = "700 74px Arial, Helvetica, sans-serif";
  try { (g as any).letterSpacing = "22px"; } catch { /* older browsers */ }
  g.shadowColor = "rgba(0,30,70,0.6)"; g.shadowBlur = 10; g.shadowOffsetY = 4;
  g.fillText("ICE COLD DRINKS", W / 2 + 11, H * 0.74);
  g.font = "600 46px Arial, Helvetica, sans-serif";
  try { (g as any).letterSpacing = "12px"; } catch { /* ignore */ }
  g.fillStyle = "#b8e6fb";
  g.fillText("COLA   •   ENERGY   •   JUICE   •   SODA", W / 2 + 6, H * 0.83);
  try { (g as any).letterSpacing = "0px"; } catch { /* ignore */ }
  g.shadowColor = "transparent"; g.shadowBlur = 0; g.shadowOffsetY = 0;

  // condensation across the whole print, thicker near the bottom
  for (let i = 0; i < 520; i++) drop(rr(0, W), H * Math.pow(R(), 0.65), rr(2.5, 8));
  for (let i = 0; i < 40; i++) drop(rr(W * 0.25, W * 0.75), rr(TY - size * 0.4, TY + size * 0.45), rr(3, 7)); // droplets on the lettering

  // vignette + fine grain so it reads as a printed vinyl
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.62);
  vg.addColorStop(0, "rgba(0,15,40,0)"); vg.addColorStop(1, "rgba(0,15,40,0.45)");
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26000; i++) {
    g.fillStyle = R() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)";
    g.fillRect(rr(0, W), rr(0, H), 2, 2);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({
    map: t, roughness: 0.85, metalness: 0,
    emissive: new THREE.Color(0xffffff), emissiveMap: t, emissiveIntensity: 0.5,
  });
  // whole back wall of aisle 6: right corner to x=27, floor to ceiling
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(7.78, 3.2), mat);
  panel.position.set(30.89, 1.6, -14.775);
  scene.add(panel);
}
