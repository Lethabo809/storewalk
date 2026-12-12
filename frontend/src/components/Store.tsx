"use client";
import { buildOutside } from "./outside";
import { initShopSound, setOutside } from "./shopSound";
import { showSoundMenu, showWelcome } from "./welcomeMenu";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

import { PRODUCTS, SLOTS, SLOT_RANK } from "@/data/storeData";
import { buildBeverageFridges } from "./beverageFridges";
import { buildBakery } from "./bakeryDisplays";
import { buildBeverageDecor } from "./beverageDecor";
import { buildBeverageWall } from "./beverageWall";
import { buildIceCreamWall } from "./iceCreamWall";
import { buildButchery } from "./butchery";
import { buildAisleSign } from "./aisleSign";
import { buildAisles, aisleOpen, walkCentre } from "./aisles";
import { buildCereal } from "./cereal";
import { buildPantry } from "./pantry";
import { buildSnacks } from "./snacks";
import { buildHousehold } from "./household";
import { buildCosmetics } from "./cosmetics";
import { INFO } from "@/data/productInfo";
import { buildEnvironment, enableShadows, productGeometry, sizeOf } from "./storeEnv";
import { buildProduceAisle } from "./produceAisle";
import { buildProduceDisplays } from "./produceDisplays";
import { makeFasciaTexture } from "./produceDecor";
import { PRODUCE_END_Z, CROP_PRODUCE_ART } from "./layout";
import { modelGeometry, modelMaterial } from "./productModels";
import "./loadLog";
import ModelViewer, { MODEL_FILES } from "./ModelViewer";
import { statsTick } from "./perfStats";

const PHOTOS: Record<string, HTMLImageElement> = {};
const LAST_CENTS: Record<string, number> = {};

function drawLabel(canvas: HTMLCanvasElement, color: number, id: string, name: string, cents: number) {
  LAST_CENTS[id] = cents;
  const g = canvas.getContext("2d")!;
  g.fillStyle = `#${color.toString(16).padStart(6, "0")}`;
  g.fillRect(0, 0, 256, 224);
  g.fillStyle = "#fff";
  g.fillRect(16, 16, 224, 192);
  g.textAlign = "center";
  g.fillStyle = "#222";
  g.font = "72px sans-serif";
  const photo = PHOTOS[id];
  if (photo) {
    const k = Math.max(200 / photo.width, 88 / photo.height);
    g.save();
    g.beginPath();
    g.rect(28, 20, 200, 88);
    g.clip();
    g.drawImage(photo, 128 - (photo.width * k) / 2, 64 - (photo.height * k) / 2, photo.width * k, photo.height * k);
    g.restore();
    g.fillStyle = "#222";
  } else {
    g.fillText(INFO[id]?.icon ?? "", 128, 90);
  }
  g.font = "bold 26px sans-serif";
  g.fillText(name, 128, 135, 210);
  g.fillStyle = "#1b5e20";
  g.font = "bold 40px sans-serif";
  g.fillText(`R ${(cents / 100).toFixed(2)}`, 128, 188, 210);
}

const LEVEL_Y = [0.4, 1.0, 1.6];

const api = (path: string, init?: RequestInit) =>
  fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://" + window.location.hostname + ":8000"}${path}`, init);

const post = (path: string, body: object) =>
  api(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

function getClientId() {
  let id = sessionStorage.getItem("storewalk-client");
  if (!id) {
    id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    sessionStorage.setItem("storewalk-client", id);
  }
  return id;
}

const trayModelMat = new THREE.MeshLambertMaterial({ vertexColors: true, depthTest: false });

const trayMat = (color: number) => {
  const m = new THREE.MeshLambertMaterial({ color });
  m.depthTest = false;
  return m;
};

export default function Store() {
  const mountRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef({ x: 0, y: 0 });
  const clientIdRef = useRef("");
  const trayRef = useRef<THREE.Group | null>(null);
  const trayItemsRef = useRef<THREE.Mesh[]>([]);
  const flyRef = useRef<((from: THREE.Vector3, to: THREE.Vector3, color: number, id?: string) => void) | null>(null);
  const pickPosRef = useRef<THREE.Vector3 | null>(null);
  const walkRef = useRef<(x: number, z?: number) => void>(() => {});
  const actionsRef = useRef<{ returnItem: (id: string, from: THREE.Vector3) => void }>({
    returnItem: () => {},
  });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view3d, setView3d] = useState<string | null>(null);
  const [stock, setStock] = useState<Record<string, number>>(() =>
    Object.fromEntries(PRODUCTS.map((p) => [p.id, p.stock]))
  );
  const [trolley, setTrolley] = useState<Record<string, number>>({});
  const [showTrolley, setShowTrolley] = useState(false);
  const [orderMsg, setOrderMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showIntro, setShowIntro] = useState(true);
  const [loading, setLoading] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  const [pendingReturn, setPendingReturn] = useState<string | null>(null);
  const [addQty, setAddQty] = useState(1);
  const returnPosRef = useRef<THREE.Vector3 | null>(null);
  const labelsRef = useRef<Record<string, THREE.CanvasTexture>>({});
  const boxesRef = useRef<{ mesh: THREE.Mesh; slotId: string; productId: string }[]>([]);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const priceOf = (p: { id: string; priceCents: number }) => prices[p.id] ?? p.priceCents;
  const selected = PRODUCTS.find((p) => p.id === selectedId) ?? null;
  const available = (id: string) => stock[id] ?? 0;
  const inStock = selected ? available(selected.id) : 0;
  const trolleyLines = PRODUCTS.filter((p) => (trolley[p.id] ?? 0) > 0);
  const trolleyCount = trolleyLines.reduce((n, p) => n + trolley[p.id], 0);
  const totalCents = trolleyLines.reduce((sum, p) => sum + priceOf(p) * trolley[p.id], 0);
  const money = (cents: number) => `R ${(cents / 100).toFixed(2)}`;

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  useEffect(() => {
    const id = getClientId();
    clientIdRef.current = id;

    api("/api/products")
      .then((r) => r.json())
      .then((rows: { id: string; stock: number; price_cents: number }[]) => {
        setPrices(Object.fromEntries(rows.map((r) => [r.id, r.price_cents])));
        setStock((prev) => ({ ...prev, ...Object.fromEntries(rows.map((r) => [r.id, r.stock])) }));
      })
      .catch(() => {});

    api(`/api/trolley/${id}`)
      .then((r) => r.json())
      .then((d: { trolley: Record<string, number> }) => setTrolley(d.trolley))
      .catch(() => {});

    let ws: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout>;
    let closed = false;
    const connect = () => {
      ws = new WebSocket(`${(process.env.NEXT_PUBLIC_API_URL ?? "http://" + window.location.hostname + ":8000").replace(/^http/, "ws")}/ws`);
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === "stock") setStock(msg.stock);
        if (msg.type === "prices") setPrices(msg.prices);
        if (msg.type === "expired" && msg.client_ids.includes(id)) {
          setTrolley({});
          setNotice("Your trolley timed out and the items went back on the shelf");
          setTimeout(() => setNotice(null), 4000);
        }
      };
      ws.onclose = () => {
        if (!closed) timer = setTimeout(connect, 2000);
      };
    };
    connect();

    return () => {
      closed = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    boxesRef.current = [];

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f1ea);
    const camera = new THREE.PerspectiveCamera(70, mount.clientWidth / mount.clientHeight, 0.1, 400);
    camera.rotation.order = "YXZ";
    camera.position.set(15, 1.6, 18.2);
    scene.add(camera);
    const renderer = new THREE.WebGLRenderer({ antialias: !window.matchMedia("(pointer: coarse)").matches, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.matchMedia("(pointer: coarse)").matches ? 1 : 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    buildEnvironment(scene, renderer);
    const hemi = scene.children.find((c) => c instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
    const outside = buildOutside(scene, renderer, camera, { hemi, baseLight: hemi.intensity, baseEnv: scene.environmentIntensity });
    let hasTrolley = false;
    let menuOpen = false;
    let welcomed = false;
    initShopSound(() => showSoundMenu());

    const selectable: THREE.Object3D[] = [];
    // SHOPWALK_PRODUCE_FASCIA
    // Full-length green produce branding, facing shoppers on both sides.
    const fasciaTexture = makeFasciaTexture();
    const cropFascia = (t: THREE.Texture, side: number) => {
      if (!CROP_PRODUCE_ART) return t;
      const c = t.clone();
      c.needsUpdate = true;
      const r = (1.1 - PRODUCE_END_Z) / 14.7;
      c.repeat.x = r;
      c.offset.x = side === -1 ? 0 : 1 - r;
      return c;
    };

    for (const side of [-1, 1] as const) {
      const fascia = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.48, 1.25 - PRODUCE_END_Z),
        new THREE.MeshStandardMaterial({ color: 0x245c35, roughness: 0.65 })
      );
      fascia.position.set(side * 2.72, 2.48, (1.25 + PRODUCE_END_Z) / 2);
      scene.add(fascia);

      const fasciaFace = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1 - PRODUCE_END_Z, 0.36),
        new THREE.MeshBasicMaterial({ map: cropFascia(fasciaTexture, side) })
      );
      fasciaFace.position.set(side * 2.625, 2.48, (1.1 + PRODUCE_END_Z) / 2);
      fasciaFace.rotation.y = -side * Math.PI / 2;
      scene.add(fasciaFace);

      // Warm light over the produce, not the neighbouring departments.
      const produceLight = new THREE.PointLight(0xffe5b8, 9, 19, 2);
      produceLight.position.set(side * 1.45, 2.75, -6.0);
      scene.add(produceLight);

      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.025, 1.05 - PRODUCE_END_Z),
        new THREE.MeshBasicMaterial({ color: 0xffe8bd })
      );
      led.position.set(side * 2.48, 2.22, (1.05 + PRODUCE_END_Z) / 2);
      scene.add(led);
    }

    let pendingLoads = 0;
    const M = THREE.DefaultLoadingManager;
    const origStart = M.itemStart.bind(M);
    const origEnd = M.itemEnd.bind(M);
    M.itemStart = (u: string) => { pendingLoads++; origStart(u); };
    M.itemEnd = (u: string) => { pendingLoads--; origEnd(u); };
    // Resolves once nothing has been loading for 1.5 s (gives up after 120 s)
    const idle = async () => {
      const t0 = performance.now();
      let calm = 0;
      while (calm < 1500 && performance.now() - t0 < 120000) {
        await new Promise((r) => setTimeout(r, 250));
        calm = pendingLoads === 0 ? calm + 250 : 0;
      }
    };
    buildProduceAisle(scene, PRODUCTS);
    const jobs: (() => unknown)[] = [
      () => buildProduceDisplays(scene, selectable),
      () => buildBeverageFridges(scene, selectable),
      () => buildBakery(scene, selectable),
      () => buildBeverageDecor(scene),
      () => buildBeverageWall(scene),
      () => buildIceCreamWall(scene),
      () => buildButchery(scene, selectable),
      () => buildAisleSign(scene),
      () => buildAisles(scene),
      () => buildCereal(scene, selectable),
      () => buildPantry(scene, selectable),
      () => buildSnacks(scene, selectable),
      () => buildHousehold(scene, selectable),
      () => buildCosmetics(scene, selectable),
    ];
    if (window.matchMedia("(pointer: coarse)").matches) {
      // Phones: one section at a time, so Safari never holds everything in memory at once
      (async () => {
        // Aisles first; fresh produce and fridges last
        const order = [8, 7, 9, 10, 11, 12, 13, 6, 2, 3, 4, 5, 0, 1];
        for (const i of order) {
          try { await jobs[i](); } catch (e) { console.error(e); }
          await new Promise((r) => setTimeout(r, 150));
        }
        await idle();
        setLoading(false);
      })();
    } else {
      jobs.forEach((j) => j());
    }

    // ---- Realistic hanging aisle signs: number tab, white label boxes, logo ----
    const SIGN_W = 2.2, SIGN_H = 1.1, SIGN_Y = 2.45, CABLE = 0.35; // tweak these if needed
    const AISLE_SIGNS: [string, string, string[], string[], number][] = [
      ["1", "FRUIT & VEG", ["FRUIT", "VEGETABLES", "SALADS"], ["HERBS", "POTATOES", "ONIONS"], 0],
      ["2", "BREAKFAST & PANTRY", ["CEREALS", "MILK", "CANNED BEANS"], ["PASTA", "SAUCES", "TINNED FISH"], 4.885],
      ["3", "SNACKS & TREATS", ["PRINGLES", "DORITOS", "LAY'S"], ["PUNGA", "BISCUITS", "NACHOS"], 8.95],
      ["4", "HOUSEHOLD & CLEANING", ["LAUNDRY", "DISHWASH", "SPRAYS"], ["TOILET PAPER", "PAPER TOWEL", "TOOLS"], 13.015],
      ["5", "COSMETICS", ["HAND LOTION", "BODY LOTION", "HAIR"], ["BODY WASH", "BODY SPRAY", "SANITISER"], 17.085],
      ["6", "BEVERAGES", ["COLA", "ENERGY DRINKS", "JUICE"], ["SODA", "MONSTER", "RED BULL"], 30],
    ];
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.4, metalness: 0.8 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x0d3b1c, roughness: 0.55 });
    for (const [num, title, left, right, x] of AISLE_SIGNS) {
      const W = 1024, H = 512;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const g = canvas.getContext("2d")!;
      const rr = (px: number, py: number, w: number, h: number, r: number) => {
        g.beginPath();
        g.moveTo(px + r, py);
        g.arcTo(px + w, py, px + w, py + h, r);
        g.arcTo(px + w, py + h, px, py + h, r);
        g.arcTo(px, py + h, px, py, r);
        g.arcTo(px, py, px + w, py, r);
        g.closePath();
      };
      const fit = (t: string, maxW: number, size: number, weight: string) => {
        g.font = weight + " " + size + "px Arial, sans-serif";
        while (g.measureText(t).width > maxW && size > 18) {
          size -= 2;
          g.font = weight + " " + size + "px Arial, sans-serif";
        }
      };
      g.textAlign = "center";
      g.textBaseline = "middle";

      // white rim, then dark green panel and number tab on top of it
      g.fillStyle = "#ffffff";
      rr(0, 70, W, 442, 40);
      g.fill();
      rr(392, 0, 240, 120, 34);
      g.fill();
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#1f6b32");
      bg.addColorStop(1, "#0b3319");
      g.fillStyle = bg;
      rr(8, 78, 1008, 426, 32);
      g.fill();
      rr(400, 8, 224, 120, 28);
      g.fill();
      const gloss = g.createLinearGradient(0, 78, 0, 280);
      gloss.addColorStop(0, "rgba(255,255,255,0.16)");
      gloss.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gloss;
      rr(8, 78, 1008, 200, 32);
      g.fill();

      // white accent bars either side of the tab
      g.fillStyle = "#ffffff";
      rr(60, 90, 312, 10, 5);
      g.fill();
      rr(652, 90, 312, 10, 5);
      g.fill();

      // aisle number in the tab
      g.fillStyle = "#ffffff";
      g.font = "bold 112px Arial, sans-serif";
      g.fillText(num, 512, 68);

      // department name
      fit(title, 860, 66, "bold");
      g.fillStyle = "#ffffff";
      g.fillText(title, 512, 152);

      // two columns of white label boxes
      for (let i = 0; i < 3; i++) {
        const y = 205 + i * 100;
        for (const [col, txt] of [[52, left[i]], [584, right[i]]] as [number, string][]) {
          g.fillStyle = "#ffffff";
          rr(col, y, 388, 80, 16);
          g.fill();
          g.fillStyle = "#1b5e20";
          fit(txt, 350, 42, "bold");
          g.fillText(txt, col + 194, y + 42);
        }
      }

      // StoreWalk logo between the columns
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(512, 345, 64, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#1b5e20";
      g.lineWidth = 5;
      g.beginPath();
      g.arc(512, 345, 53, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "#1b5e20";
      g.font = "bold 50px Arial, sans-serif";
      g.fillText("SW", 512, 348);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, toneMapped: false });
      const sign = new THREE.Group();
      const front = new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W, SIGN_H), faceMat);
      front.position.z = 0.032;
      const back = new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W, SIGN_H), faceMat);
      back.position.z = -0.032;
      back.rotation.y = Math.PI;
      sign.add(front, back);
      // thickness: two slabs make a cross so the rounded corners stay clean
      const slabA = new THREE.Mesh(new THREE.BoxGeometry(SIGN_W, 0.77, 0.06), edgeMat);
      slabA.position.y = -0.075;
      const slabB = new THREE.Mesh(new THREE.BoxGeometry(SIGN_W - 0.18, 0.95, 0.06), edgeMat);
      slabB.position.y = -0.075;
      sign.add(slabA, slabB);
      for (const cx of [-0.8, 0.8]) {
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, CABLE, 8), cableMat);
        cable.position.set(cx, 0.4 + CABLE / 2, 0);
        sign.add(cable);
      }
      sign.position.set(x, SIGN_Y, 2.2);
      scene.add(sign);
      if (["2", "3", "4", "5"].includes(num)) {
        const rear = sign.clone();
        rear.position.z = -7.25; // back entrance of the aisle
        scene.add(rear);
      }
    }


    const byId = new Map(PRODUCTS.map((p) => [p.id, p]));
    const boxMats: Record<string, THREE.Material[]> = {};
    for (const p of PRODUCTS) {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 224;
      drawLabel(canvas, p.color, p.id, p.name, p.priceCents);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      labelsRef.current[p.id] = texture;
      const img = new Image();
      img.onload = () => {
        PHOTOS[p.id] = img;
        drawLabel(canvas, p.color, p.id, p.name, LAST_CENTS[p.id] ?? p.priceCents);
        texture.needsUpdate = true;
      };
      img.src = `/products/${p.id}.jpg`;
      const label = new THREE.MeshLambertMaterial({ map: texture });
      const plain = new THREE.MeshLambertMaterial({ color: p.color });
      boxMats[p.id] = [label, label, plain, plain, label, plain];
    }
    const EMPTY_SHELVES = true; // true = shelves empty, start the other aisles from scratch
    for (const slot of SLOTS) {
      const product = byId.get(slot.productId);
      if (EMPTY_SHELVES) continue; // only frames and dividers stay
      if (product && /^p[1-6]$/.test(product.id)) continue; // real crates only
      if (!product) continue;
      const item = new THREE.Mesh(
        modelGeometry(product.id) ?? productGeometry(product.id),
        modelGeometry(product.id) ? modelMaterial : boxMats[product.id]
      );
      item.position.set(
        slot.aisle * 6 + slot.side * 2.2,
        LEVEL_Y[slot.level] + 0.025 + sizeOf(product.id)[1] / 2,
        1 - slot.bay * 2.5 - 0.85 + slot.index * 0.57
      );
      item.userData.productId = product.id;
      scene.add(item);
      selectable.push(item);
      boxesRef.current.push({ mesh: item, slotId: slot.id, productId: product.id });
    }

    const tray = new THREE.Group();
    tray.position.set(0, -0.62, -1.15);
    tray.rotation.x = 0.45;
    const addPart = (w: number, h: number, d: number, x: number, y: number, z: number, color: number, order: number) => {
      const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), trayMat(color));
      part.position.set(x, y, z);
      part.renderOrder = order;
      tray.add(part);
    };
    addPart(1.0, 0.04, 0.6, 0, 0, 0, 0xcfd8dc, 999);
    for (const y of [0.1, 0.2, 0.3]) {
      addPart(1.0, 0.03, 0.03, 0, y, -0.3, 0xb0bec5, 1000);
      for (const sx of [-0.5, 0.5]) addPart(0.03, 0.03, 0.6, sx, y, 0, 0xb0bec5, 1000);
    }
    for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) addPart(0.02, 0.3, 0.02, x, 0.15, -0.3, 0xb0bec5, 1000);
    for (const sx of [-0.5, 0.5]) {
      for (const z of [-0.3, -0.1, 0.1]) addPart(0.02, 0.3, 0.02, sx, 0.15, z, 0xb0bec5, 1000);
    }
    for (const sx of [-0.45, 0.45]) addPart(0.04, 0.34, 0.04, sx, 0.17, 0.3, 0xd32f2f, 1000);
    addPart(1.0, 0.05, 0.05, 0, 0.34, 0.3, 0xd32f2f, 1000);
    const skin = 0xe0ac84;
    const addMesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, trayMat(color));
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.renderOrder = 1002;
      parent.add(m);
      return m;
    };
    const makeHand = (sx: number) => {
      const hand = new THREE.Group();
      hand.position.set(sx, 0.39, 0.3);
      const palm = addMesh(hand, new THREE.SphereGeometry(1, 16, 12), skin, 0, 0, 0.02);
      palm.scale.set(0.065, 0.022, 0.06);
      for (let i = 0; i < 4; i++) {
        const fx = -0.045 + i * 0.03;
        addMesh(hand, new THREE.CapsuleGeometry(0.013, 0.02, 4, 8), skin, fx, -0.01, -0.03, Math.PI / 2);
        addMesh(hand, new THREE.CapsuleGeometry(0.013, 0.03, 4, 8), skin, fx, -0.04, -0.04);
      }
      const inward = sx < 0 ? 1 : -1;
      addMesh(hand, new THREE.CapsuleGeometry(0.016, 0.035, 4, 8), skin, inward * 0.06, -0.035, 0.045, 0, 0, Math.PI / 2);
      addMesh(hand, new THREE.CapsuleGeometry(0.04, 0.18, 4, 10), skin, 0, -0.035, 0.17, Math.PI / 2 + 0.2);
      addMesh(hand, new THREE.CapsuleGeometry(0.05, 0.3, 4, 10), 0x37474f, 0, -0.105, 0.52, Math.PI / 2 + 0.2);
      tray.add(hand);
    };
    makeHand(-0.3);
    makeHand(0.3);
    for (const sx of [-0.4, 0.4]) {
      for (const sz of [-0.22, 0.22]) {
        addPart(0.03, 0.3, 0.03, sx, -0.17, sz, 0x546e7a, 999);
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), trayMat(0x212121));
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(sx, -0.36, sz);
        wheel.renderOrder = 999;
        tray.add(wheel);
      }
    }
    camera.add(tray);
    tray.visible = false;
    trayRef.current = tray;

    const flies: { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number }[] = [];
    flyRef.current = (from, to, color, id) => {
      if (id && /^p[1-6]$/.test(id)) return; // no fake box for real produce
      const model = id ? modelGeometry(id) : null;
      const mesh = model
        ? new THREE.Mesh(model, modelMaterial)
        : new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.3), new THREE.MeshLambertMaterial({ color }));
      if (model) mesh.userData.shared = true;
      mesh.position.copy(from);
      scene.add(mesh);
      flies.push({ mesh, from, to, t: 0 });
    };

    let yaw = 0;
    let pitch = 0;
    let path: { x: number; z: number }[] = [];
    walkRef.current = (target, endZ = 0) => {
      const { x, z } = camera.position;
      const from = z >= 2.5 ? x : walkCentre(x);
      path = [{ x: from, z }, { x: from, z: 4 }, { x: target, z: 4 }, { x: target, z: endZ }];
    };
    // Open floor: the front and back passages, and inside each aisle
    const walkable = (x: number, z: number) => insideWalkable(x, z) || outside.walkable(x, z);
    const insideWalkable = (x: number, z: number) =>
      x >= -1.4 && x <= 31.4 && z >= -14.5 && z <= 6 &&
      (z >= 2.5 || z <= -13 || (x <= 2.4 && z <= PRODUCE_END_Z) || Math.abs(x) <= 1.4 || Math.abs(x - 30) <= 1.4 || (x >= 2.4 && x <= 27.6 && aisleOpen(x, z)));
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
        const pool = [...selectable.filter((o) => o.visible), ...trayItemsRef.current];
        const hit = ray.intersectObjects(pool, false)[0];
        if (hit && hit.object.userData.door) {
          hit.object.userData.door.toggle();
        } else if (hit && hit.object.userData.tray) {
          returnPosRef.current = hit.object.getWorldPosition(new THREE.Vector3());
          setSelectedId(null);
          setPendingReturn(hit.object.userData.productId as string);
        } else if (hit) {
          pickPosRef.current = hit.object.getWorldPosition(new THREE.Vector3());
          setPendingReturn(null);
          setAddQty(1);
          setSelectedId(hit.object.userData.productId as string);
        } else {
          setPendingReturn(null);
          setSelectedId(null);
        }
      }
      down = null;
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);

    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => { keys[e.key.toLowerCase()] = true; };
    const onKeyUp = (e: KeyboardEvent) => { keys[e.key.toLowerCase()] = false; };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    const onBlur = () => { for (const k in keys) keys[k] = false; };
    window.addEventListener("blur", onBlur);

    const onResize = () => {
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener("resize", onResize);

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
      if (menuOpen) { ix = 0; iy = 0; }
      if (ix || iy) path = []; // joystick or keys take over
      if (path.length) {
        const dx = path[0].x - camera.position.x;
        const dz = path[0].z - camera.position.z;
        const dist = Math.hypot(dx, dz);
        const step = 4 * dt;
        if (dist <= step) {
          camera.position.x = path[0].x;
          camera.position.z = path[0].z;
          path.shift();
          if (!path.length) yaw = 0;
        } else {
          camera.position.x += (dx / dist) * step;
          camera.position.z += (dz / dist) * step;
          const turn = Math.atan2(-dx, -dz) - yaw;
          yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 8);
          pitch = 0;
        }
      } else {
        const nx = camera.position.x - Math.sin(yaw) * fwd + Math.cos(yaw) * strafe;
        const nz = camera.position.z - Math.cos(yaw) * fwd - Math.sin(yaw) * strafe;
        if (walkable(nx, camera.position.z)) camera.position.x = nx;
        if (walkable(camera.position.x, nz)) camera.position.z = nz;
      }
      camera.rotation.set(pitch, yaw, 0);
      for (let i = flies.length - 1; i >= 0; i--) {
        const f = flies[i];
        f.t = Math.min(1, f.t + dt / 0.4);
        f.mesh.position.lerpVectors(f.from, f.to, f.t);
        f.mesh.position.y += Math.sin(Math.PI * f.t) * 0.4;
        if (f.mesh.userData.shared) f.mesh.scale.setScalar(1 - 0.6 * f.t);
        if (f.t >= 1) {
          scene.remove(f.mesh);
          if (!f.mesh.userData.shared) {
            f.mesh.geometry.dispose();
            (f.mesh.material as THREE.Material).dispose();
          }
          flies.splice(i, 1);
        }
      }
      if (Math.random() < 0.03) console.log("pickup-check", { x: +camera.position.x.toFixed(1), z: +camera.position.z.toFixed(1), dist: +Math.hypot(camera.position.x - 7.9, camera.position.z - 9.6).toFixed(1), hasTrolley, menuOpen });
      if (!hasTrolley && outside.nearRack(camera)) {
        outside.takeTrolley();
        hasTrolley = true;
        tray.visible = false;
      }
      if (hasTrolley && !welcomed && Math.hypot(camera.position.x - 15, camera.position.z - 7.2) < 3.2) {
        welcomed = true;
        menuOpen = true;
        path = [];
        showWelcome(
          (i) => { const tx = i * 6; path = [{ x: 15, z: 7 }, { x: 15, z: 4 }, { x: tx, z: 4 }, { x: tx, z: 0 }]; },
          () => { menuOpen = false; }
        );
      }
      outside.update(dt, camera, hasTrolley);
      setOutside(outside.isOutside(camera));
      renderer.render(scene, camera);
      statsTick(renderer, scene);
      raf = requestAnimationFrame(tick);
    };
    // enableShadows(scene);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("resize", onResize);
      flyRef.current = null;
      trayRef.current = null;
      trayItemsRef.current = [];
      renderer.dispose();
      mount.removeChild(el);
    };
  }, []);

  useEffect(() => {
    for (const p of PRODUCTS) {
      const texture = labelsRef.current[p.id];
      if (!texture) continue;
      drawLabel(texture.image as HTMLCanvasElement, p.color, p.id, p.name, prices[p.id] ?? p.priceCents);
      texture.needsUpdate = true;
    }
  }, [prices]);

  useEffect(() => {
    for (const box of boxesRef.current) {
      const left = stock[box.productId] ?? 0;
      box.mesh.visible = SLOT_RANK[box.slotId] < left;
    }
  }, [stock]);

  useEffect(() => {
    const tray = trayRef.current;
    if (!tray) return;
    for (const m of trayItemsRef.current) {
      tray.remove(m);
      if (!m.userData.shared) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    }
    trayItemsRef.current = [];
    const list: string[] = [];
    for (const p of PRODUCTS) {
      if (/^p[1-6]$/.test(p.id)) continue; // no fake items in the tray
      for (let i = 0; i < (trolley[p.id] ?? 0); i++) list.push(p.id);
    }
    list.slice(0, 15).forEach((pid, i) => {
      const product = PRODUCTS.find((p) => p.id === pid)!;
      const model = modelGeometry(pid);
      const m = model
        ? new THREE.Mesh(model, trayModelMat)
        : new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), trayMat(product.color));
      if (model) m.scale.setScalar(0.4);
      m.position.set(-0.4 + (i % 5) * 0.2, model ? 0.03 + (sizeOf(pid)[1] * 0.4) / 2 : 0.1, -0.2 + Math.floor(i / 5) * 0.2);
      m.userData = { productId: pid, tray: true, shared: !!model };
      m.renderOrder = 1001;
      tray.add(m);
      trayItemsRef.current.push(m);
    });
  }, [trolley]);

  const changeQty = async (id: string, delta: number, qty = 1): Promise<Record<string, number> | null> => {
    try {
      const res = await post(delta > 0 ? "/api/trolley/add" : "/api/trolley/remove", {
        client_id: clientIdRef.current,
        product_id: id,
        qty,
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.detail ?? "Something went wrong");
        return null;
      }
      setTrolley(data.trolley);
      setStock(data.stock);
      return data.stock as Record<string, number>;
    } catch {
      flash("Can't reach the server");
      return null;
    }
  };

  const addFromShelf = async (id: string, qty: number) => {
    const after = await changeQty(id, 1, qty);
    if (after && pickPosRef.current && trayRef.current && flyRef.current) {
      const color = PRODUCTS.find((p) => p.id === id)!.color;
      const to = trayRef.current.localToWorld(new THREE.Vector3(0, 0.1, 0));
      flyRef.current(pickPosRef.current.clone(), to, color, id);
    }
  };

  const addOne = async (id: string) => {
    const left = stock[id] ?? 0;
    const source = boxesRef.current.find(
      (b) => b.productId === id && SLOT_RANK[b.slotId] === left - 1
    );
    const after = await changeQty(id, 1, 1);
    if (after && source && trayRef.current && flyRef.current) {
      const color = PRODUCTS.find((p) => p.id === id)!.color;
      const to = trayRef.current.localToWorld(new THREE.Vector3(0, 0.1, 0));
      flyRef.current(source.mesh.position.clone(), to, color, id);
    }
  };

  const returnItem = async (id: string, from: THREE.Vector3) => {
    const after = await changeQty(id, -1);
    if (!after) return;
    const target = boxesRef.current.find(
      (b) => b.productId === id && SLOT_RANK[b.slotId] === after[id] - 1
    );
    if (target && flyRef.current) {
      const color = PRODUCTS.find((p) => p.id === id)!.color;
      flyRef.current(from.clone(), target.mesh.position.clone(), color, id);
    }
  };

  useEffect(() => {
    actionsRef.current = { returnItem };
  });

  const placeOrder = () => {
    if (trolleyCount > 0) window.location.href = "/checkout";
  };

  const R = 50;
  const moveStick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.type === "pointermove" && !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = e.currentTarget.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) {
      dx = (dx / len) * R;
      dy = (dy / len) * R;
    }
    stickRef.current = len < 8 ? { x: 0, y: 0 } : { x: dx / R, y: dy / R };
    setKnob({ x: dx, y: dy });
  };
  const resetStick = () => {
    stickRef.current = { x: 0, y: 0 };
    setKnob({ x: 0, y: 0 });
  };

  return (
    <div style={{ position: "fixed", inset: 0 }}>
      <div ref={mountRef} style={{ position: "absolute", inset: 0 }} />
      {loading && (
        <div style={{ position: "absolute", inset: 0, zIndex: 30, display: "flex", alignItems: "center",
          justifyContent: "center", background: "#f4f1ea", color: "#1b5e20", textAlign: "center" }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800 }}>StoreWalk</div>
            <div style={{ marginTop: 8, color: "#555" }}>Loading store…</div>
          </div>
        </div>
      )}
      {showIntro && (
        <div style={{ position: "absolute", inset: 0, zIndex: 20, display: "flex", alignItems: "center",
          justifyContent: "center", padding: 20, background: "rgba(0,0,0,0.35)" }}>
          <div style={{ maxWidth: 340, width: "100%", background: "#fff", borderRadius: 16, padding: 22,
            boxShadow: "0 10px 40px rgba(0,0,0,0.35)", textAlign: "center" }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#1b5e20" }}>Welcome to StoreWalk</div>
            <div style={{ fontStyle: "italic", color: "#555", margin: "4px 0 14px" }}>
              Not your ordinary shopping app.
            </div>
            <div style={{ color: "#222", lineHeight: 1.45 }}>
              Get a trolley first by walking up to the trolleys on your left, then walk towards the door to start shopping.
            </div>
            <div style={{ color: "#666", fontSize: 14, margin: "12px 0 16px" }}>
              Use the joystick to walk and drag the screen to look around.
            </div>
            <button onClick={() => setShowIntro(false)}
              style={{ background: "#1b5e20", color: "#fff", border: "none", borderRadius: 10,
                padding: "10px 28px", fontSize: 16, fontWeight: 700, cursor: "pointer" }}>
              Got it
            </button>
          </div>
        </div>
      )}
      {/* On-screen movement joystick */}
      <div
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          moveStick(e);
        }}
        onPointerMove={moveStick}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        onLostPointerCapture={resetStick}
        style={{
          position: "absolute",
          zIndex: 10,
          left: 28,
          bottom: 35,
          width: 140,
          height: 140,
          borderRadius: "50%",
          background: "rgba(25, 45, 30, 0.35)",
          border: "2px solid rgba(255,255,255,0.75)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          touchAction: "none",
          userSelect: "none"
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.9)",
            border: "2px solid #1b5e20",
            boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
            transform: `translate(${knob.x}px, ${knob.y}px)`,
            pointerEvents: "none"
          }}
        />
      </div>


      <div style={{ position: "absolute", top: 0, left: 0, right: 0, padding: "12px 16px",
        background: "rgba(255,255,255,0.85)", fontWeight: 700, color: "#1b5e20",
        display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>
          StoreWalk
          {([["Produce", 0, 0], ["Pantry", 4.885, 0], ["Snacks", 8.95, 0], ["Household", 13.015, 0], ["Cosmetics", 17.085, 0], ["Butchery", 8.85, -9.3], ["Bakery", 22, -9.3], ["Beverages", 30, 0]] as const).map(([label, x, z]) => (
            <button key={label} onClick={() => walkRef.current(x, z)}
              style={{ marginLeft: 8, padding: "4px 10px", borderRadius: 8, fontSize: 13,
                border: "1px solid #1b5e20", background: "#fff", color: "#1b5e20" }}>
              {label}
            </button>
          ))}
        </span>
        <a href="/track" style={{ marginLeft: "auto", marginRight: 12, fontSize: 14, color: "#1b5e20" }}>
          Track order
        </a>
        <button onClick={() => { setShowTrolley(true); setOrderMsg(null); }}
          style={{ padding: "6px 12px", borderRadius: 8, border: "none",
            background: "#1b5e20", color: "#fff", fontSize: 14 }}>
          Trolley · {trolleyCount} · {money(totalCents)}
        </button>
      </div>

      {notice && (
        <div style={{ position: "absolute", zIndex: 5, top: 56, left: 16, right: 16, padding: "10px 14px",
          borderRadius: 8, background: "#fff3e0", color: "#e65100", fontWeight: 600,
          boxShadow: "0 2px 8px rgba(0,0,0,0.2)" }}>
          {notice}
        </div>
      )}

      {trolleyLines.length > 0 && !showTrolley && (
        <div style={{ position: "absolute", top: 60, left: 12, minWidth: 190, maxWidth: 240,
          maxHeight: "40%", overflow: "hidden", padding: "8px 10px", borderRadius: 10,
          background: "rgba(255,255,255,0.9)", boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
          pointerEvents: "none", fontSize: 13 }}>
          <div style={{ fontWeight: 700, color: "#1b5e20", marginBottom: 4 }}>In your trolley</div>
          {trolleyLines.map((p) => (
            <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "2px 0" }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, flexShrink: 0,
                background: `#${p.color.toString(16).padStart(6, "0")}` }} />
              <span style={{ flex: 1 }}>{p.name} × {trolley[p.id]}</span>
              <span style={{ color: "#555" }}>{money(priceOf(p) * trolley[p.id])}</span>
              <button
                onClick={() =>
                  returnItem(
                    p.id,
                    trayRef.current
                      ? trayRef.current.localToWorld(new THREE.Vector3(0, 0.1, 0))
                      : new THREE.Vector3()
                  )
                }
                style={{ pointerEvents: "auto", width: 40, height: 40, borderRadius: 8,
                  border: "1px solid #b71c1c", background: "#fff", color: "#b71c1c",
                  fontSize: 16, lineHeight: 1, padding: 0, cursor: "pointer" }}>
                −
              </button>
              <button
                onClick={() => addOne(p.id)}
                disabled={(stock[p.id] ?? 0) === 0}
                style={{ pointerEvents: "auto", width: 40, height: 40, borderRadius: 8,
                  border: "1px solid #1b5e20", background: "#fff", color: "#1b5e20",
                  fontSize: 16, lineHeight: 1, padding: 0,
                  cursor: (stock[p.id] ?? 0) === 0 ? "default" : "pointer",
                  opacity: (stock[p.id] ?? 0) === 0 ? 0.4 : 1 }}>
                +
              </button>
            </div>
          ))}
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4,
            paddingTop: 4, borderTop: "1px solid #ddd", fontWeight: 700 }}>
            <span>Total</span>
            <span>{money(totalCents)}</span>
          </div>
        </div>
      )}


      {pendingReturn && !showTrolley && (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 20,
          background: "#fff", borderTopLeftRadius: 16, borderTopRightRadius: 16,
          boxShadow: "0 -4px 16px rgba(0,0,0,0.2)" }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>
            Return {PRODUCTS.find((p) => p.id === pendingReturn)?.name}?
          </div>
          <div style={{ margin: "6px 0 12px", color: "#444" }}>
            It goes back on the shelf and comes out of your trolley.
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => {
                returnItem(pendingReturn, returnPosRef.current ?? new THREE.Vector3());
                setPendingReturn(null);
              }}
              style={{ padding: "10px 16px", borderRadius: 8, border: "none",
                background: "#b71c1c", color: "#fff", fontSize: 16 }}>
              Return to shelf
            </button>
            <button onClick={() => setPendingReturn(null)}
              style={{ padding: "10px 16px", borderRadius: 8, border: "none",
                background: "#eee", color: "#333", fontSize: 16 }}>
              Keep it
            </button>
          </div>
        </div>
      )}

      {selected && !showTrolley && (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 20,
          background: "#fff", borderTopLeftRadius: 16, borderTopRightRadius: 16,
          boxShadow: "0 -4px 16px rgba(0,0,0,0.2)" }}>
          <div key={selected.id} style={{ position: "relative", width: 96, height: 96, borderRadius: 12,
            overflow: "hidden", display: "grid", placeItems: "center", fontSize: 56, marginBottom: 8,
            background: "#f1f1f1" }}>
            {INFO[selected.id]?.icon}
            <img src={`/products/${selected.id}.jpg`} alt={selected.name}
              onError={(e) => { e.currentTarget.style.display = "none"; }}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#222" }}>{selected.name}</div>
          <div style={{ color: "#555", marginTop: 4 }}>{INFO[selected.id]?.about}</div>
          <div style={{ margin: "6px 0 12px", color: "#444" }}>
            {money(priceOf(selected))} · {selected.weight}
          </div>
          <div style={{ marginBottom: 12, color: inStock > 0 ? "#1b5e20" : "#b71c1c", fontWeight: 600 }}>
            {inStock > 0 ? `${inStock} on the shelf` : "None left on the shelf"}
            {(trolley[selected.id] ?? 0) > 0 && (
              <span style={{ color: "#555", fontWeight: 400 }}> · {trolley[selected.id]} in your trolley</span>
            )}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button onClick={() => setAddQty((q) => Math.max(1, q - 1))}
                style={{ width: 34, height: 34, borderRadius: 8, border: "1px solid #1b5e20", background: "#fff", color: "#1b5e20", fontSize: 18 }}>−</button>
              <span style={{ minWidth: 24, textAlign: "center", fontWeight: 600 }}>
                {Math.max(1, Math.min(addQty, inStock))}
              </span>
              <button onClick={() => setAddQty((q) => Math.min(inStock, q + 1))}
                disabled={addQty >= inStock}
                style={{ width: 34, height: 34, borderRadius: 8, border: "1px solid #1b5e20", background: "#fff", color: "#1b5e20", fontSize: 18 }}>+</button>
            </div>
            <button onClick={() => { addFromShelf(selected.id, Math.max(1, Math.min(addQty, inStock))); setAddQty(1); }} disabled={inStock === 0}
              style={{ padding: "10px 16px", borderRadius: 8, border: "none",
                background: inStock > 0 ? "#1b5e20" : "#9e9e9e", color: "#fff", fontSize: 16 }}>
              Add {Math.max(1, Math.min(addQty, inStock))} to trolley
            </button>
            {(trolley[selected.id] ?? 0) > 0 && (
              <button
                onClick={() =>
                  returnItem(
                    selected.id,
                    trayRef.current
                      ? trayRef.current.localToWorld(new THREE.Vector3(0, 0.1, 0))
                      : new THREE.Vector3()
                  )
                }
                style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #b71c1c",
                  background: "#fff", color: "#b71c1c", fontSize: 16 }}>
                Return one
              </button>
            )}
            {MODEL_FILES[selected.id] && (
              <button onClick={() => setView3d(selected.id)}
                style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #1b5e20",
                  background: "#fff", color: "#1b5e20", fontSize: 16 }}>
                View in 3D
              </button>
            )}
            <button onClick={() => setSelectedId(null)}
              style={{ padding: "10px 16px", borderRadius: 8, border: "none",
                background: "#eee", color: "#333", fontSize: 16 }}>
              Close
            </button>
          </div>
        </div>
      )}

      {view3d && MODEL_FILES[view3d] && (
        <ModelViewer
          key={view3d}
          file={MODEL_FILES[view3d]}
          title={PRODUCTS.find((p) => p.id === view3d)?.name ?? ""}
          price={money(priceOf(PRODUCTS.find((p) => p.id === view3d) ?? PRODUCTS[0]))}
          onClose={() => setView3d(null)}
        />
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
                <div style={{ color: "#555", fontSize: 14 }}>{money(priceOf(p))} each · {p.weight}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button onClick={() => changeQty(p.id, -1)}
                  style={{ width: 34, height: 34, borderRadius: 8, border: "1px solid #1b5e20", background: "#fff", color: "#1b5e20", fontSize: 18 }}>−</button>
                <span style={{ minWidth: 20, textAlign: "center" }}>{trolley[p.id]}</span>
                <button onClick={() => changeQty(p.id, 1)} disabled={available(p.id) === 0}
                  style={{ width: 34, height: 34, borderRadius: 8, border: "1px solid #1b5e20", background: "#fff", color: "#1b5e20", fontSize: 18 }}>+</button>
                <span style={{ minWidth: 80, textAlign: "right", fontWeight: 600 }}>{money(priceOf(p) * trolley[p.id])}</span>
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
              Checkout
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
