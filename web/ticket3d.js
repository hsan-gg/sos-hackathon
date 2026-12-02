import * as THREE from 'three';
import { still, rand, setup, loop, shard } from './three-kit.js';

// Floating paper ticket in a swirl of tesserae.
export function createTicket(canvas) {
  const ctx = setup(canvas, 38);
  ctx.camera.position.z = 11;
  const face = Object.assign(document.createElement('canvas'), { width: 320, height: 480 });
  const g = face.getContext('2d');
  g.fillStyle = '#F8FAFC'; g.fillRect(0, 0, 320, 480);
  g.fillStyle = '#00AEEF'; g.fillRect(0, 0, 320, 70);
  g.fillStyle = '#0E0868'; g.font = '700 28px sans-serif'; g.fillText('TICKET (démo)', 24, 46);
  g.fillStyle = '#9aa3b5';
  for (let y = 110; y < 330; y += 36) { g.fillRect(24, y, 170, 10); g.fillRect(240, y, 56, 10); }
  g.fillStyle = '#C82A45'; g.font = '700 23px sans-serif'; g.fillText('Don volontaire SOS', 24, 376);
  g.fillStyle = '#0E0868'; for (let x = 24; x < 296; x += 9) g.fillRect(x, 408, 3 + (x % 4), 48);
  const texture = new THREE.CanvasTexture(face);
  texture.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.PlaneGeometry(3.4, 5.1, 20, 30);
  const base = geometry.attributes.position.array.slice();
  const paper = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture, side: THREE.DoubleSide, roughness: .8 }));
  ctx.scene.add(paper);

  const bits = Array.from({ length: 130 }, (_, i) => {
    const mesh = new THREE.Mesh(shard(4 + (i % 3)), new THREE.MeshStandardMaterial({ color: ['#00AEEF', '#0077CC', '#F8FAFC', '#ffc93c', '#C82A45'][i % 11 === 0 ? 4 : i % 4], roughness: .3 }));
    mesh.scale.setScalar(rand(.07, .2));
    ctx.scene.add(mesh);
    return { mesh, angle: rand(0, 7), radius: rand(3, 8), y: rand(-3.5, 3.5), speed: rand(.1, .35) };
  });

  let burst = 0, time = 0;
  loop(ctx, (now) => {
    const t = still ? 0 : now;
    const dt = Math.min(.05, now - time); time = now;
    burst = Math.max(0, burst - dt * .7);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(base[i * 3 + 1] * 1.3 + t * 1.8) * .16 + Math.sin(base[i * 3] * 1.1 + t) * .1);
    p.needsUpdate = true;
    geometry.computeVertexNormals();
    paper.rotation.set(Math.sin(t * .5) * .1, Math.sin(t * .7) * .45, -.08 + burst * 6.28);
    paper.position.y = Math.sin(t * 1.1) * .2;
    for (const b of bits) {
      const a = b.angle + t * (b.speed + burst);
      const r = b.radius + burst * 4;
      b.mesh.position.set(Math.cos(a) * r, b.y + Math.sin(a * 2) * .3, Math.sin(a) * r * .4 - 4);
      b.mesh.rotation.set(a * 2, a * 3, a);
    }
  });
  return { celebrate() { if (!still) burst = 1; } };
}
