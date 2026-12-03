from pathlib import Path

paths = [Path("frontend/src/data/storeData.ts"), Path("frontend/src/components/Store.tsx"), Path("backend/main.py")]
d, s, m = [p.read_text() for p in paths]
if '"b1"' in m:
    raise SystemExit("Bakery is already added.")

def swap(text, old, new):
    if old not in text:
        raise SystemExit(f"Could not find: {old!r}. Nothing was changed.")
    return text.replace(old, new, 1)

items = [("b1", "White bread", 1899, "700 g", "0xf5deb3"),
         ("b2", "Brown bread", 1799, "700 g", "0xa0692d"),
         ("b3", "Bread rolls", 2499, "6 pack", "0xd9a35f"),
         ("b4", "Muffins", 3999, "4 pack", "0x6d4c41"),
         ("b5", "Croissants", 4999, "4 pack", "0xe8b04b"),
         ("b6", "Scones", 3499, "6 pack", "0xf0d9a0")]

# Products
at = d.index("\n", d.index('{ id: "m6"')) + 1
d = d[:at] + "".join(f'  {{ id: "{i}", name: "{n}", priceCents: {c}, weight: "{w}", stock: 8, color: {k} }},\n'
                     for i, n, c, w, k in items) + d[at:]
at = m.index("\n", m.index('("m6",')) + 1
m = m[:at] + "".join(f'    ("{i}", "{n}", {c}, "{w}"),\n' for i, n, c, w, _ in items) + m[at:]

# Shelf slots for aisle 3
d = swap(d, "  return slots;\n", """  // Bakery: third aisle
  for (const side of [-1, 1] as const) {
    for (let bay = 0; bay < 6; bay++) {
      for (let level = 0; level < 3; level++) {
        for (let index = 0; index < 4; index++) {
          const p = 12 + ((bay + level + index + (side > 0 ? 1 : 0)) % 6);
          slots.push({
            id: `b-${side}-${bay}-${level}-${index}`,
            productId: PRODUCTS[p].id,
            aisle: 2, side, bay, level, index,
          });
        }
      }
    }
  }
  return slots;
""")

# Bigger store
s = swap(s, "PlaneGeometry(16, 28)", "PlaneGeometry(22, 28)")
s = swap(s, "floor.position.set(3, 0, -4);", "floor.position.set(6, 0, -4);")
s = swap(s, "BoxGeometry(16, 3, 0.2)", "BoxGeometry(22, 3, 0.2)")
s = swap(s, "wall.position.set(3, 1.5, -15);", "wall.position.set(6, 1.5, -15);")
s = swap(s, "[6, -1], [6, 1]]", "[6, -1], [6, 1], [12, -1], [12, 1]]")
s = swap(s, "ax === 0 ? backMat : meatMat", "ax === 0 ? backMat : ax === 6 ? meatMat : bakeMat")
s = swap(s, "    const meatMat =",
         "    const bakeMat = new THREE.MeshLambertMaterial({ color: 0xffe0b2 });\n    const meatMat =")
s = swap(s, '["2 · Meat & Fish", 6]]', '["2 · Meat & Fish", 6], ["3 · Bakery", 12]]')
s = swap(s, "x < 3 ? 0 : 6;", "Math.round(x / 6) * 6;")
s = swap(s, "x <= 7.4 &&", "x <= 13.4 &&")
s = swap(s, "x <= 1.4 || x >= 4.6);", "Math.abs(x - Math.round(x / 6) * 6) <= 1.4);")
s = swap(s, '["Meat & fish", 6]]', '["Meat & fish", 6], ["Bakery", 12]]')

for p, text in zip(paths, (d, s, m)):
    p.write_text(text)
print("Done. Restart the backend and refresh the shop.")
