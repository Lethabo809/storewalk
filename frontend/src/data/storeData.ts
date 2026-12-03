// All store data lives here. The 3D scene only reads from this file.
// Later, these lists will come from the database instead.

export type Product = {
  id: string;
  name: string;
  priceCents: number; // prices in cents, as in the database design
  weight: string;
  stock: number;
  color: number; // placeholder box colour until real product images exist
};

// One place on a shelf where one product sits.
export type Slot = {
  id: string;
  productId: string;
  side: -1 | 1; // left or right side of the aisle
  bay: number; // 0-5, distance down the aisle
  level: number; // 0-2, bottom to top shelf
  index: number; // 0-3, position along the shelf
};

export const PRODUCTS: Product[] = [
  { id: "p1", name: "Tomatoes", priceCents: 2499, weight: "500 g", stock: 8, color: 0xd9381e },
  { id: "p2", name: "Bananas", priceCents: 2299, weight: "1 kg", stock: 8, color: 0xf2c94c },
  { id: "p3", name: "Green apples", priceCents: 3499, weight: "1 kg", stock: 8, color: 0x7cb342 },
  { id: "p4", name: "Carrots", priceCents: 1999, weight: "1 kg", stock: 8, color: 0xf2994a },
  { id: "p5", name: "Spinach bunch", priceCents: 1499, weight: "250 g", stock: 8, color: 0x2e7d32 },
  { id: "p6", name: "Onions", priceCents: 2199, weight: "1 kg", stock: 8, color: 0xb08968 },
];

// Built once, using the same pattern as before, so the store looks identical.
// The result is a plain list: "this slot holds this product".
function buildSlots(): Slot[] {
  const slots: Slot[] = [];
  for (const side of [-1, 1] as const) {
    for (let bay = 0; bay < 6; bay++) {
      for (let level = 0; level < 3; level++) {
        for (let index = 0; index < 4; index++) {
          const p = (bay + level + index + (side > 0 ? 1 : 0)) % PRODUCTS.length;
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
}

export const SLOTS: Slot[] = buildSlots();

// Which boxes disappear first? Each slot gets a fixed "rank" within its product,
// in a scattered (but always the same) order. A product with stock N shows the
// slots ranked 0..N-1, so boxes vanish spread across the store, not in one corner.
function scatter(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return h >>> 0;
}

function buildRanks(): Record<string, number> {
  const ranks: Record<string, number> = {};
  for (const product of PRODUCTS) {
    SLOTS.filter((s) => s.productId === product.id)
      .sort((a, b) => scatter(a.id) - scatter(b.id))
      .forEach((slot, rank) => { ranks[slot.id] = rank; });
  }
  return ranks;
}

export const SLOT_RANK: Record<string, number> = buildRanks();
