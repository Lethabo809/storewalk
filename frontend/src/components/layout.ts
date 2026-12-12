// Where the produce section ends. z gets more negative toward the back wall (-14.9).
// Closer to 0 = shorter produce aisle and a wider back walkway.
export const PRODUCE_END_Z = -8.2;
// true = crop the produce artwork at the back, false = squash it into the shorter length
export const CROP_PRODUCE_ART = true;

export function stamp(msg: string) {
  if (typeof document === "undefined" || !document.body || !location.search.includes("debug")) return;
  let box = document.getElementById("sw-stamp");
  if (!box) {
    box = document.createElement("div");
    box.id = "sw-stamp";
    box.style.cssText = "position:fixed;bottom:8px;right:8px;z-index:99;background:#000;color:#0f0;font:12px monospace;padding:4px 8px;border-radius:6px;pointer-events:none;white-space:pre";
    document.body.appendChild(box);
  }
  box.textContent += msg + "\n";
}
stamp("layout.ts loaded");

// The bakery reports where its floor tiles end; the butchery lines up with it.
let tileFront: number | null = null;
const waiters: ((z: number) => void)[] = [];
export function setTileFront(z: number) {
  tileFront = z;
  waiters.splice(0).forEach((f) => f(z));
}
export function onTileFront(f: (z: number) => void) {
  if (tileFront !== null) f(tileFront); else waiters.push(f);
}
