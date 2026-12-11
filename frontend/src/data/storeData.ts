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
  { id: "p1", name: "Tomatoes", priceCents: 349, weight: "loose", stock: 8, color: 0xd9381e },
  { id: "p2", name: "Bananas", priceCents: 299, weight: "loose", stock: 8, color: 0xf2c94c },
  { id: "p3", name: "Green apples", priceCents: 799, weight: "loose", stock: 8, color: 0x7cb342 },
  { id: "p4", name: "Carrots", priceCents: 249, weight: "loose", stock: 8, color: 0xf2994a },
  { id: "p5", name: "Cabbage", priceCents: 2999, weight: "loose", stock: 8, color: 0x2e7d32 },
  { id: "p6", name: "Onions", priceCents: 349, weight: "loose", stock: 8, color: 0xb08968 },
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
  { id: "bk1", name: "White loaf", priceCents: 1899, weight: "700 g", stock: 12, color: 0xf5deb3 },
  { id: "bk2", name: "Brown loaf", priceCents: 1799, weight: "700 g", stock: 12, color: 0xa0692d },
  { id: "bk3", name: "Seeded loaf", priceCents: 3299, weight: "800 g", stock: 12, color: 0xb98a4e },
  { id: "bk4", name: "Nut bread", priceCents: 3999, weight: "600 g", stock: 12, color: 0x9c6b3c },
  { id: "bk5", name: "Blueberry muffin", priceCents: 1999, weight: "each", stock: 12, color: 0x5c6bc0 },
  { id: "bk6", name: "Chocolate muffin", priceCents: 2199, weight: "each", stock: 12, color: 0x4e342e },
  { id: "bk7", name: "Choc chip muffin", priceCents: 1999, weight: "each", stock: 12, color: 0x795548 },
  { id: "bk8", name: "Marshmallow cupcake", priceCents: 2499, weight: "each", stock: 12, color: 0xf48fb1 },
  { id: "bk9", name: "Carrot cake slice", priceCents: 3999, weight: "each", stock: 12, color: 0xef8a3c },
  { id: "bk10", name: "Chocolate cake slice", priceCents: 4499, weight: "each", stock: 12, color: 0x3e2723 },
  { id: "bu2", name: "Rump Steak", priceCents: 11999, weight: "500 g", stock: 10, color: 0xa52a2a },
  { id: "bu3", name: "Beef Chuck", priceCents: 9999, weight: "1 kg", stock: 10, color: 0x7b2020 },
  { id: "bu4", name: "Beef Stew", priceCents: 7999, weight: "500 g", stock: 10, color: 0x6d3b1f },
  { id: "bu5", name: "Back Bacon", priceCents: 5499, weight: "250 g", stock: 10, color: 0xd9776b },
  { id: "bu6", name: "Pork Sausages", priceCents: 6499, weight: "500 g", stock: 10, color: 0xc96a5a },
  { id: "bu8", name: "Whole Chicken", priceCents: 9999, weight: "each", stock: 10, color: 0xf0d0b8 },
  { id: "bu9", name: "Whole Hake", priceCents: 7499, weight: "each", stock: 10, color: 0xb0bec5 },
  { id: "ce1", name: "Corn Flakes", priceCents: 5499, weight: "500 g", stock: 12, color: 0xf2c14e },
  { id: "ce2", name: "Weet-Bix", priceCents: 6499, weight: "900 g", stock: 12, color: 0xd9a441 },
  { id: "ce3", name: "Cocoa Critters", priceCents: 4499, weight: "500 g", stock: 12, color: 0x6d4c41 },
  { id: "pa1", name: "Milk", priceCents: 1999, weight: "1 L", stock: 12, color: 0xffffff },
  { id: "pa2", name: "Koo Baked Beans", priceCents: 1699, weight: "410 g", stock: 12, color: 0x1565c0 },
  { id: "pa3", name: "Tin Fish", priceCents: 2799, weight: "400 g", stock: 12, color: 0xc62828 },
  { id: "pa4", name: "Ketchup", priceCents: 3999, weight: "700 ml", stock: 12, color: 0xb71c1c },
  { id: "pa5", name: "Mustard", priceCents: 2499, weight: "250 ml", stock: 12, color: 0xfbc02d },
  { id: "pa6", name: "Tabasco", priceCents: 4999, weight: "60 ml", stock: 12, color: 0xd84315 },
  { id: "pa7", name: "Pasta", priceCents: 1899, weight: "500 g", stock: 12, color: 0xf9a825 },
  { id: "sn1", name: "Pringles Original", priceCents: 3499, weight: "165 g", stock: 12, color: 0xe65100 },
  { id: "sn2", name: "Pringles Cheddar", priceCents: 3499, weight: "165 g", stock: 12, color: 0xe65100 },
  { id: "sn3", name: "Doritos", priceCents: 2299, weight: "145 g", stock: 12, color: 0xe65100 },
  { id: "sn4", name: "Doritos Flamin Hot", priceCents: 2299, weight: "145 g", stock: 12, color: 0xe65100 },
  { id: "sn5", name: "Lays Classic", priceCents: 2199, weight: "120 g", stock: 12, color: 0xe65100 },
  { id: "sn6", name: "Punga Chips", priceCents: 1499, weight: "100 g", stock: 12, color: 0xe65100 },
  { id: "sn7", name: "Oreo Cookies", priceCents: 2999, weight: "128 g", stock: 12, color: 0xe65100 },
  { id: "hh1", name: "Tide Laundry Detergent", priceCents: 8999, weight: "2 kg", stock: 12, color: 0x0288d1 },
  { id: "hh2", name: "Sunlight Dishwashing Liquid", priceCents: 3799, weight: "750 ml", stock: 12, color: 0x0288d1 },
  { id: "hh3", name: "Bleach", priceCents: 2899, weight: "750 ml", stock: 12, color: 0x0288d1 },
  { id: "hh4", name: "Flash Bathroom Spray", priceCents: 3999, weight: "500 ml", stock: 12, color: 0x0288d1 },
  { id: "hh5", name: "Cleaning Spray", priceCents: 3499, weight: "500 ml", stock: 12, color: 0x0288d1 },
  { id: "hh6", name: "Toilet Paper", priceCents: 6999, weight: "9 pack", stock: 12, color: 0x0288d1 },
  { id: "hh7", name: "Paper Towel", priceCents: 2099, weight: "1 roll", stock: 12, color: 0x0288d1 },
  { id: "hh8", name: "Sponge", priceCents: 999, weight: "each", stock: 12, color: 0x0288d1 },
  { id: "hh9", name: "Bucket", priceCents: 5999, weight: "10 L", stock: 12, color: 0x0288d1 },
  { id: "hh10", name: "Dustpan & Brush", priceCents: 4499, weight: "each", stock: 12, color: 0x0288d1 },
  { id: "cs1", name: "Hand Lotion", priceCents: 3999, weight: "200 ml", stock: 12, color: 0xd81b60 },
  { id: "cs2", name: "Nivea Body Lotion", priceCents: 6999, weight: "400 ml", stock: 12, color: 0xd81b60 },
  { id: "cs3", name: "Vaseline Cocoa Glow", priceCents: 6499, weight: "400 ml", stock: 12, color: 0xd81b60 },
  { id: "cs4", name: "Hair Brush", priceCents: 3499, weight: "each", stock: 12, color: 0xd81b60 },
  { id: "cs5", name: "Native Body Wash", priceCents: 11999, weight: "355 ml", stock: 12, color: 0xd81b60 },
  { id: "cs6", name: "Body Spray Perfume", priceCents: 5999, weight: "100 ml", stock: 12, color: 0xd81b60 },
  { id: "cs7", name: "Axe Extreme", priceCents: 4499, weight: "150 ml", stock: 12, color: 0xd81b60 },
  { id: "cs8", name: "Hand Sanitiser Spray", priceCents: 2999, weight: "100 ml", stock: 12, color: 0xd81b60 },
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
  { id: "p7", name: "Red apples", priceCents: 899, weight: "loose", stock: 8, color: 0xc62828 },
  { id: "p8", name: "Watermelon", priceCents: 6499, weight: "loose", stock: 8, color: 0x388e3c },
  { id: "p9", name: "Pineapple", priceCents: 3299, weight: "loose", stock: 8, color: 0xf9a825 },
  { id: "p10", name: "Lemons", priceCents: 499, weight: "loose", stock: 8, color: 0xfdd835 },
  { id: "p11", name: "Oranges", priceCents: 599, weight: "loose", stock: 8, color: 0xfb8c00 },
  { id: "p12", name: "Green pepper", priceCents: 899, weight: "loose", stock: 8, color: 0x388e3c },
  { id: "p13", name: "Red pepper", priceCents: 1099, weight: "loose", stock: 8, color: 0xd32f2f },
  { id: "k1", name: "Pepsi", priceCents: 1399, weight: "330 ml", stock: 24, color: 0x1565c0 },
  { id: "k2", name: "Cola", priceCents: 1399, weight: "330 ml", stock: 24, color: 0xc62828 },
  { id: "k3", name: "Soda", priceCents: 1299, weight: "330 ml", stock: 24, color: 0x757575 },
  { id: "k4", name: "Monster Zero Ultra", priceCents: 2499, weight: "500 ml", stock: 24, color: 0x212121 },
  { id: "k5", name: "Monster Pipeline Punch", priceCents: 2699, weight: "355 ml", stock: 24, color: 0x7b1fa2 },
  { id: "k6", name: "Fruit juice", priceCents: 2999, weight: "1 L", stock: 24, color: 0xfb8c00 },
  { id: "k7", name: "Red Bull", priceCents: 2599, weight: "250 ml", stock: 24, color: 0x1976d2 },
  { id: "k8", name: "Fanta Grape", priceCents: 1399, weight: "330 ml", stock: 24, color: 0x6a1b9a },
  { id: "k9", name: "Red Bull Green", priceCents: 2699, weight: "250 ml", stock: 24, color: 0x2e7d32 },
];

// SECTION LAYOUT: every product owns one fixed section of shelf.
// Each aisle has 6 products. Product 0-2 sit on the left side, 3-5 on the right.
// Each product gets 2 neighbouring bays (3 shelves x 4 spots x 2 bays = 24 spots).
//   left side : product 0 = bays 0-1, product 1 = bays 2-3, product 2 = bays 4-5
//   right side: product 3 = bays 0-1, product 4 = bays 2-3, product 5 = bays 4-5
// aisle number, id prefix (kept the same as before), first product in PRODUCTS
const AISLES: [number, string, number][] = [
  [0, "s", 0], [1, "m", 6], [2, "b", 12], [3, "d", 18], [4, "a4", 24], [5, "a5", 30],
];

function buildSlots(): Slot[] {
  const slots: Slot[] = [];
  for (const [aisle, prefix, first] of AISLES) {
    for (const side of [-1, 1] as const) {
      for (let bay = 0; bay < 6; bay++) {
        for (let level = 0; level < 3; level++) {
          for (let index = 0; index < 4; index++) {
            const k = (side < 0 ? 0 : 3) + Math.floor(bay / 2);
            slots.push({
              id: `${prefix}-${side}-${bay}-${level}-${index}`,
              productId: PRODUCTS[first + k].id,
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

// Which spots are filled first? A product with stock N shows the spots ranked 0..N-1.
// Order: the eye-level shelf first (8 spots = one full row, matching the usual stock
// of 8), then the bottom shelf, then the top shelf. Within a shelf, left to right.
// Extra stock after a restock keeps filling the next shelf, so it looks tidy.
const LEVEL_ORDER = [1, 0, 2];

function buildRanks(): Record<string, number> {
  const ranks: Record<string, number> = {};
  for (const product of PRODUCTS) {
    SLOTS.filter((s) => s.productId === product.id)
      .sort((a, b) =>
        LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level) ||
        a.bay - b.bay || a.index - b.index)
      .forEach((slot, rank) => { ranks[slot.id] = rank; });
  }
  return ranks;
}

export const SLOT_RANK: Record<string, number> = buildRanks();
