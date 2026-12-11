import * as THREE from "three";
import { stamp } from "./layout";

const W = 4.6, H = 1.9;            // sign size in metres
const X = 0, Y = 1.75, Z = -14.87; // on the cream wall at the end of the produce aisle
const ROWS = ["BUTCHERY", "BAKERY", "BEVERAGES"];

export function buildAisleSign(scene: THREE.Scene) {
  const cw = 1600, ch = Math.round((cw * H) / W);
  const c = document.createElement("canvas");
  c.width = cw; c.height = ch;
  const g = c.getContext("2d")!;
  const bg = g.createLinearGradient(0, 0, 0, ch);
  bg.addColorStop(0, "#2a7a47"); bg.addColorStop(1, "#153d23");
  g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
  g.strokeStyle = "#c9a24f"; g.lineWidth = 10; g.strokeRect(18, 18, cw - 36, ch - 36);
  const rowH = (ch - 60) / ROWS.length;
  ROWS.forEach((name, i) => {
    const cy = 30 + rowH * (i + 0.5);
    g.fillStyle = "#f6efe0";
    g.font = 'bold 110px Georgia, "Times New Roman", serif';
    g.textBaseline = "middle"; g.textAlign = "left";
    g.fillText(name, 90, cy);
    g.strokeStyle = "#e8c66a"; g.lineWidth = 14; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath();
    g.moveTo(1180, cy); g.lineTo(1500, cy);
    g.moveTo(1440, cy - 45); g.lineTo(1500, cy); g.lineTo(1440, cy + 45);
    g.stroke();
    if (i < ROWS.length - 1) {
      g.fillStyle = "rgba(201,162,79,0.6)";
      g.fillRect(70, 30 + rowH * (i + 1) - 2, cw - 140, 4);
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: t }));
  m.position.set(X, Y, Z);
  scene.add(m);
  stamp("sign added");
}
