"use client";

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
          `${process.env.NEXT_PUBLIC_API_URL ?? "http://" + window.location.hostname + ":8000"}/api/orders/${order.replace("o", "")}/status`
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
