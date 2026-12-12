import * as THREE from "three";

export function placeInstanced(
  src: THREE.Object3D,
  spots: THREE.Vector3[],
  pid: string,
  parent: THREE.Object3D,
  selectable: THREE.Object3D[],
  tagFn: (o: THREE.Object3D, pid: string, sel: THREE.Object3D[]) => void
) {
  if (!spots.length) return;
  src.updateMatrixWorld(true);
  const inv = src.matrixWorld.clone().invert();
  const place = new THREE.Matrix4();
  const out = new THREE.Matrix4();
  src.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const rel = inv.clone().multiply(m.matrixWorld);
    const im = new THREE.InstancedMesh(m.geometry, m.material, spots.length);
    spots.forEach((p, i) => {
      place.compose(p, src.quaternion, src.scale);
      im.setMatrixAt(i, out.multiplyMatrices(place, rel));
    });
    im.instanceMatrix.needsUpdate = true;
    (im as any).computeBoundingSphere?.();
    parent.add(im);
    tagFn(im, pid, selectable);
  });
}
