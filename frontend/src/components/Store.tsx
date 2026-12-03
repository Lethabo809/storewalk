"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

type Product = { name: string; price: number; weight: string };

const PRODUCTS: Product[] = [
  { name: "Tomatoes", price: 24.99, weight: "500 g" },
  { name: "Bananas", price: 22.99, weight: "1 kg" },
  { name: "Green apples", price: 34.99, weight: "1 kg" },
  { name: "Carrots", price: 19.99, weight: "1 kg" },
  { name: "Spinach bunch", price: 14.99, weight: "250 g" },
  { name: "Onions", price: 21.99, weight: "1 kg" },
];
const COLORS = [0xd9381e, 0xf2c94c, 0x7cb342, 0xf2994a, 0x2e7d32, 0xb08968];

export default function Store() {
  const mountRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [selected, setSelected] = useState<Product | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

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
        [0.4, 1.0, 1.6].forEach((y, level) => {
          const plank = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 2.3), plankMat);
          plank.position.set(side * 2.2, y, z);
          scene.add(plank);
          for (let k = 0; k < 4; k++) {
            const idx = (i + level + k + (side > 0 ? 1 : 0)) % PRODUCTS.length;
            const item = new THREE.Mesh(
              new THREE.BoxGeometry(0.4, 0.35, 0.4),
              new THREE.MeshLambertMaterial({ color: COLORS[idx] })
            );
            item.position.set(side * 2.2, y + 0.2, z - 0.85 + k * 0.57);
            item.userData.product = PRODUCTS[idx];
            scene.add(item);
            selectable.push(item);
          }
        });
      }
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
        const hit = ray.intersectObjects(selectable, false)[0];
        setSelected(hit ? (hit.object.userData.product as Product) : null);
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
        background: "rgba(255,255,255,0.85)", fontWeight: 700, color: "#1b5e20" }}>
        StoreWalk <span style={{ fontWeight: 400, color: "#555" }}>· Fresh produce</span>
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

      {selected && (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 20,
          background: "#fff", borderTopLeftRadius: 16, borderTopRightRadius: 16,
          boxShadow: "0 -4px 16px rgba(0,0,0,0.2)" }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{selected.name}</div>
          <div style={{ margin: "6px 0 12px", color: "#444" }}>
            R {selected.price.toFixed(2)} · {selected.weight}
          </div>
          <button onClick={() => setSelected(null)}
            style={{ padding: "10px 16px", borderRadius: 8, border: "none",
              background: "#1b5e20", color: "#fff", fontSize: 16 }}>
            Close
          </button>
        </div>
      )}
    </div>
  );
}
