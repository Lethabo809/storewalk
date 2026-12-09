// Realistic shop price tickets: a thin metal stick pushed into the produce,
// with a small tilted plastic holder on top showing the name and the price.
import * as THREE from "three";

const CARD_W = 0.24; // metres
const CARD_H = 0.15;
const TILT = 0.3; // radians: leans back so shoppers can read it from above

function makeTicketTexture(name: string, priceCents: number) {
  const W = 640, H = 400;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;

  // paper
  ctx.fillStyle = "#fbfaf4";
  ctx.fillRect(0, 0, W, H);

  // green name band (same green as the aisle sign) with a gold line under it
  const g = ctx.createLinearGradient(0, 0, 0, 100);
  g.addColorStop(0, "#2d7a47");
  g.addColorStop(1, "#1f5c33");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 100);
  ctx.fillStyle = "#c9a24f";
  ctx.fillRect(0, 100, W, 5);

  const title = name.toUpperCase();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = 62;
  ctx.font = `bold ${size}px "Arial Black", Arial, sans-serif`;
  while (ctx.measureText(title).width > W * 0.9 && size > 24) {
    size -= 2;
    ctx.font = `bold ${size}px "Arial Black", Arial, sans-serif`;
  }
  ctx.fillStyle = "#fffbe8";
  ctx.fillText(title, W / 2, 54);

  // price: small R, big rands, small raised cents (like a real ticket)
  const rands = String(Math.floor(priceCents / 100));
  const cents = String(priceCents % 100).padStart(2, "0");
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = 'bold 72px Arial, sans-serif';
  const wR = ctx.measureText("R").width;
  ctx.font = 'bold 210px "Arial Black", Arial, sans-serif';
  const wRands = ctx.measureText(rands).width;
  ctx.font = 'bold 96px Arial, sans-serif';
  const wCents = ctx.measureText(cents).width;
  const total = wR + 8 + wRands + 6 + wCents;
  let x = (W - total) / 2;
  ctx.fillStyle = "#c8102e";
  ctx.font = 'bold 72px Arial, sans-serif';
  ctx.fillText("R", x, 215);
  x += wR + 8;
  ctx.font = 'bold 210px "Arial Black", Arial, sans-serif';
  ctx.fillText(rands, x, 300);
  x += wRands + 6;
  ctx.font = 'bold 96px Arial, sans-serif';
  ctx.fillText(cents, x, 215);

  // footer: unit and VAT note
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(30, 332, W - 60, 3);
  ctx.fillStyle = "#333";
  ctx.textBaseline = "middle";
  ctx.font = 'bold italic 46px Arial, sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("each", 40, 368);
  ctx.font = '30px Arial, sans-serif';
  ctx.fillStyle = "#666";
  ctx.textAlign = "right";
  ctx.fillText("incl. VAT", W - 40, 368);

  // thin printed edge
  ctx.strokeStyle = "rgba(0,0,0,0.18)";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// The ticket stands on y = 0 (bottom of the stick) and faces +z.
// `side` turns it to face the aisle. `pid` makes it clickable like the crate.
export function buildPriceTicket(name: string, priceCents: number, stickLen: number, side: -1 | 1, pid: string) {
  const root = new THREE.Group();
  root.rotation.y = side === 1 ? Math.PI : 0;

  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, stickLen, 8),
    new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.4 })
  );
  stick.position.y = stickLen / 2;
  root.add(stick);

  const head = new THREE.Group();
  head.position.y = stickLen;
  head.rotation.x = -TILT;
  root.add(head);

  const cy = CARD_H / 2 + 0.01;
  const plastic = new THREE.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.5 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(CARD_W + 0.016, CARD_H + 0.012, 0.008), plastic);
  back.position.set(0, cy, -0.005);
  head.add(back);
  const lip = new THREE.Mesh(
    new THREE.BoxGeometry(CARD_W + 0.016, 0.01, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xcfcfc8, roughness: 0.5 })
  );
  lip.position.set(0, 0.004, 0.006);
  head.add(lip);
  const card = new THREE.Mesh(
    new THREE.PlaneGeometry(CARD_W, CARD_H),
    new THREE.MeshStandardMaterial({ map: makeTicketTexture(name, priceCents), roughness: 0.55 })
  );
  card.position.set(0, cy, 0);
  head.add(card);

  root.traverse((o) => { o.userData.ticketPid = pid; });
  return root;
}
