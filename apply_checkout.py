from pathlib import Path

MAIN = Path("backend/main.py")
STORE = Path("frontend/src/components/Store.tsx")
ADMIN = Path("frontend/src/app/admin/page.tsx")
PAGE_FILE = Path("frontend/src/app/checkout/page.tsx")
m, s, a = MAIN.read_text(), STORE.read_text(), ADMIN.read_text()
if "customer_name" in m:
    raise SystemExit("Checkout is already added.")

def swap(text, old, new):
    if old not in text:
        raise SystemExit(f"Could not find: {old!r}. Nothing was changed.")
    return text.replace(old, new, 1)

# Backend: store customer details on each order
m = swap(m, "    total_cents: Mapped[int] = mapped_column(Integer)\n    lines:",
         '    total_cents: Mapped[int] = mapped_column(Integer)\n'
         '    customer_name: Mapped[str] = mapped_column(String, default="")\n'
         '    phone: Mapped[str] = mapped_column(String, default="")\n'
         '    address: Mapped[str] = mapped_column(String, default="")\n    lines:')
m = swap(m, "    Base.metadata.create_all(engine)\n", """    Base.metadata.create_all(engine)
    # create_all does not add columns to a table that already exists
    have = {c["name"] for c in inspect(engine).get_columns("orders")}
    with engine.begin() as conn:
        for column in ("customer_name", "phone", "address"):
            if column not in have:
                conn.execute(text(f"ALTER TABLE orders ADD COLUMN {column} VARCHAR NOT NULL DEFAULT ''"))
""")
m = swap(m, "    func,\n", "    func,\n    inspect,\n    text,\n") if "    func,\n" in m else \
    swap(m, "    delete,\n", "    delete,\n    inspect,\n    text,\n")
m = swap(m, "class OrderRequest(BaseModel):\n    client_id: str\n", """class OrderRequest(BaseModel):
    model_config = {"str_strip_whitespace": True}
    client_id: str
    customer_name: str = Field(min_length=2, max_length=80)
    phone: str = Field(pattern=r"^\\+?[0-9 ]{9,15}$")
    address: str = Field(min_length=5, max_length=200)
""")
m = swap(m, '        "total_cents": order.total_cents,\n', '        "total_cents": order.total_cents,\n'
         '        "customer_name": order.customer_name,\n        "phone": order.phone,\n'
         '        "address": order.address,\n')
m = swap(m, '            status="placed",\n', '            status="placed",\n'
         '            customer_name=body.customer_name,\n            phone=body.phone,\n'
         '            address=body.address,\n')

# Shop: the button now opens the checkout page
start = s.index("  const placeOrder = async")
end = s.index("  const R = 50;")
s = s[:start] + """  const placeOrder = () => {
    if (trolleyCount > 0) window.location.href = "/checkout";
  };

""" + s[end:]
s = swap(s, "              Place order\n", "              Checkout\n")

# Admin: show who ordered
a = swap(a, "  total_cents: number;\n  lines:",
         "  total_cents: number;\n  customer_name: string;\n  phone: string;\n  address: string;\n  lines:")
a = swap(a, '["Order", "Placed", "Items",', '["Order", "Placed", "Customer", "Items",')
a = swap(a, "                <td style={cell}>{o.lines.map",
         "                <td style={cell}>{o.customer_name}<br />{o.phone}<br />{o.address}</td>\n"
         "                <td style={cell}>{o.lines.map")

PAGE = r'''"use client";

import { useEffect, useState } from "react";

type Product = { id: string; name: string; price_cents: number };
type Order = {
  id: string; customer_name: string; phone: string; address: string; total_cents: number;
  lines: { product_id: string; name: string; qty: number; price_cents: number }[];
};

const api = (path: string, init?: RequestInit) =>
  fetch(`http://${window.location.hostname}:8000${path}`, init);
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
      if (res.ok) setOrder(data);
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
        <a href="/" style={{ color: "#1b5e20" }}>Back to the shop</a>
      </div>
    </main>
  );
}
'''

MAIN.write_text(m)
STORE.write_text(s)
ADMIN.write_text(a)
PAGE_FILE.parent.mkdir(parents=True, exist_ok=True)
PAGE_FILE.write_text(PAGE)
print("Done. Restart the backend and refresh the shop.")
