"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

import { PRODUCTS, SLOTS, SLOT_RANK } from "@/data/storeData";

const LEVEL_Y = [0.4, 1.0, 1.6];

export default function Store() {
  const mountRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [stock, setStock] = useState<Record<string, number>>(() =>
    Object.fromEntries(PRODUCTS.map((p) => [p.id, p.stock]))
  );
  const [trolley, setTrolley] = useState<Record<string, number>>({});
  const [showTrolley, setShowTrolley] = useState(false);
  const [orderMsg, setOrderMsg] = useState<string | null>(null);
  const boxesRef = useRef<{ mesh: THREE.Mesh; slotId: string; productId: string }[]>([]);
  const selected = PRODUCTS.find((p) => p.id === selectedId) ?? null;
  // What is still on the shelf = real stock minus what is already in the trolley
  const available = (id: string) => stock[id] - (trolley[id] ?? 0);
  const inStock = selected ? available(selected.id) : 0;
  const trolleyLines = PRODUCTS.filter((p) => (trolley[p.id] ?? 0) > 0);
  const trolleyCount = trolleyLines.reduce((n, p) => n + trolley[p.id], 0);
  const totalCents = trolleyLines.reduce((sum, p) => sum + p.priceCents * trolley[p.id], 0);
  const money = (cents: number) => `R ${(cents / 100).toFixed(2)}`;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    boxesRef.current = [];

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f1ea);
    const camera = new THREE.PerspectiveCamera(70, mount.clientWidth / mount.clientHeight, 0.1, 100);
    camera.rotation.order = "YXZ";
    camera.position.set(0, 1.6, 5);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 0.6);
    sun.position.set(3, 6, 2);
    scene.add(sun);

    // Floor and back wall
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 30),
      new THREE.MeshLambertMaterial({ color: 0xdedede })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = -4;
    scene.add(floor);
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(10, 3, 0.2),
      new THREE.MeshLambertMaterial({ color: 0xcfe8cf })
    );
    wall.position.set(0, 1.5, -13.5);
    scene.add(wall);

    // Shelves on both sides of the aisle
    const selectable: THREE.Object3D[] = [];
    const plankMat = new THREE.MeshLambertMaterial({ color: 0x8d6e63 });
    const backMat = new THREE.MeshLambertMaterial({ color: 0xa1887f });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const z = 1 - i * 2.5;
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.0, 2.3), backMat);
        back.position.set(side * 2.55, 1.0, z);
        scene.add(back);
        LEVEL_Y.forEach((y) => {
          const plank = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 2.3), plankMat);
          plank.position.set(side * 2.2, y, z);
          scene.add(plank);
        });
      }
    }

    // Products: one box per slot, read from the data
    const byId = new Map(PRODUCTS.map((p) => [p.id, p]));
    for (const slot of SLOTS) {
      const product = byId.get(slot.productId);
      if (!product) continue;
      const item = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.35, 0.4),
        new THREE.MeshLambertMaterial({ color: product.color })
      );
      item.position.set(
        slot.side * 2.2,
        LEVEL_Y[slot.level] + 0.2,
        1 - slot.bay * 2.5 - 0.85 + slot.index * 0.57
      );
      item.userData.productId = product.id;
      scene.add(item);
      selectable.push(item);
      boxesRef.current.push({ mesh: item, slotId: slot.id, productId: product.id });
    }

    // Look around + tap to select
    let yaw = 0;
    let pitch = 0;
    let down: { x: number; y: number; t: number; moved: number } | null = null;
    const el = renderer.domElement;
    el.style.touchAction = "none";
    const ray = new THREE.Raycaster();

    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
      el.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      down.x = e.clientX;
      down.y = e.clientY;
      down.moved += Math.abs(dx) + Math.abs(dy);
      yaw -= dx * 0.005;
      pitch = THREE.MathUtils.clamp(pitch - dy * 0.004, -0.8, 0.8);
    };
    const onUp = (e: PointerEvent) => {
      if (down && down.moved < 8 && performance.now() - down.t < 400) {
        const rect = el.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        ray.setFromCamera(ndc, camera);
        // hidden boxes must not be clickable
        const hit = ray.intersectObjects(selectable.filter((o) => o.visible), false)[0];
        setSelectedId(hit ? (hit.object.userData.productId as string) : null);
      }
      down = null;
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);

    // Keyboard (for testing on a computer)
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => { keys[e.key.toLowerCase()] = true; };
    const onKeyUp = (e: KeyboardEvent) => { keys[e.key.toLowerCase()] = false; };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const onResize = () => {
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener("resize", onResize);

    // Game loop
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      let ix = stickRef.current.x;
      let iy = stickRef.current.y;
      if (keys["a"] || keys["arrowleft"]) ix -= 1;
      if (keys["d"] || keys["arrowright"]) ix += 1;
      if (keys["w"] || keys["arrowup"]) iy -= 1;
      if (keys["s"] || keys["arrowdown"]) iy += 1;
      ix = THREE.MathUtils.clamp(ix, -1, 1);
      iy = THREE.MathUtils.clamp(iy, -1, 1);
      const speed = 2.2;
      const fwd = -iy * speed * dt;
      const strafe = ix * speed * dt;
      camera.position.x += -Math.sin(yaw) * fwd + Math.cos(yaw) * strafe;
      camera.position.z += -Math.cos(yaw) * fwd - Math.sin(yaw) * strafe;
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, -1.4, 1.4);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, -12.8, 5.5);
      camera.rotation.set(pitch, yaw, 0);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      mount.removeChild(el);
    };
  }, []);

  // Whenever stock or the trolley changes, show or hide boxes to match
  useEffect(() => {
    for (const box of boxesRef.current) {
      const left = stock[box.productId] - (trolley[box.productId] ?? 0);
      box.mesh.visible = SLOT_RANK[box.slotId] < left;
    }
  }, [stock, trolley]);

  const changeQty = (id: string, delta: number) =>
    setTrolley((t) => {
      const next = (t[id] ?? 0) + delta;
      if (next < 0 || next > stock[id]) return t; // cannot go below 0 or above stock
      return { ...t, [id]: next };
    });

  // Simulated checkout: the order uses up real stock and the trolley empties
  const placeOrder = () => {
    if (trolleyCount === 0) return;
    setStock((s) => {
      const next = { ...s };
      for (const p of trolleyLines) next[p.id] -= trolley[p.id];
      return next;
    });
    setOrderMsg(`Order placed: ${trolleyCount} item${trolleyCount === 1 ? "" : "s"}, ${money(totalCents)}`);
    setTrolley({});
  };

  // Test control: put a product's stock back to its starting amount
  const restock = (id: string) =>
    setStock((s) => ({ ...s, [id]: PRODUCTS.find((p) => p.id === id)!.stock }));

  // On-screen joystick
  const R = 50;
  const moveStick = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) {
      dx = (dx / len) * R;
      dy = (dy / len) * R;
    }
    stickRef.current = { x: dx / R, y: dy / R };
    setKnob({ x: dx, y: dy });
  };
  const resetStick = () => {
    stickRef.current = { x: 0, y: 0 };
    setKnob({ x: 0, y: 0 });
  };

  return (
    <div style={{ position: "fixed", inset: 0 }}>
      <div ref={mountRef} style={{ position: "absolute", inset: 0 }} />

      <div style={{ position: "absolute", top: 0, left: 0, right: 0, padding: "12px 16px",
        background: "rgba(255,255,255,0.85)", fontWeight: 700, color: "#1b5e20",
        display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>
          StoreWalk <span style={{ fontWeight: 400, color: "#555" }}>· Fresh produce</span>
        </span>
        <button onClick={() => { setShowTrolley(true); setOrderMsg(null); }}
          style={{ padding: "6px 12px", borderRadius: 8, border: "none",
            background: "#1b5e20", color: "#fff", fontSize: 14 }}>
          Trolley · {trolleyCount} · {money(totalCents)}
        </button>
      </div>

      <div
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); moveStick(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) moveStick(e); }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        style={{ position: "absolute", left: 24, bottom: 32, width: 120, height: 120,
          borderRadius: "50%", background: "rgba(0,0,0,0.15)", touchAction: "none" }}
      >
        <div style={{ position: "absolute", left: 40 + knob.x, top: 40 + knob.y, width: 40, height: 40,
          borderRadius: "50%", background: "rgba(27,94,32,0.85)" }} />
      </div>

      {selected && !showTrolley && (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 20,
          background: "#fff", borderTopLeftRadius: 16, borderTopRightRadius: 16,
          boxShadow: "0 -4px 16px rgba(0,0,0,0.2)" }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{selected.name}</div>
          <div style={{ margin: "6px 0 12px", color: "#444" }}>
            {money(selected.priceCents)} · {selected.weight}
          </div>
          <div style={{ marginBottom: 12, color: inStock > 0 ? "#1b5e20" : "#b71c1c", fontWeight: 600 }}>
            {inStock > 0 ? `${inStock} on the shelf` : "None left on the shelf"}
            {(trolley[selected.id] ?? 0) > 0 && (
              <span style={{ color: "#555", fontWeight: 400 }}> · {trolley[selected.id]} in your trolley</span>
            )}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => changeQty(selected.id, 1)} disabled={inStock === 0}
              style={{ padding: "10px 16px", borderRadius: 8, border: "none",
                background: inStock > 0 ? "#1b5e20" : "#9e9e9e", color: "#fff", fontSize: 16 }}>
              Add to trolley
            </button>
            <button onClick={() => restock(selected.id)}
              style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #1b5e20",
                background: "#fff", color: "#1b5e20", fontSize: 16 }}>
              Restock
            </button>
            <button onClick={() => setSelectedId(null)}
              style={{ padding: "10px 16px", borderRadius: 8, border: "none",
                background: "#eee", color: "#333", fontSize: 16 }}>
              Close
            </button>
          </div>
        </div>
      )}

      {showTrolley && (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "70%", overflowY: "auto",
          padding: 20, background: "#fff", borderTopLeftRadius: 16, borderTopRightRadius: 16,
          boxShadow: "0 -4px 16px rgba(0,0,0,0.2)" }}>
          <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 12 }}>Your trolley</div>
          {orderMsg && (
            <div style={{ marginBottom: 12, padding: 12, borderRadius: 8, background: "#e8f5e9", color: "#1b5e20", fontWeight: 600 }}>
              {orderMsg}
            </div>
          )}
          {trolleyLines.length === 0 && !orderMsg && <div style={{ color: "#555", marginBottom: 12 }}>Your trolley is empty.</div>}
          {trolleyLines.map((p) => (
            <div key={p.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #eee" }}>
              <div>
                <div style={{ fontWeight: 600 }}>{p.name}</div>
                <div style={{ color: "#555", fontSize: 14 }}>{money(p.priceCents)} each · {p.weight}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button onClick={() => changeQty(p.id, -1)}
                  style={{ width: 34, height: 34, borderRadius: 8, border: "1px solid #1b5e20", background: "#fff", color: "#1b5e20", fontSize: 18 }}>−</button>
                <span style={{ minWidth: 20, textAlign: "center" }}>{trolley[p.id]}</span>
                <button onClick={() => changeQty(p.id, 1)} disabled={available(p.id) === 0}
                  style={{ width: 34, height: 34, borderRadius: 8, border: "1px solid #1b5e20", background: "#fff", color: "#1b5e20", fontSize: 18 }}>+</button>
                <span style={{ minWidth: 80, textAlign: "right", fontWeight: 600 }}>{money(p.priceCents * trolley[p.id])}</span>
              </div>
            </div>
          ))}
          <div style={{ display: "flex", justifyContent: "space-between", margin: "14px 0", fontSize: 18, fontWeight: 700 }}>
            <span>Total</span>
            <span>{money(totalCents)}</span>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={placeOrder} disabled={trolleyCount === 0}
              style={{ padding: "10px 16px", borderRadius: 8, border: "none",
                background: trolleyCount > 0 ? "#1b5e20" : "#9e9e9e", color: "#fff", fontSize: 16 }}>
              Place order
            </button>
            <button onClick={() => { setShowTrolley(false); setOrderMsg(null); }}
              style={{ padding: "10px 16px", borderRadius: 8, border: "none",
                background: "#eee", color: "#333", fontSize: 16 }}>
              Keep shopping
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
