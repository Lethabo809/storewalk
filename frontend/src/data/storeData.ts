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
  aisle: number; // 0 = produce, 1 = meat and fish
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
  { id: "m1", name: "Chicken pieces", priceCents: 7999, weight: "1 kg", stock: 8, color: 0xf6c7a8 },
  { id: "m2", name: "Boerewors", priceCents: 5999, weight: "500 g", stock: 8, color: 0x8e3b2f },
  { id: "m3", name: "Oxtail", priceCents: 18999, weight: "1 kg", stock: 8, color: 0x5d1f1a },
  { id: "m4", name: "Beef steak", priceCents: 9999, weight: "500 g", stock: 8, color: 0xb71c1c },
  { id: "m5", name: "Pork chops", priceCents: 6499, weight: "500 g", stock: 8, color: 0xe57373 },
  { id: "m6", name: "Hake fillets", priceCents: 8999, weight: "600 g", stock: 8, color: 0x90caf9 },
  { id: "b1", name: "White bread", priceCents: 1899, weight: "700 g", stock: 8, color: 0xf5deb3 },
  { id: "b2", name: "Brown bread", priceCents: 1799, weight: "700 g", stock: 8, color: 0xa0692d },
  { id: "b3", name: "Bread rolls", priceCents: 2499, weight: "6 pack", stock: 8, color: 0xd9a35f },
  { id: "b4", name: "Muffins", priceCents: 3999, weight: "4 pack", stock: 8, color: 0x6d4c41 },
  { id: "b5", name: "Croissants", priceCents: 4999, weight: "4 pack", stock: 8, color: 0xe8b04b },
  { id: "b6", name: "Scones", priceCents: 3499, weight: "6 pack", stock: 8, color: 0xf0d9a0 },
  { id: "d1", name: "Full cream milk", priceCents: 3499, weight: "2 L", stock: 8, color: 0xffffff },
  { id: "d2", name: "Amasi", priceCents: 3999, weight: "2 L", stock: 8, color: 0x1e88e5 },
  { id: "d3", name: "Cheddar cheese", priceCents: 8999, weight: "800 g", stock: 8, color: 0xffb300 },
  { id: "d4", name: "Yoghurt", priceCents: 2999, weight: "1 kg", stock: 8, color: 0xf48fb1 },
  { id: "d5", name: "Butter", priceCents: 5999, weight: "500 g", stock: 8, color: 0xfff176 },
  { id: "d6", name: "Eggs", priceCents: 5499, weight: "18 pack", stock: 8, color: 0xbcaaa4 },
  { id: "f1", name: "Frozen chips", priceCents: 4499, weight: "1 kg", stock: 8, color: 0xffd54f },
  { id: "f2", name: "Frozen veg", priceCents: 3499, weight: "1 kg", stock: 8, color: 0x66bb6a },
  { id: "f3", name: "Fish fingers", priceCents: 5999, weight: "400 g", stock: 8, color: 0xff8a65 },
  { id: "f4", name: "Ice cream", priceCents: 6999, weight: "2 L", stock: 8, color: 0xce93d8 },
  { id: "f5", name: "Frozen pizza", priceCents: 7499, weight: "500 g", stock: 8, color: 0xef5350 },
  { id: "f6", name: "Chicken nuggets", priceCents: 6499, weight: "400 g", stock: 8, color: 0xd4a056 },
  { id: "g1", name: "Maize meal", priceCents: 5999, weight: "5 kg", stock: 8, color: 0xfafafa },
  { id: "g2", name: "Rice", priceCents: 4499, weight: "2 kg", stock: 8, color: 0xfff3c4 },
  { id: "g3", name: "Pasta", priceCents: 1699, weight: "500 g", stock: 8, color: 0xfbc02d },
  { id: "g4", name: "Cooking oil", priceCents: 6999, weight: "2 L", stock: 8, color: 0xc0ca33 },
  { id: "g5", name: "Sugar", priceCents: 5499, weight: "2.5 kg", stock: 8, color: 0x90a4ae },
  { id: "g6", name: "Baked beans", priceCents: 1599, weight: "410 g", stock: 8, color: 0x1565c0 },
];

// Built once, using the same pattern as before, so the store looks identical.
// The result is a plain list: "this slot holds this product".
function buildSlots(): Slot[] {
  const slots: Slot[] = [];
  for (const side of [-1, 1] as const) {
    for (let bay = 0; bay < 6; bay++) {
      for (let level = 0; level < 3; level++) {
        for (let index = 0; index < 4; index++) {
          const p = (bay + level + index + (side > 0 ? 1 : 0)) % 6; // the first six are produce
          slots.push({
            id: `s-${side}-${bay}-${level}-${index}`,
            productId: PRODUCTS[p].id,
            aisle: 0, side, bay, level, index,
          });
        }
      }
    }
  }
  // Meat and fish: a second aisle next to produce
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
  // Bakery: third aisle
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
  // Dairy: fourth aisle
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
  // Frozen (aisle 5) and pantry (aisle 6)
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
