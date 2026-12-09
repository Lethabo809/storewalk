import * as THREE from 'three';

export function createTicker(text = 'OPEN • WELCOME TO STOREWALK • ') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 64);
  g.fillStyle = '#ffb000';
  g.font = 'bold 44px monospace';
  g.fillText(text, 0, 46);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.x = 0.5;
  tex.magFilter = THREE.NearestFilter;

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.15),
    new THREE.MeshBasicMaterial({ map: tex })
  );

  const update = (delta: number) => {
    tex.offset.x += delta * 0.15;
  };

  return { mesh, update };
}
