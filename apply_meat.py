from pathlib import Path

DATA = Path("frontend/src/data/storeData.ts")
STORE = Path("frontend/src/components/Store.tsx")
MAIN = Path("backend/main.py")
files = {p: p.read_text() for p in (DATA, STORE, MAIN)}
if '"m1"' in files[MAIN]:
    raise SystemExit("Meat is already added.")

def swap(path, old, new):
    if old not in files[path]:
        raise SystemExit(f"Could not find in {path.name}: {old!r}. Nothing was changed.")
    files[path] = files[path].replace(old, new, 1)

meat = [("m1", "Chicken pieces", 7999, "1 kg", "0xf6c7a8"),
        ("m2", "Boerewors", 5999, "500 g", "0x8e3b2f"),
        ("m3", "Oxtail", 18999, "1 kg", "0x5d1f1a"),
        ("m4", "Beef steak", 9999, "500 g", "0xb71c1c"),
        ("m5", "Pork chops", 6499, "500 g", "0xe57373"),
        ("m6", "Hake fillets", 8999, "600 g", "0x90caf9")]

rows = "".join(f'  {{ id: "{i}", name: "{n}", priceCents: {c}, weight: "{w}", stock: 8, color: {k} }},\n'
               for i, n, c, w, k in meat)
swap(DATA, "color: 0xb08968 },\n", "color: 0xb08968 },\n" + rows)
swap(DATA, "% PRODUCTS.length;", "% 6; // the first six are produce")
swap(DATA, "  return slots;\n", """  // Meat and fish: three more bays further down the aisle
  for (const side of [-1, 1] as const) {
    for (let bay = 6; bay < 9; bay++) {
      for (let level = 0; level < 3; level++) {
        for (let index = 0; index < 4; index++) {
          const p = 6 + ((bay + level + (side > 0 ? 3 : 0)) % 6);
          slots.push({
            id: `s-${side}-${bay}-${level}-${index}`,
            productId: PRODUCTS[p].id,
            side, bay, level, index,
          });
        }
      }
    }
  }
  return slots;
""")

swap(MAIN, '    ("p6", "Onions", 2199, "1 kg"),\n',
     '    ("p6", "Onions", 2199, "1 kg"),\n' +
     "".join(f'    ("{i}", "{n}", {c}, "{w}"),\n' for i, n, c, w, _ in meat))
# Add any missing products, even when the database already has some
swap(MAIN, "if db.scalar(select(func.count()).select_from(Product)) == 0:\n            for",
     "if True:\n            for")
swap(MAIN, "                db.add(\n                    Product(",
     "                if db.get(Product, pid) is not None:\n                    continue\n"
     "                db.add(\n                    Product(")
start = files[MAIN].index("        if True:\n")
end = files[MAIN].index("class TrolleyChange")
block = files[MAIN][start:end].replace("        if True:\n", "")
block = "\n".join(l[4:] if l.startswith("            ") else l for l in block.split("\n"))
files[MAIN] = files[MAIN][:start] + block + files[MAIN][end:]
files[MAIN] = files[MAIN].replace("    func,\n", "")

swap(STORE, "new THREE.PlaneGeometry(10, 30)", "new THREE.PlaneGeometry(10, 38)")
swap(STORE, "floor.position.z = -4;", "floor.position.z = -8;")
swap(STORE, "wall.position.set(0, 1.5, -13.5);", "wall.position.set(0, 1.5, -21);")
swap(STORE, "i < 6; i++) {\n        const z", "i < 9; i++) {\n        const z")
swap(STORE, "2.0, 2.3), backMat);", "2.0, 2.3), i < 6 ? backMat : meatMat);")
swap(STORE, "    for (const side of [-1, 1]) {\n",
     "    const meatMat = new THREE.MeshLambertMaterial({ color: 0xeceff1 });\n"
     "    for (const side of [-1, 1]) {\n")
swap(STORE, "-12.8, 5.5);", "-20.3, 5.5);")
swap(STORE, "  const actionsRef =",
     "  const jumpRef = useRef<(z: number) => void>(() => {});\n  const actionsRef =")
swap(STORE, "    let down: {",
     "    jumpRef.current = (z) => {\n      camera.position.set(0, 1.6, z);\n"
     "      yaw = 0;\n      pitch = 0;\n    };\n    let down: {")
swap(STORE, 'StoreWalk <span style={{ fontWeight: 400, color: "#555" }}>· Fresh produce</span>',
     """StoreWalk
          {([["Produce", 5], ["Meat & fish", -11.5]] as const).map(([label, z]) => (
            <button key={label} onClick={() => jumpRef.current(z)}
              style={{ marginLeft: 8, padding: "4px 10px", borderRadius: 8, fontSize: 13,
                border: "1px solid #1b5e20", background: "#fff", color: "#1b5e20" }}>
              {label}
            </button>
          ))}""")

for path, text in files.items():
    path.write_text(text)
print("Done. Restart the backend and refresh the shop.")
