import type { WebGLRenderer, Scene, Mesh, Texture } from "three";

let el: HTMLDivElement | null = null;
let frames = 0, last = 0, lastT = 0, worst = 0, scanned = false;

export function statsTick(r: WebGLRenderer, scene: Scene) {
  if (typeof window === "undefined" || !location.search.includes("stats")) return;
  const now = performance.now();
  if (!el) {
    el = document.createElement("div");
    el.style.cssText = "position:fixed;bottom:8px;right:8px;z-index:9999;background:rgba(0,0,0,.75);color:#fff;font:12px monospace;padding:6px 10px;border-radius:6px;pointer-events:none";
    document.body.appendChild(el);
    last = lastT = now;
  }
  frames++;
  worst = Math.max(worst, now - lastT);
  lastT = now;
  if (now - last >= 500) {
    const i = r.info;
    el.textContent = `${Math.round((frames * 1000) / (now - last))} fps | worst ${worst.toFixed(0)} ms | calls ${i.render.calls} | tris ${(i.render.triangles / 1000).toFixed(0)}k | geo ${i.memory.geometries} | tex ${i.memory.textures}`;
    frames = 0; worst = 0; last = now;
  }
  if (!scanned && now > 8000) {
    scanned = true;
    let meshes = 0, instanced = 0, transparent = 0, casters = 0;
    const mats = new Set<unknown>();
    scene.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      meshes++;
      if ((m as any).isInstancedMesh) instanced++;
      if (m.castShadow) casters++;
      for (const mt of Array.isArray(m.material) ? m.material : [m.material]) {
        mats.add(mt);
        if (mt.transparent) transparent++;
        for (const k in mt) {
          const v = (mt as any)[k] as Texture | undefined;
          if (v && v.isTexture) {
            const im = v.image as any;
            if (!im || im.width === 0 || im.height === 0)
              console.warn("[stats] texture without image:", m.name || m.parent?.name || "(unnamed)", k);
          }
        }
      }
    });
    console.log("[stats] meshes", meshes, "| instanced", instanced, "| materials", mats.size, "| transparent", transparent, "| shadow casters", casters);
  }
}
