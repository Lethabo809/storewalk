import * as THREE from "three";
import { makeSignTexture } from "./produceDecor";

type ProduceProduct = {
  id: string;
  name: string;
  priceCents: number;
};

export function buildProduceAisle(
  scene: THREE.Scene,
  _products: ProduceProduct[]
) {
  const light = new THREE.PointLight(0xffe6b8, 18, 18);
  light.position.set(0, 3, -3);
  scene.add(light);

  const walnut = new THREE.MeshStandardMaterial({ color: 0x6b4527, roughness: 0.55 });

  const board = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.42, 0.18), walnut);
  board.position.set(0, 2.65, -3);
  scene.add(board);

  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(5.88, 0.04, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x4a2e18, roughness: 0.6 })
  );
  cap.position.set(0, 2.88, -3);
  scene.add(cap);

  const texture = makeSignTexture();
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.7, 0.38),
    new THREE.MeshStandardMaterial({
      map: texture,
      emissiveMap: texture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.35,
      roughness: 0.6,
    })
  );
  sign.position.set(0, 2.65, -2.909);
  scene.add(sign);

  const led = new THREE.Mesh(
    new THREE.BoxGeometry(5.4, 0.02, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xffe8bd })
  );
  led.position.set(0, 2.42, -2.93);
  scene.add(led);
}
