from pathlib import Path
import re

DATA = Path("frontend/src/data/storeData.ts")
STORE = Path("frontend/src/components/Store.tsx")
d, s = DATA.read_text(), STORE.read_text()
if "walkRef" in s:
    raise SystemExit("Aisles are already added.")

def swap(text, old, new):
    if old not in text:
        raise SystemExit(f"Could not find: {old!r}. Nothing was changed.")
    return text.replace(old, new, 1)

# Data: meat gets its own full aisle
d = swap(d, "  side: -1 | 1;", "  aisle: number; // 0 = produce, 1 = meat and fish\n  side: -1 | 1;")
d = swap(d, "            side, bay, level, index,", "            aisle: 0, side, bay, level, index,")
a, b = d.index("  // Meat and fish:"), d.index("  return slots;\n")
d = d[:a] + """  // Meat and fish: a second aisle next to produce
  for (const side of [-1, 1] as const) {
    for (let bay = 0; bay < 6; bay++) {
      for (let level = 0; level < 3; level++) {
        for (let index = 0; index < 4; index++) {
          const p = 6 + ((bay + level + index + (side > 0 ? 1 : 0)) % 6);
          slots.push({
            id: `m-${side}-${bay}-${level}-${index}`,
            productId: PRODUCTS[p].id,
            aisle: 1, side, bay, level, index,
          });
        }
      }
    }
  }
""" + d[b:]

# Floor, back wall, shelves
s = swap(s, "new THREE.PlaneGeometry(10, 38)", "new THREE.PlaneGeometry(16, 28)")
s = swap(s, "floor.position.z = -8;", "floor.position.set(3, 0, -4);")
s = swap(s, "new THREE.BoxGeometry(10, 3, 0.2)", "new THREE.BoxGeometry(16, 3, 0.2)")
s = swap(s, "wall.position.set(0, 1.5, -21);", "wall.position.set(3, 1.5, -15);")
s = swap(s, "    for (const side of [-1, 1]) {\n      for (let i = 0; i < 9;",
         "    for (const [ax, side] of [[0, -1], [0, 1], [6, -1], [6, 1]]) {\n      for (let i = 0; i < 6;")
s = swap(s, "i < 6 ? backMat : meatMat", "ax === 0 ? backMat : meatMat")
s = swap(s, "back.position.set(side * 2.55,", "back.position.set(ax + side * 2.55,")
s = swap(s, "plank.position.set(side * 2.2,", "plank.position.set(ax + side * 2.2,")
s = swap(s, "        slot.side * 2.2,\n", "        slot.aisle * 6 + slot.side * 2.2,\n")

# Aisle signs
s = swap(s, "    const byId = new Map", """    for (const [text, x] of [["1 · Fruit & Veg", 0], ["2 · Meat & Fish", 6]] as const) {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 128;
      const g = canvas.getContext("2d")!;
      g.fillStyle = "#1b5e20";
      g.fillRect(0, 0, 512, 128);
      g.fillStyle = "#fff";
      g.font = "bold 52px sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, 256, 64);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 0.6),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) })
      );
      sign.position.set(x, 2.5, 2.2);
      scene.add(sign);
    }

    const byId = new Map""")

# Walking: buttons walk you there, shelves are solid
s = swap(s, "  const jumpRef = useRef<(z: number) => void>(() => {});",
         "  const walkRef = useRef<(x: number) => void>(() => {});")
a, b = s.index("    jumpRef.current = (z) => {"), s.index("    let down: {")
s = s[:a] + """    let path: { x: number; z: number }[] = [];
    walkRef.current = (target) => {
      const { x, z } = camera.position;
      const from = z >= 2.5 ? x : x < 3 ? 0 : 6;
      path = [{ x: from, z }, { x: from, z: 4 }, { x: target, z: 4 }, { x: target, z: 0 }];
    };
    // Open floor: the front and back passages, and inside each aisle
    const walkable = (x: number, z: number) =>
      x >= -1.4 && x <= 7.4 && z >= -14.5 && z <= 6 &&
      (z >= 2.5 || z <= -13 || x <= 1.4 || x >= 4.6);
""" + s[b:]
a, b = s.index("      camera.position.x += -Math.sin(yaw)"), s.index("      camera.rotation.set(pitch, yaw, 0);")
s = s[:a] + """      if (ix || iy) path = []; // joystick or keys take over
      if (path.length) {
        const dx = path[0].x - camera.position.x;
        const dz = path[0].z - camera.position.z;
        const dist = Math.hypot(dx, dz);
        const step = 4 * dt;
        if (dist <= step) {
          camera.position.x = path[0].x;
          camera.position.z = path[0].z;
          path.shift();
          if (!path.length) yaw = 0;
        } else {
          camera.position.x += (dx / dist) * step;
          camera.position.z += (dz / dist) * step;
          const turn = Math.atan2(-dx, -dz) - yaw;
          yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 8);
          pitch = 0;
        }
      } else {
        const nx = camera.position.x - Math.sin(yaw) * fwd + Math.cos(yaw) * strafe;
        const nz = camera.position.z - Math.cos(yaw) * fwd - Math.sin(yaw) * strafe;
        if (walkable(nx, camera.position.z)) camera.position.x = nx;
        if (walkable(camera.position.x, nz)) camera.position.z = nz;
      }
""" + s[b:]
s = swap(s, '[["Produce", 5], ["Meat & fish", -11.5]] as const).map(([label, z])',
         '[["Produce", 0], ["Meat & fish", 6]] as const).map(([label, x])')
s = swap(s, "jumpRef.current(z)", "walkRef.current(x)")

DATA.write_text(d)
STORE.write_text(s)
print("Done. Refresh the shop.")
