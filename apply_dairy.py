from pathlib import Path

paths = [Path("frontend/src/data/storeData.ts"), Path("frontend/src/components/Store.tsx"), Path("backend/main.py")]
d, s, m = [p.read_text() for p in paths]
if '"d1"' in m:
    raise SystemExit("Dairy is already added.")

def swap(text, old, new):
    if old not in text:
        raise SystemExit(f"Could not find: {old!r}. Nothing was changed.")
    return text.replace(old, new, 1)

items = [("d1", "Full cream milk", 3499, "2 L", "0xffffff"),
         ("d2", "Amasi", 3999, "2 L", "0x1e88e5"),
         ("d3", "Cheddar cheese", 8999, "800 g", "0xffb300"),
         ("d4", "Yoghurt", 2999, "1 kg", "0xf48fb1"),
         ("d5", "Butter", 5999, "500 g", "0xfff176"),
         ("d6", "Eggs", 5499, "18 pack", "0xbcaaa4")]

# Products
at = d.index("\n", d.index('{ id: "b6"')) + 1
d = d[:at] + "".join(f'  {{ id: "{i}", name: "{n}", priceCents: {c}, weight: "{w}", stock: 8, color: {k} }},\n'
                     for i, n, c, w, k in items) + d[at:]
at = m.index("\n", m.index('("b6",')) + 1
m = m[:at] + "".join(f'    ("{i}", "{n}", {c}, "{w}"),\n' for i, n, c, w, _ in items) + m[at:]

# Shelf slots for aisle 4
d = swap(d, "  return slots;\n", """  // Dairy: fourth aisle
  for (const side of [-1, 1] as const) {
    for (let bay = 0; bay < 6; bay++) {
      for (let level = 0; level < 3; level++) {
        for (let index = 0; index < 4; index++) {
          const p = 18 + ((bay + level + index + (side > 0 ? 1 : 0)) % 6);
          slots.push({
            id: `d-${side}-${bay}-${level}-${index}`,
            productId: PRODUCTS[p].id,
            aisle: 3, side, bay, level, index,
          });
        }
      }
    }
  }
  return slots;
""")

# Bigger store
s = swap(s, "PlaneGeometry(22, 28)", "PlaneGeometry(28, 28)")
s = swap(s, "floor.position.set(6, 0, -4);", "floor.position.set(9, 0, -4);")
s = swap(s, "BoxGeometry(22, 3, 0.2)", "BoxGeometry(28, 3, 0.2)")
s = swap(s, "wall.position.set(6, 1.5, -15);", "wall.position.set(9, 1.5, -15);")
s = swap(s, "[12, -1], [12, 1]]", "[12, -1], [12, 1], [18, -1], [18, 1]]")
s = swap(s, "ax === 6 ? meatMat : bakeMat", "ax === 6 ? meatMat : ax === 12 ? bakeMat : dairyMat")
s = swap(s, "    const meatMat =",
         "    const dairyMat = new THREE.MeshLambertMaterial({ color: 0xbbdefb });\n    const meatMat =")
s = swap(s, '["3 · Bakery", 12]]', '["3 · Bakery", 12], ["4 · Dairy", 18]]')
s = swap(s, "x <= 13.4 &&", "x <= 19.4 &&")
s = swap(s, '["Bakery", 12]]', '["Bakery", 12], ["Dairy", 18]]')

for p, text in zip(paths, (d, s, m)):
    p.write_text(text)
print("Done. Restart the backend and refresh the shop.")
