import * as THREE from 'three';

export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const rand = (a, b) => a + Math.random() * (b - a);

export function setup(canvas, fov) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 1, 5000);
  scene.add(new THREE.AmbientLight(0xffffff, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-1, 1, 1.4);
  scene.add(sun);
  return { renderer, scene, camera, sun };
}

// Renders only while the canvas is on screen.
export function loop({ renderer, scene, camera }, frame, fit) {
  const canvas = renderer.domElement;
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    fit?.();
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas);
  const tick = (ms) => { frame(ms / 1000); renderer.render(scene, camera); };
  new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? tick : null)).observe(canvas);
}

// Irregular tessera: a jittered polygon with a small bevelled thickness.
export function shard(sides) {
  const shape = new THREE.Shape(Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2 + rand(-.25, .25) + Math.PI / sides;
    const r = rand(.85, 1.12);
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
  }));
  return new THREE.ExtrudeGeometry(shape, { depth: .35, bevelThickness: .18, bevelSize: .12, bevelSegments: 1 });
}
