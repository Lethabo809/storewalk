"use client";

import { useEffect, useState } from "react";

type Product = { id: string; name: string; price_cents: number };
type Order = {
  id: string; customer_name: string; phone: string; address: string; total_cents: number;
  lines: { product_id: string; name: string; qty: number; price_cents: number }[];
};

const api = (path: string, init?: RequestInit) =>
  fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://" + window.location.hostname + ":8000"}${path}`, init);
const money = (cents: number) => `R ${(cents / 100).toFixed(2)}`;
const field = { display: "block", width: "100%", boxSizing: "border-box" as const, padding: 10,
  margin: "4px 0 12px", borderRadius: 8, border: "1px solid #999", fontSize: 16,
  background: "#fff", color: "#222" };
const row = { display: "flex", justifyContent: "space-between", padding: "4px 0" };

export default function Checkout() {
  const [lines, setLines] = useState<Order["lines"] | null>(null);
  const [form, setForm] = useState({ customer_name: "", phone: "", address: "" });
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const id = sessionStorage.getItem("storewalk-client");
    if (!id) {
      setLines([]);
      return;
    }
    Promise.all([api("/api/products"), api(`/api/trolley/${id}`)])
      .then(async ([p, t]) => {
        const products: Product[] = await p.json();
        const { trolley } = await t.json();
        setLines(products.filter((x) => trolley[x.id]).map((x) => ({
          product_id: x.id, name: x.name, price_cents: x.price_cents, qty: trolley[x.id],
        })));
      })
      .catch(() => setError("Can't reach the server"));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await api("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: sessionStorage.getItem("storewalk-client"), ...form }),
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem("storewalk-order", data.id);
        setOrder(data);
      }
      else setError(typeof data.detail === "string" ? data.detail : "Check your name, phone number and address");
    } catch {
      setError("Can't reach the server");
    }
    setBusy(false);
  };

  const shown = order?.lines ?? lines ?? [];
  const total = order?.total_cents ?? shown.reduce((n, l) => n + l.qty * l.price_cents, 0);

  return (
    <main style={{ position: "fixed", inset: 0, overflow: "auto", background: "#fff", color: "#222",
      fontFamily: "sans-serif" }}>
      <div style={{ maxWidth: 480, margin: "0 auto", padding: 20 }}>
        <h1 style={{ color: "#1b5e20" }}>{order ? "Order confirmed" : "Checkout"}</h1>
        {order && (
          <p>
            Thanks, {order.customer_name}. Your order number is <b>{order.id}</b>.<br />
            {order.address} · {order.phone}<br />
            <small>This is a prototype, so nothing will be delivered or charged.</small>
          </p>
        )}
        {shown.map((l) => (
          <div key={l.product_id} style={row}>
            <span>{l.qty} × {l.name}</span>
            <span>{money(l.qty * l.price_cents)}</span>
          </div>
        ))}
        {shown.length > 0 && (
          <div style={{ ...row, fontWeight: 700, borderTop: "1px solid #ccc", marginBottom: 16 }}>
            <span>Total</span><span>{money(total)}</span>
          </div>
        )}
        {error && <p style={{ color: "#b71c1c" }}>{error}</p>}
        {!order && lines?.length === 0 && <p>Your trolley is empty.</p>}
        {!order && shown.length > 0 && (
          <form onSubmit={submit}>
            {([["customer_name", "Name", "name"], ["phone", "Phone", "tel"],
              ["address", "Delivery address", "street-address"]] as const).map(([key, label, auto]) => (
              <label key={key}>
                {label}
                <input required style={field} autoComplete={auto} value={form[key]}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} />
              </label>
            ))}
            <button disabled={busy} style={{ ...field, background: "#1b5e20", color: "#fff", border: "none" }}>
              Place order
            </button>
          </form>
        )}
        {order && (
          <p><a href={`/track?order=${order.id}`} style={{ color: "#1b5e20", fontWeight: 700 }}>
            Track your order
          </a></p>
        )}
        <a href="/" style={{ color: "#1b5e20" }}>Back to the shop</a>
      </div>
    </main>
  );
}
