import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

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
  const loader = new GLTFLoader();

  loader.load("/models/model.glb", (gltf) => {
    const source = gltf.scene;

    source.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(source);
    const originalSize = bounds.getSize(new THREE.Vector3());

    if (!originalSize.x || !originalSize.y || !originalSize.z) {
      console.error("ShopWalk: invalid produce model dimensions.");
      return;
    }

    const centre = bounds.getCenter(new THREE.Vector3());
    source.position.set(-centre.x, -bounds.min.y, -centre.z);
    source.updateMatrixWorld(true);

    const normalisedBounds = new THREE.Box3().setFromObject(source);
    const size = normalisedBounds.getSize(new THREE.Vector3());

    const scale = Math.min(1.65 / size.x, 2.0 / size.y, 2.3 / size.z);

    for (const side of [-1, 1]) {
      for (let bay = 0; bay < 6; bay++) {
        const display = source.clone(true);

        display.scale.setScalar(scale);
        display.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
        display.position.set(side * DISPLAY_X, 0, 5.8 - bay * 2.3);

        display.traverse((object) => {
          if (object instanceof THREE.Mesh) {
            object.castShadow = true;
            object.receiveShadow = true;
          }
        });

        scene.add(display);
      }
    }

    console.info("ShopWalk: produce display rows loaded.");
  }, undefined, (error) => {
    console.error("ShopWalk: produce model failed to load", error);
  });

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
