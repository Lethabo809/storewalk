from pathlib import Path

paths = [Path("frontend/src/data/storeData.ts"), Path("frontend/src/components/Store.tsx"), Path("backend/main.py")]
d, s, m = [p.read_text() for p in paths]
if '"f1"' in m:
    raise SystemExit("These aisles are already added.")

def swap(text, old, new):
    if old not in text:
        raise SystemExit(f"Could not find: {old!r}. Nothing was changed.")
    return text.replace(old, new, 1)

items = [("f1", "Frozen chips", 4499, "1 kg", "0xffd54f"),
         ("f2", "Frozen veg", 3499, "1 kg", "0x66bb6a"),
         ("f3", "Fish fingers", 5999, "400 g", "0xff8a65"),
         ("f4", "Ice cream", 6999, "2 L", "0xce93d8"),
         ("f5", "Frozen pizza", 7499, "500 g", "0xef5350"),
         ("f6", "Chicken nuggets", 6499, "400 g", "0xd4a056"),
         ("g1", "Maize meal", 5999, "5 kg", "0xfafafa"),
         ("g2", "Rice", 4499, "2 kg", "0xfff3c4"),
         ("g3", "Pasta", 1699, "500 g", "0xfbc02d"),
         ("g4", "Cooking oil", 6999, "2 L", "0xc0ca33"),
         ("g5", "Sugar", 5499, "2.5 kg", "0x90a4ae"),
         ("g6", "Baked beans", 1599, "410 g", "0x1565c0")]

# Products
at = d.index("\n", d.index('{ id: "d6"')) + 1
d = d[:at] + "".join(f'  {{ id: "{i}", name: "{n}", priceCents: {c}, weight: "{w}", stock: 8, color: {k} }},\n'
                     for i, n, c, w, k in items) + d[at:]
at = m.index("\n", m.index('("d6",')) + 1
m = m[:at] + "".join(f'    ("{i}", "{n}", {c}, "{w}"),\n' for i, n, c, w, _ in items) + m[at:]

# Shelf slots for aisles 5 and 6
d = swap(d, "  return slots;\n", """  // Frozen (aisle 5) and pantry (aisle 6)
  for (const [aisle, first] of [[4, 24], [5, 30]]) {
    for (const side of [-1, 1] as const) {
      for (let bay = 0; bay < 6; bay++) {
        for (let level = 0; level < 3; level++) {
          for (let index = 0; index < 4; index++) {
            const p = first + ((bay + level + index + (side > 0 ? 1 : 0)) % 6);
            slots.push({
              id: `a${aisle}-${side}-${bay}-${level}-${index}`,
              productId: PRODUCTS[p].id,
              aisle, side, bay, level, index,
            });
          }
        }
      }
    }
  }
  return slots;
""")

# Bigger store
s = swap(s, "PlaneGeometry(28, 28)", "PlaneGeometry(40, 28)")
s = swap(s, "floor.position.set(9, 0, -4);", "floor.position.set(15, 0, -4);")
s = swap(s, "BoxGeometry(28, 3, 0.2)", "BoxGeometry(40, 3, 0.2)")
s = swap(s, "wall.position.set(9, 1.5, -15);", "wall.position.set(15, 1.5, -15);")
s = swap(s, "[18, -1], [18, 1]]", "[18, -1], [18, 1], [24, -1], [24, 1], [30, -1], [30, 1]]")
s = swap(s, "ax === 12 ? bakeMat : dairyMat",
         "ax === 12 ? bakeMat : ax === 18 ? dairyMat : ax === 24 ? frozenMat : pantryMat")
s = swap(s, "    const meatMat =",
         "    const frozenMat = new THREE.MeshLambertMaterial({ color: 0xb2ebf2 });\n"
         "    const pantryMat = new THREE.MeshLambertMaterial({ color: 0xc5e1a5 });\n"
         "    const meatMat =")
s = swap(s, '["4 · Dairy", 18]]', '["4 · Dairy", 18], ["5 · Frozen", 24], ["6 · Pantry", 30]]')
s = swap(s, "x <= 19.4 &&", "x <= 31.4 &&")
s = swap(s, '["Dairy", 18]]', '["Dairy", 18], ["Frozen", 24], ["Pantry", 30]]')

for p, text in zip(paths, (d, s, m)):
    p.write_text(text)
print("Done. Restart the backend and refresh the shop.")
