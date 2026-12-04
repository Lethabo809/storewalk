// The welcome panel at the sliding doors, and the sound choice. Built with plain DOM.
import { setSoundMode, hasSongs, type SoundMode } from "./shopSound";

const AISLE_NAMES = ["🥬 Fresh produce", "🥩 Butchery", "🍞 Bakery", "🥛 Dairy", "🧊 Frozen", "🥫 Pantry"];

function panel(title: string, sub: string, items: [string, () => void][], back?: () => void) {
  document.getElementById("sw-panel")?.remove();
  const wrap = document.createElement("div");
  wrap.id = "sw-panel";
  Object.assign(wrap.style, {
    position: "fixed", inset: "0", zIndex: "2000", display: "flex", alignItems: "center",
    justifyContent: "center", background: "rgba(0,0,0,0.45)", font: "16px system-ui, sans-serif",
  });
  const card = document.createElement("div");
  Object.assign(card.style, {
    background: "#fff", color: "#1b1b1b", borderRadius: "18px", padding: "22px",
    width: "min(92vw, 380px)", maxHeight: "86vh", overflowY: "auto", boxShadow: "0 12px 40px rgba(0,0,0,0.4)",
  });
  const h = document.createElement("div");
  h.textContent = title;
  Object.assign(h.style, { fontWeight: "700", fontSize: "22px", marginBottom: "4px" });
  const p = document.createElement("div");
  p.textContent = sub;
  Object.assign(p.style, { color: "#555", marginBottom: "14px", fontSize: "14px" });
  card.append(h, p);
  const add = (label: string, fn: () => void, plain = false) => {
    const b = document.createElement("button");
    b.textContent = label;
    Object.assign(b.style, {
      display: "block", width: "100%", textAlign: "left", padding: "14px 16px", marginTop: "10px",
      border: plain ? "none" : "2px solid #1b5e20", borderRadius: "12px", cursor: "pointer",
      background: plain ? "transparent" : "#f1f8f1", color: plain ? "#555" : "#1b5e20",
      font: "600 16px system-ui, sans-serif",
    });
    b.onclick = fn;
    card.appendChild(b);
  };
  for (const [label, fn] of items) add(label, fn);
  if (back) add("← Back", back, true);
  wrap.appendChild(card);
  document.body.appendChild(wrap);
}

export const closePanel = () => document.getElementById("sw-panel")?.remove();

export function showSoundMenu(onDone?: () => void) {
  const pick = (m: SoundMode) => () => {
    setSoundMode(m);
    closePanel();
    onDone?.();
  };
  panel(
    "Choose your sound",
    hasSongs() ? "How do you want to shop?" : "No songs added yet, so you will hear simple shop music.",
    [
      ["🔇 Shop in silence", pick("silent")],
      ["🎵 Shop with music", pick("music")],
      ["🎵🗣️ Shop with store voices and music", pick("voices")],
    ]
  );
}

export function showWelcome(goToAisle: (i: number) => void, onDone: () => void) {
  const sound = (after?: () => void) => showSoundMenu(() => { after?.(); onDone(); });
  const start = () => panel("Welcome to StoreWalk", "Choose how you want to shop", [
    ["🧭 Go directly to an aisle", () => pickAisle()],
    ["🚶 Walk in and look around", () => sound()],
  ]);
  const pickAisle = () => panel(
    "Which aisle?", "Pick where you want to start",
    AISLE_NAMES.map((n, i): [string, () => void] => [n, () => sound(() => goToAisle(i))]),
    start
  );
  start();
}
