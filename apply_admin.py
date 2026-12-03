#!/usr/bin/env python3
"""Adds /admin to StoreWalk. Run from the storewalk folder."""
import re
from pathlib import Path

MAIN = Path("backend/main.py")
STORE = Path("frontend/src/components/Store.tsx")
REQ = Path("backend/requirements.txt")
ADMIN = Path("frontend/src/app/admin/page.tsx")


def sub(text, pattern, new, label, count=1):
    out, n = re.subn(pattern, lambda m: new, text, count=count, flags=re.S)
    if n == 0:
        raise SystemExit(f"Could not find: {label}. Nothing was changed.")
    return out


def lit(text, old, new, count=1):
    return sub(text, re.escape(old), new, old, count)


ADMIN_API = r'''

# ---------- Admin ----------

class PriceChange(BaseModel):
    price_cents: int = Field(ge=1, le=10_000_000)


class StockChange(BaseModel):
    delta: int = Field(ge=-999, le=999)


class StatusChange(BaseModel):
    status: Literal["placed", "picking", "delivered"]


def price_list(db) -> dict[str, int]:
    return {p.id: p.price_cents for p in db.scalars(select(Product))}


async def change_product(product_id: str, *conditions, **values) -> dict:
    with SessionLocal() as db:
        if db.get(Product, product_id) is None:
            raise HTTPException(404, "Unknown product")
        result = db.execute(
            update(Product).where(Product.id == product_id, *conditions).values(**values)
        )
        if result.rowcount == 0:
            db.rollback()
            raise HTTPException(409, "Not enough stock on the shelf")
        db.commit()
        stock, prices = shelf(db), price_list(db)
    await broadcast_stock(stock)
    await broadcast({"type": "prices", "prices": prices})
    return {"ok": True}


@app.patch("/api/admin/products/{product_id}/price")
async def set_price(product_id: str, body: PriceChange):
    return await change_product(product_id, price_cents=body.price_cents)


@app.post("/api/admin/products/{product_id}/stock")
async def adjust_stock(product_id: str, body: StockChange):
    return await change_product(
        product_id, Product.stock + body.delta >= 0, stock=Product.stock + body.delta
    )


@app.post("/api/admin/products/{product_id}/restock")
async def restock(product_id: str):
    return await change_product(product_id, stock=Product.initial_stock)


@app.patch("/api/admin/orders/{order_id}")
def set_status(order_id: int, body: StatusChange):
    with SessionLocal() as db:
        order = db.get(Order, order_id)
        if order is None:
            raise HTTPException(404, "Unknown order")
        order.status = body.status
        db.commit()
        return order_dict(order)
'''

PAGE = r'''"use client";

import { useCallback, useEffect, useState } from "react";

type Product = { id: string; name: string; price_cents: number; weight: string; stock: number };
type Order = {
  id: string;
  created_at: string;
  status: string;
  total_cents: number;
  lines: { product_id: string; name: string; qty: number }[];
};

const api = (path: string, init?: RequestInit) =>
  fetch(`http://${window.location.hostname}:8000${path}`, init);

const money = (cents: number) => `R ${(cents / 100).toFixed(2)}`;

const cell = { padding: "8px 10px", borderBottom: "1px solid #ddd", textAlign: "left" as const };
const btn = { padding: "6px 10px", marginRight: 6, borderRadius: 6, border: "1px solid #1b5e20",
  background: "#fff", color: "#1b5e20", cursor: "pointer" };
const input = { width: 80, padding: 6, marginRight: 6, borderRadius: 6, border: "1px solid #999",
  background: "#fff", color: "#222" };

export default function Admin() {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [p, o] = await Promise.all([api("/api/products"), api("/api/orders")]);
      if (!p.ok || !o.ok) throw new Error();
      setProducts(await p.json());
      setOrders(((await o.json()) as Order[]).reverse());
    } catch {
      setError("Can't reach the server");
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);

  const send = async (method: string, path: string, body?: object) => {
    setError("");
    try {
      const res = await api(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) {
        const data = await res.json();
        setError(typeof data.detail === "string" ? data.detail : "That value is not allowed");
      }
      await load();
    } catch {
      setError("Can't reach the server");
    }
  };

  const savePrice = (id: string) => {
    const cents = Math.round(Number((prices[id] ?? "").replace(",", ".")) * 100);
    if (!(cents > 0)) return setError("Enter a price above zero");
    send("PATCH", `/api/admin/products/${id}/price`, { price_cents: cents });
    setPrices((v) => ({ ...v, [id]: "" }));
  };

  const adjust = (id: string, sign: 1 | -1) => {
    const n = Number(amounts[id] || 1);
    if (!Number.isInteger(n) || n < 1) return setError("Enter a whole number above zero");
    send("POST", `/api/admin/products/${id}/stock`, { delta: sign * n });
  };

  return (
    <main style={{ position: "fixed", inset: 0, overflow: "auto", padding: 20,
      background: "#fff", color: "#222", fontFamily: "sans-serif" }}>
      <h1>StoreWalk admin</h1>
      {error && <p style={{ color: "#b71c1c", fontWeight: 600 }}>{error}</p>}

      <h2>Products</h2>
      <table style={{ borderCollapse: "collapse", marginBottom: 32 }}>
        <thead>
          <tr>
            {["Product", "Price", "New price (R)", "On shelf", "Add or remove", ""].map((h, i) => (
              <th key={i} style={cell}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id}>
              <td style={cell}>{p.name} ({p.weight})</td>
              <td style={cell}>{money(p.price_cents)}</td>
              <td style={cell}>
                <input style={input} inputMode="decimal" value={prices[p.id] ?? ""}
                  onChange={(e) => setPrices((v) => ({ ...v, [p.id]: e.target.value }))} />
                <button style={btn} onClick={() => savePrice(p.id)}>Save</button>
              </td>
              <td style={cell}>{p.stock}</td>
              <td style={cell}>
                <input style={input} inputMode="numeric" placeholder="1" value={amounts[p.id] ?? ""}
                  onChange={(e) => setAmounts((v) => ({ ...v, [p.id]: e.target.value }))} />
                <button style={btn} onClick={() => adjust(p.id, 1)}>Add</button>
                <button style={btn} onClick={() => adjust(p.id, -1)}>Remove</button>
              </td>
              <td style={cell}>
                <button style={btn} onClick={() => send("POST", `/api/admin/products/${p.id}/restock`)}>
                  Restock
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Orders</h2>
      {orders.length === 0 ? <p>No orders yet.</p> : (
        <table style={{ borderCollapse: "collapse" }}>
          <thead>
            <tr>
              {["Order", "Placed", "Items", "Total", "Status"].map((h) => (
                <th key={h} style={cell}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td style={cell}>{o.id}</td>
                <td style={cell}>{new Date(o.created_at).toLocaleString("en-ZA")}</td>
                <td style={cell}>{o.lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}</td>
                <td style={cell}>{money(o.total_cents)}</td>
                <td style={cell}>
                  <select style={{ ...input, width: 120 }} value={o.status}
                    onChange={(e) =>
                      send("PATCH", `/api/admin/orders/${o.id.slice(1)}`, { status: e.target.value })
                    }>
                    <option value="placed">placed</option>
                    <option value="picking">picking</option>
                    <option value="delivered">delivered</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
'''

main = MAIN.read_text()
store = STORE.read_text()
if "/api/admin/" in main:
    raise SystemExit("Admin is already applied.")

# Backend: swap the old test restock route for the admin routes
main = lit(main, "from datetime import datetime, timedelta, timezone\n",
           "from datetime import datetime, timedelta, timezone\nfrom typing import Literal\n")
main = sub(main, r'@app\.post\("/api/products/\{product_id\}/restock"\).*?(?=@app\.websocket)',
           "", "old restock route")
main = main.rstrip() + "\n" + ADMIN_API

# Shop: remove the Restock button and read prices from the database
store = sub(store, r"[ \t]*<button onClick=\{\(\) => restock\(selected\.id\)\}.*?</button>\n",
            "", "Restock button")
store = sub(store, r"  const restock = async.*?(?=  const R = 50;)", "", "restock function")
store = store.replace("p.priceCents", "priceOf(p)").replace("selected.priceCents", "priceOf(selected)")
store = lit(store, "  const selected = PRODUCTS.find",
            "  const [prices, setPrices] = useState<Record<string, number>>({});\n"
            "  const priceOf = (p: { id: string; priceCents: number }) => prices[p.id] ?? p.priceCents;\n"
            "  const selected = PRODUCTS.find")
store = lit(store, ".then((rows: { id: string; stock: number }[]) =>\n        setStock(",
            ".then((rows: { id: string; stock: number; price_cents: number }[]) => {\n"
            "        setPrices(Object.fromEntries(rows.map((r) => [r.id, r.price_cents])));\n"
            "        setStock(")
store = sub(store, r"\[r\.id, r\.stock\]\)\) \}\)\)\n      \)",
            "[r.id, r.stock])) }));\n      })", "end of product loading")
store = lit(store, 'if (msg.type === "stock") setStock(msg.stock);',
            'if (msg.type === "stock") setStock(msg.stock);\n'
            '        if (msg.type === "prices") setPrices(msg.prices);')

# Everything matched, so write
MAIN.write_text(main)
STORE.write_text(store)
ADMIN.parent.mkdir(parents=True, exist_ok=True)
ADMIN.write_text(PAGE)
req = REQ.read_text().split()
for dep in ["sqlalchemy", "psycopg[binary]"]:
    if not any(r.lower().startswith(dep.split("[")[0]) for r in req):
        req.append(dep)
REQ.write_text("\n".join(req) + "\n")
print("Done. Restart the backend, then open http://localhost:3000/admin")
