import Link from "next/link";

export default function Landing() {
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "24px",
        padding: "24px",
        textAlign: "center",
        background: "#0f172a",
        color: "#f8fafc",
      }}
    >
      <h1 style={{ fontSize: "2.5rem", fontWeight: 700 }}>StoreWalk</h1>
      <p style={{ fontSize: "1.25rem", opacity: 0.85 }}>
        Shop like you&apos;re there.
      </p>

      <Link
        href="/shop"
        style={{
          padding: "14px 32px",
          borderRadius: "999px",
          background: "#22c55e",
          color: "#052e16",
          fontWeight: 600,
          fontSize: "1.1rem",
          textDecoration: "none",
        }}
      >
        Start Shopping
      </Link>

      <ul
        style={{
          listStyle: "none",
          padding: 0,
          marginTop: "16px",
          display: "grid",
          gap: "8px",
          opacity: 0.75,
        }}
      >
        <li>Walk the aisles</li>
        <li>Tap a product to inspect it</li>
        <li>Buy straight from the shelf</li>
      </ul>
    </main>
  );
}
