"use client";

import { useCallback, useEffect, useState } from "react";

type Product = { id: string; name: string; price_cents: number; weight: string; stock: number };
type Order = {
  id: string;
  created_at: string;
  status: string;
  total_cents: number;
  customer_name: string;
  phone: string;
  address: string;
  lines: { product_id: string; name: string; qty: number }[];
};

const api = (path: string, init?: RequestInit) =>
  fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://" + window.location.hostname + ":8000"}${path}`, init);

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
              {["Order", "Placed", "Customer", "Items", "Total", "Status"].map((h) => (
                <th key={h} style={cell}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td style={cell}>{o.id}</td>
                <td style={cell}>{new Date(o.created_at).toLocaleString("en-ZA")}</td>
                <td style={cell}>{o.customer_name}<br />{o.phone}<br />{o.address}</td>
                <td style={cell}>{o.lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}</td>
                <td style={cell}>{money(o.total_cents)}</td>
                <td style={cell}>
                  <select style={{ ...input, width: 160 }} value={o.status}
                    onChange={(e) =>
                      send("PATCH", `/api/admin/orders/${o.id.slice(1)}`, { status: e.target.value })
                    }>
                    {["placed", "packing", "packed", "finding_driver", "driver_found", "collecting",
                      "on_the_way", "delivered"].map((v) => (
                      <option key={v} value={v}>{v.replaceAll("_", " ")}</option>
                    ))}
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
