// Lists which product photos exist in public/products/ and which are missing.
// Run:  npm run photos
import fs from "node:fs";

const data = fs.readFileSync("src/data/storeData.ts", "utf8");
const products = [...data.matchAll(/id: "(\w+)", name: "([^"]+)"/g)].map((m) => ({ id: m[1], name: m[2] }));
const dir = "public/products";
const files = fs.existsSync(dir) ? fs.readdirSync(dir) : [];

let have = 0;
const missing = [];
for (const p of products) {
  const file = `${p.id}.jpg`;
  if (files.includes(file)) {
    have++;
    const kb = Math.round(fs.statSync(`${dir}/${file}`).size / 1024);
    if (kb > 400) console.log(`  big file: ${file} is ${kb} KB (aim for under 300 KB so phones load fast)`);
  } else {
    missing.push(`${file.padEnd(8)} ${p.name}`);
  }
}
const wrong = files.filter((f) => !/^\w+\.jpg$/.test(f) || !products.some((p) => f === `${p.id}.jpg`));
console.log(`\n${have} of ${products.length} photos in place.`);
if (missing.length) console.log("\nStill needed (save into frontend/public/products/):\n  " + missing.join("\n  "));
if (wrong.length) console.log("\nThese files don't match any product name, so they are ignored:\n  " + wrong.join("\n  "));
