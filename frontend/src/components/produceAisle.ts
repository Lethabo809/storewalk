import * as THREE from "three";

type ProduceProduct = {
  id: string;
  name: string;
  priceCents: number;
};

const DISPLAY_X = 2.25;

export function buildProduceAisle(
  scene: THREE.Scene,
  _products: ProduceProduct[]
) {

  const light = new THREE.PointLight(0xffe6b8, 18, 18);
  light.position.set(0, 3, -3);
  scene.add(light);

  const wood = new THREE.MeshStandardMaterial({
    color: 0x795438,
    roughness: 0.78
  });

  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 0.42, 0.18),
    wood
  );
  fascia.position.set(0, 2.65, -3);
  scene.add(fascia);

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 128;

  const context = canvas.getContext("2d");

  if (context) {
    context.fillStyle = "#795438";
    context.fillRect(0, 0, 1024, 128);
    context.fillStyle = "#fff5df";
    context.font = "bold 66px Arial";
    context.textAlign = "center";
    context.fillText("FRESH PRODUCE", 512, 86);
  }

  const texture = new THREE.CanvasTexture(canvas);

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.7, 0.38),
    new THREE.MeshBasicMaterial({ map: texture })
  );

  sign.position.set(0, 2.65, -2.89);
  scene.add(sign);
}
