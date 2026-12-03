from pathlib import Path

STORE = Path("frontend/src/components/Store.tsx")
INFO = Path("frontend/src/data/productInfo.ts")
s = STORE.read_text()
if "productInfo" in s:
    raise SystemExit("Labels are already added.")

def swap(text, old, new):
    if old not in text:
        raise SystemExit(f"Could not find: {old!r}. Nothing was changed.")
    return text.replace(old, new, 1)

rows = """p1|🍅|Ripe red tomatoes for salads and stews.
p2|🍌|Sweet bananas, good for breakfast or lunchboxes.
p3|🍏|Crisp, tart green apples.
p4|🥕|Crunchy carrots, loose packed.
p5|🥬|A fresh bunch of leafy spinach.
p6|🧅|Brown onions for everyday cooking.
m1|🍗|Mixed chicken portions.
m2|🌭|Traditional boerewors for the braai.
m3|🍖|Oxtail cuts for slow cooking.
m4|🥩|Beef steak, ready to grill or fry.
m5|🥓|Pork chops, bone in.
m6|🐟|Hake fillets, a mild white fish.
b1|🍞|Soft white loaf.
b2|🍞|Brown loaf.
b3|🥖|Six soft bread rolls.
b4|🧁|Four muffins.
b5|🥐|Four flaky croissants.
b6|🥯|Six scones.
d1|🥛|Full cream fresh milk.
d2|🥛|Amasi, traditional fermented milk.
d3|🧀|Cheddar cheese block.
d4|🥣|Creamy yoghurt.
d5|🧈|Butter for baking and spreading.
d6|🥚|Eighteen eggs.
f1|🍟|Frozen potato chips.
f2|🥦|Frozen mixed vegetables.
f3|🐟|Crumbed fish fingers.
f4|🍨|Two litres of ice cream.
f5|🍕|Frozen pizza, ready to bake.
f6|🍗|Crumbed chicken nuggets.
g1|🌽|Maize meal for pap.
g2|🍚|White rice.
g3|🍝|Dried pasta.
g4|🌻|Cooking oil.
g5|🍬|White sugar.
g6|🥫|Baked beans in tomato sauce."""

info = ('// Picture and description per product. A photo at public/products/<id>.jpg\n'
        '// replaces the picture on the product card.\n'
        'export const INFO: Record<string, { icon: string; about: string }> = {\n')
for row in rows.split("\n"):
    pid, icon, about = row.split("|")
    info += f'  {pid}: {{ icon: "{icon}", about: "{about}" }},\n'
info += "};\n"

# Label drawing
s = swap(s, 'from "@/data/storeData";\n', '''from "@/data/storeData";
import { INFO } from "@/data/productInfo";

function drawLabel(canvas: HTMLCanvasElement, color: number, id: string, name: string, cents: number) {
  const g = canvas.getContext("2d")!;
  g.fillStyle = `#${color.toString(16).padStart(6, "0")}`;
  g.fillRect(0, 0, 256, 224);
  g.fillStyle = "#fff";
  g.fillRect(16, 16, 224, 192);
  g.textAlign = "center";
  g.fillStyle = "#222";
  g.font = "72px sans-serif";
  g.fillText(INFO[id]?.icon ?? "", 128, 90);
  g.font = "bold 26px sans-serif";
  g.fillText(name, 128, 135, 210);
  g.fillStyle = "#1b5e20";
  g.font = "bold 40px sans-serif";
  g.fillText(`R ${(cents / 100).toFixed(2)}`, 128, 188, 210);
}
''')
s = swap(s, "  const boxesRef =",
         "  const labelsRef = useRef<Record<string, THREE.CanvasTexture>>({});\n  const boxesRef =")
s = swap(s, "    const byId = new Map(PRODUCTS.map((p) => [p.id, p]));\n", '''    const byId = new Map(PRODUCTS.map((p) => [p.id, p]));
    const boxMats: Record<string, THREE.Material[]> = {};
    for (const p of PRODUCTS) {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 224;
      drawLabel(canvas, p.color, p.id, p.name, p.priceCents);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      labelsRef.current[p.id] = texture;
      const label = new THREE.MeshLambertMaterial({ map: texture });
      const plain = new THREE.MeshLambertMaterial({ color: p.color });
      boxMats[p.id] = [label, label, plain, plain, label, plain];
    }
''')
s = swap(s, "        new THREE.MeshLambertMaterial({ color: product.color })\n", "        boxMats[product.id]\n")

# Redraw labels when admin changes a price
s = swap(s, "  useEffect(() => {\n    for (const box of boxesRef.current) {", '''  useEffect(() => {
    for (const p of PRODUCTS) {
      const texture = labelsRef.current[p.id];
      if (!texture) continue;
      drawLabel(texture.image as HTMLCanvasElement, p.color, p.id, p.name, prices[p.id] ?? p.priceCents);
      texture.needsUpdate = true;
    }
  }, [prices]);

  useEffect(() => {
    for (const box of boxesRef.current) {''')

# Product card
s = swap(s, "          <div style={{ fontSize: 20, fontWeight: 700 }}>{selected.name}</div>\n",
'''          <div key={selected.id} style={{ position: "relative", width: 96, height: 96, borderRadius: 12,
            overflow: "hidden", display: "grid", placeItems: "center", fontSize: 56, marginBottom: 8,
            background: "#f1f1f1" }}>
            {INFO[selected.id]?.icon}
            <img src={`/products/${selected.id}.jpg`} alt={selected.name}
              onError={(e) => { e.currentTarget.style.display = "none"; }}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#222" }}>{selected.name}</div>
          <div style={{ color: "#555", marginTop: 4 }}>{INFO[selected.id]?.about}</div>
''')

INFO.write_text(info)
STORE.write_text(s)
print("Done. Refresh the shop.")
