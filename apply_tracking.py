from pathlib import Path
import re

MAIN = Path("backend/main.py")
STORE = Path("frontend/src/components/Store.tsx")
ADMIN = Path("frontend/src/app/admin/page.tsx")
CHECKOUT = Path("frontend/src/app/checkout/page.tsx")
TRACK = Path("frontend/src/app/track/page.tsx")
m, s, a, c = [p.read_text() for p in (MAIN, STORE, ADMIN, CHECKOUT)]
if "on_the_way" in m:
    raise SystemExit("Tracking is already added.")

def swap(text, old, new):
    if old not in text:
        raise SystemExit(f"Could not find: {old!r}. Nothing was changed.")
    return text.replace(old, new, 1)

# Backend
m = swap(m, 'status: Literal["placed", "picking", "delivered"]',
         'status: Literal["placed", "packing", "packed", "finding_driver",\n'
         '                    "driver_found", "collecting", "on_the_way", "delivered"]')
m = swap(m, "    with engine.begin() as conn:\n", "    with engine.begin() as conn:\n"
         "        conn.execute(text(\"UPDATE orders SET status = 'packing' WHERE status = 'picking'\"))\n")
m = m.rstrip() + '''


# Public tracking: returns the status only, no customer details
@app.get("/api/orders/{order_id}/status")
def order_status(order_id: int):
    with SessionLocal() as db:
        order = db.get(Order, order_id)
        if order is None:
            raise HTTPException(404, "Unknown order")
        return {"status": order.status}
'''

# Admin dropdown
a, n = re.subn(r'<option value="placed">.*?<option value="delivered">delivered</option>', lambda _: '''{["placed", "packing", "packed", "finding_driver", "driver_found", "collecting",
                      "on_the_way", "delivered"].map((v) => (
                      <option key={v} value={v}>{v.replaceAll("_", " ")}</option>
                    ))}''', a, flags=re.S)
if not n:
    raise SystemExit("Could not find the status list. Nothing was changed.")
a = swap(a, "width: 120 }}", "width: 160 }}")

# Checkout: remember the order and link to tracking
c = swap(c, "if (res.ok) setOrder(data);", '''if (res.ok) {
        localStorage.setItem("storewalk-order", data.id);
        setOrder(data);
      }''')
c = swap(c, '        <a href="/" style', '''        {order && (
          <p><a href={`/track?order=${order.id}`} style={{ color: "#1b5e20", fontWeight: 700 }}>
            Track your order
          </a></p>
        )}
        <a href="/" style''')

# Shop header link
s = swap(s, "        <button onClick={() => { setShowTrolley(true)",
         '        <a href="/track" style={{ marginLeft: "auto", marginRight: 12, fontSize: 14, color: "#1b5e20" }}>\n'
         '          Track order\n        </a>\n'
         "        <button onClick={() => { setShowTrolley(true)")

PAGE = r'''"use client";

import { useEffect, useState } from "react";

const STEPS = [
  ["placed", "Order placed"],
  ["packing", "Packing"],
  ["packed", "Done packing"],
  ["finding_driver", "Locating driver"],
  ["driver_found", "Driver found"],
  ["collecting", "Collecting order"],
  ["on_the_way", "On the way to you"],
  ["delivered", "Delivered"],
];

export default function Track() {
  const [id, setId] = useState("");
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("Loading...");

  useEffect(() => {
    const order = new URLSearchParams(window.location.search).get("order")
      ?? localStorage.getItem("storewalk-order");
    if (!order) {
      setMessage("You have no order to track yet.");
      return;
    }
    setId(order);
    const load = async () => {
      try {
        const res = await fetch(
          `http://${window.location.hostname}:8000/api/orders/${order.replace("o", "")}/status`
        );
        if (!res.ok) return setMessage("Order not found.");
        setStatus((await res.json()).status);
        setMessage("");
      } catch {
        setMessage("Can't reach the server");
      }
    };
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, []);

  const current = STEPS.findIndex(([key]) => key === status);

  return (
    <main style={{ position: "fixed", inset: 0, overflow: "auto", background: "#fff", color: "#222",
      fontFamily: "sans-serif" }}>
      <div style={{ maxWidth: 480, margin: "0 auto", padding: 20 }}>
        <h1 style={{ color: "#1b5e20" }}>Order {id}</h1>
        {message && <p>{message}</p>}
        {current >= 0 && STEPS.map(([key, label], i) => (
          <div key={key} style={{ display: "flex", gap: 12, alignItems: "center", padding: "8px 0",
            fontWeight: i === current ? 700 : 400, color: i <= current ? "#1b5e20" : "#999" }}>
            <span style={{ width: 24, height: 24, borderRadius: "50%", display: "grid", placeItems: "center",
              border: "2px solid", background: i <= current ? "#1b5e20" : "#fff",
              color: i <= current ? "#fff" : "#999", fontSize: 13 }}>
              {i < current ? "✓" : i + 1}
            </span>
            {label}
          </div>
        ))}
        <p><a href="/" style={{ color: "#1b5e20" }}>Back to the shop</a></p>
      </div>
    </main>
  );
}
'''

for p, text in zip((MAIN, STORE, ADMIN, CHECKOUT), (m, s, a, c)):
    p.write_text(text)
TRACK.parent.mkdir(parents=True, exist_ok=True)
TRACK.write_text(PAGE)
print("Done. Restart the backend and refresh the shop.")
