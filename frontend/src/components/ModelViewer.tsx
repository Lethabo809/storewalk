"use client";
// Full-screen 3D viewer: drag to spin the item, pinch or scroll to zoom.
// It only runs while it is open, so the store stays fast.
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// Which model file shows each product. Products not listed here get no button.
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

function makeLoader() {
  const l = new GLTFLoader();
  l.setMeshoptDecoder(MeshoptDecoder);
  return l;
}

export const MODEL_FILES: Record<string, string> = {
  p1: "tomato_lite.glb",
  p2: "banana_lite.glb",
  p3: "apple_lite.glb",
  p4: "carrot_lite.glb",
  p5: "cabbage_lite.glb",
  p6: "onion_fixed.glb",
  p7: "red_apple.glb",
  p8: "watermelon.glb",
  p9: "pineapple.glb",
  p10: "lemon.glb",
  p11: "orange_fixed.glb",
  p12: "green_pepper_fixed.glb",
  p13: "red_pepper_fixed.glb",
  k1: "pepsi_lite.glb",
  k2: "simple_cola_can_lite.glb",
  k3: "soda_can_lite.glb",
  k4: "monster_zero_ultra_lite.glb",
  k5: "monster_energy_pipeline_punch_355ml_jpn_lite.glb",
  k6: "juice_lite.glb",
  k7: "red_bull_energy_drink_can_lite.glb",
  k8: "grape_fanta_can_lite.glb",
  k9: "redbull__green_energy_drink_can_lite.glb",
  bk5: "bakery/blueberry_muffin-lite.glb",
  bk6: "bakery/chocolate_starbucks_muffin-lite.glb",
  bk7: "bakery/chocolate_chip_muffin_with_raytracing_baked-lite.glb",
  bk8: "bakery/extra_chocolate_marshmallow_cupcake-lite.glb",
  bk9: "bakery/carrot_cake-lite.glb",
  bk10: "bakery/midnight_slice_-_cake-lite.glb",
  bk1: "bakery/bread-lite.glb",
  bu2: "butchery/meat_piece_raw-lite.glb",
  bu3: "butchery/low-poly_raw_meat-lite.glb",
  bu4: "butchery/pork_thanksgivingday_koreanfood-lite.glb",
  bu5: "butchery/bacon-lite.glb",
  bu6: "butchery/package_of_yummy_sausages-lite.glb",
  bu8: "butchery/raw_chicken-lite.glb",
  bu9: "butchery/fish-lite.glb",
  ce1: "cereal/cornflakes-lite.glb",
  ce2: "cereal/weetbix-lite.glb",
  ce3: "cereal/cocoa_critters-lite.glb",
  pa1: "pantry/milk_test-lite.glb",
  pa2: "pantry/food_can_415g-lite.glb",
  pa3: "pantry/canned_fish-freepoly.org-lite.glb",
  pa4: "pantry/ketchup_aridll-lite.glb",
  pa5: "pantry/psx_mustard-lite.glb",
  pa6: "pantry/tabasco_sauce-lite.glb",
  pa7: "pantry/pasta_sample-lite.glb",
  sn1: "snacks/sn1-lite.glb",
  sn2: "snacks/sn2-lite.glb",
  sn3: "snacks/sn3-lite.glb",
  sn4: "snacks/sn4-lite.glb",
  sn5: "snacks/sn5-lite.glb",
  sn6: "snacks/sn6-lite.glb",
  sn7: "snacks/sn7-lite.glb",
  hh1: "household/hh1-lite.glb",
  hh2: "household/hh2-lite.glb",
  hh3: "household/hh3-lite.glb",
  hh4: "household/hh4-lite.glb",
  hh5: "household/hh5-lite.glb",
  hh6: "household/hh6-lite.glb",
  hh7: "household/hh7-lite.glb",
  hh8: "household/hh8-lite.glb",
  hh9: "household/hh9-lite.glb",
  hh10: "household/hh10-lite.glb",
  cs1: "cosmetics/cs1-lite.glb",
  cs2: "cosmetics/cs2-lite.glb",
  cs3: "cosmetics/cs3-lite.glb",
  cs4: "cosmetics/cs4-lite.glb",
  cs5: "cosmetics/cs5-lite.glb",
  cs6: "cosmetics/cs6-lite.glb",
  cs7: "cosmetics/cs7-lite.glb",
  cs8: "cosmetics/cs8-lite.glb",
  bk2: "bakery/bread_1-lite.glb",
  bk3: "bakery/bread_with_seeds-lite.glb",
  bk4: "bakery/nut_bread-lite.glb",
};

export default function ModelViewer({ file, title, price, onClose }: {
  file: string; title: string; price: string; onClose: () => void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const mount = mountRef.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex; // soft studio light so the fruit looks real
    const sun = new THREE.DirectionalLight(0xffffff, 1.1);
    sun.position.set(2, 3, 2);
    scene.add(sun);

    const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 50);
    camera.position.set(0, 0.5, 3.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 1.2;
    controls.maxDistance = 6;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 2.5;
    controls.addEventListener("start", () => { controls.autoRotate = false; });

    const resize = () => {
      const w = mount.clientWidth, h = mount.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    let alive = true;
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    makeLoader().loadAsync(`/models/${file}`).then((gltf) => {
      if (!alive) return;
      const obj = gltf.scene;
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());
      const ctr = box.getCenter(new THREE.Vector3());
      const s = 1.6 / Math.max(size.x, size.y, size.z); // fit the item to the screen
      obj.scale.setScalar(s);
      obj.position.sub(ctr.multiplyScalar(s));
      scene.add(obj);
      setStatus("ready");
    }).catch(() => { if (alive) setStatus("error"); });

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
          mat.dispose();
        }
      });
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      mount.removeChild(renderer.domElement);
    };
  }, [file]);

  return (
    <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000,
      background: "radial-gradient(ellipse at 50% 40%, #3b4a3f 0%, #1c241f 70%, #121814 100%)" }}>
      <div ref={mountRef} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, display: "flex",
        justifyContent: "space-between", alignItems: "flex-start", padding: 16, pointerEvents: "none" }}>
        <div style={{ color: "#fff" }}>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{title}</div>
          <div style={{ opacity: 0.85, marginTop: 2 }}>{price} each</div>
        </div>
        <button onClick={onClose}
          style={{ pointerEvents: "auto", padding: "10px 18px", borderRadius: 8, border: "none",
            background: "#fff", color: "#222", fontSize: 16, fontWeight: 600 }}>
          Close
        </button>
      </div>
      {status === "loading" && (
        <div style={{ position: "absolute", top: "50%", left: 0, right: 0, textAlign: "center",
          color: "#fff", opacity: 0.8, pointerEvents: "none" }}>Loading 3D model...</div>
      )}
      {status === "error" && (
        <div style={{ position: "absolute", top: "50%", left: 0, right: 0, textAlign: "center",
          color: "#ffb4a9", pointerEvents: "none" }}>Could not load this 3D model.</div>
      )}
      <div style={{ position: "absolute", bottom: 20, left: 0, right: 0, textAlign: "center",
        color: "#fff", opacity: 0.6, fontSize: 14, pointerEvents: "none" }}>
        Drag to rotate · Pinch or scroll to zoom
      </div>
    </div>
  );
}
