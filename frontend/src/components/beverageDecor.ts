import * as THREE from "three";

const FRONT_X = 31.58;     // just in front of the fridge doors
const FR_Z0 = 1.25, FR_W = 3.1; // fridge start and width (same as beverageFridges.ts)

function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function buildBeverageDecor(scene: THREE.Scene) {
  // 1. one lit header per fridge: green, blue, red
  const HEADERS: [string, string, string, string][] = [
    ["COLD DRINKS", "#2e9e4f", "#14572a", "#a5f3b8"],
    ["ICE COLD", "#1e88e5", "#0b3d75", "#b3e0ff"],
    ["STAY REFRESHED", "#e53935", "#7f1313", "#ffc9c4"],
  ];
  HEADERS.forEach(([text, c1, c2, line], f) => {
    const t = tex(1024, 152, (g) => {
      const bg = g.createLinearGradient(0, 0, 0, 152);
      bg.addColorStop(0, c1); bg.addColorStop(1, c2);
      g.fillStyle = bg; g.fillRect(0, 0, 1024, 152);
      g.fillStyle = line; g.fillRect(0, 0, 1024, 8); g.fillRect(0, 144, 1024, 8);
      g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle";
      let size = 96;
      g.font = `bold ${size}px Arial, sans-serif`;
      while (g.measureText(text).width > 940 && size > 30) { size -= 4; g.font = `bold ${size}px Arial, sans-serif`; }
      g.fillText(text, 512, 80);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(FR_W, 0.463), new THREE.MeshBasicMaterial({ map: t }));
    m.position.set(FRONT_X, 2.42, FR_Z0 - FR_W * (f + 0.5));
    m.rotation.y = -Math.PI / 2;
    scene.add(m);
  });

}
