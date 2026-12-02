import * as THREE from 'three';
import { W, H, ROAD, paintMural } from './art.js';
import { still, rand, setup, loop, shard } from './three-kit.js';

function cutTiles() {
  const art = paintMural();
  const pixels = art.getContext('2d').getImageData(0, 0, W, H).data;
  const road = new THREE.SplineCurve(ROAD.map(([x, y]) => new THREE.Vector2(x, y)));
  const samples = road.getSpacedPoints(400);
  const nearRoad = (x, y) => samples.some((p, i) => (p.x - x) ** 2 + (p.y - y) ** 2 < (34 - i * .05) ** 2);
  const tiles = [];
  const step = 8;
  for (let y = step / 2; y < H; y += step) {
    for (let x = step / 2; x < W; x += step) {
      const px = x + rand(-1.3, 1.3), py = y + rand(-1.3, 1.3);
      if (nearRoad(px, py)) continue;
      const i = (Math.floor(Math.min(H - 1, py)) * W + Math.floor(Math.min(W - 1, px))) * 4;
      const color = new THREE.Color().setRGB(pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255, THREE.SRGBColorSpace);
      tiles.push({ x: px, y: py, color: color.offsetHSL(0, 0, rand(-.045, .045)), sx: rand(4.1, 4.9), sy: rand(3.7, 4.7), rot: rand(-.35, .35), z: rand(0, 5), at: (px / W) * .92 + rand(0, .08) });
    }
  }
  // Road pieces are elongated and follow the curve.
  for (let i = 0; i <= 150; i++) {
    const u = i / 150;
    const p = road.getPointAt(u), t = road.getTangentAt(u);
    const half = 30 - u * 20;
    for (let lane = -2; lane <= 2; lane++) {
      const o = (lane / 2.4) * half;
      tiles.push({ x: p.x - t.y * o, y: p.y + t.x * o, color: new THREE.Color(lane === 0 && i % 4 < 2 ? '#ffc93c' : Math.abs(lane) === 2 ? '#F8FAFC' : '#2b2f77').offsetHSL(0, 0, rand(-.04, .04)), sx: rand(4.5, 6), sy: Math.max(1.8, half / 6), rot: -Math.atan2(t.y, t.x), z: rand(5, 7), at: u * .9 * (p.x / W) });
    }
  }
  return tiles;
}

// Unlit stones keep a hint of their colour so the picture reads before any donation.
const UNLIT = new THREE.Color('#2a3170');
const muted = (c) => new THREE.Color().lerpColors(UNLIT, c, .38);

export function createMural(canvas, anchors = []) {
  const ctx = setup(canvas, 30);
  const group = new THREE.Group();
  ctx.scene.add(group);
  const material = new THREE.MeshStandardMaterial({ roughness: .34, metalness: .08 });
  const all = cutTiles();
  const batches = [4, 5, 6, 4].map((sides, k) => {
    const tiles = all.filter((_, i) => i % 4 === k).map((t) => ({ ...t, dim: muted(t.color), delay: (t.x / W) * 1.1 + rand(0, .5) }));
    const mesh = new THREE.InstancedMesh(shard(sides), material, tiles.length);
    group.add(mesh);
    return { mesh, tiles };
  });
  const dummy = new THREE.Object3D();
  const mixed = new THREE.Color();
  const place = (age) => {
    for (const { mesh, tiles } of batches) {
      tiles.forEach((t, i) => {
        const k = Math.min(1, Math.max(0, (age - t.delay) / .9));
        const away = (1 - k) ** 3;
        dummy.position.set(t.x - W / 2, H / 2 - t.y + away * 90, t.z + away * 500);
        dummy.rotation.set(away * 4, away * 3, t.rot);
        dummy.scale.set(t.sx, t.sy, 4);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  // Colours only, never geometry, so the reveal stays smooth on phones; the front glows as it passes.
  const glow = new THREE.Color('#ffffff');
  const paint = (level, front) => {
    for (const { mesh, tiles } of batches) {
      tiles.forEach((t, i) => {
        mixed.lerpColors(t.dim, t.color, Math.min(1, Math.max(0, (level - t.at) / .04 + .5)));
        if (front) mixed.lerp(glow, .55 * Math.exp(-(((level - t.at) / .02) ** 2)));
        mesh.setColorAt(i, mixed);
      });
      mesh.instanceColor.needsUpdate = true;
    }
  };

  const pointer = { x: 0, y: 0 };
  // Camera: x, y in mural units from its centre; zoom 1 shows the whole mural.
  const view = { x: 0, y: 0, zoom: 1 }, goal = { ...view };
  let baseZ = 1000, half = 1;
  const clamp = (v) => {
    v.zoom = Math.min(6, Math.max(1, v.zoom));
    const z = baseZ / v.zoom;
    const hw = Math.max(0, W / 2 - z * half * ctx.camera.aspect), hh = Math.max(0, H / 2 - z * half);
    v.x = Math.min(hw, Math.max(-hw, v.x));
    v.y = Math.min(hh, Math.max(-hh, v.y));
    return v;
  };
  const unitsPerPx = () => (2 * (baseZ / view.zoom) * half) / canvas.clientHeight;

  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    pointer.x = e.offsetX / canvas.clientWidth - .5;
    pointer.y = e.offsetY / canvas.clientHeight - .5;
    if (!drag) return;
    const u = unitsPerPx();
    goal.x -= (e.clientX - drag.x) * u;
    goal.y += (e.clientY - drag.y) * u;
    drag.x = e.clientX; drag.y = e.clientY;
    clamp(goal);
  });
  const endDrag = () => { drag = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('dblclick', (e) => {
    const u = unitsPerPx();
    goal.x = view.x + (e.offsetX - canvas.clientWidth / 2) * u;
    goal.y = view.y - (e.offsetY - canvas.clientHeight / 2) * u;
    goal.zoom = goal.zoom >= 5 ? 1 : goal.zoom * 1.8;
    clamp(goal);
  });
  // Trackpad pinch arrives as ctrl+wheel; plain wheel keeps scrolling the page.
  canvas.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    goal.zoom *= Math.exp(-e.deltaY * .01);
    clamp(goal);
  }, { passive: false });

  const anchor = new THREE.Vector3();
  const placeAnchors = () => anchors.forEach(({ el, x, y }) => {
    anchor.set(x - W / 2, H / 2 - y, 12).applyMatrix4(group.matrixWorld).project(ctx.camera);
    el.style.left = `${(anchor.x + 1) * 50}%`;
    el.style.top = `${(1 - anchor.y) * 50}%`;
    // Never hide the button holding keyboard focus.
    el.style.visibility = (Math.abs(anchor.x) < 1 && Math.abs(anchor.y) < 1) || el === document.activeElement ? 'visible' : 'hidden';
  });

  let target = 0, shown = 0, born = null, last = 0;
  place(still ? 99 : 0);
  paint(-1);
  // Easing per second, not per frame: the same speed on a slow phone and a fast laptop.
  const approach = (rate, dt) => (still ? 1 : 1 - Math.exp(-rate * dt));
  loop(ctx, (now) => {
    born ??= now;
    const age = now - born;
    const dt = Math.min(.1, now - (last || now));
    last = now;
    if (Math.abs(target - shown) > .0015) {
      shown += (target - shown) * approach(1.6, dt);
      paint(shown <= .001 ? -1 : shown, true);
    } else if (shown !== target) {
      shown = target;
      paint(shown <= .001 ? -1 : shown, false);
    }
    if (!still && age < 3) place(age);
    const k = approach(7, dt);
    for (const key of ['x', 'y', 'zoom']) view[key] += (goal[key] - view[key]) * k;
    clamp(view);
    ctx.camera.position.set(view.x, view.y, baseZ / view.zoom);
    if (!still) {
      // Less tilt when zoomed in, so the edges of the mural never show.
      const tilt = drag ? 0 : 1 / view.zoom;
      group.rotation.y += (pointer.x * .08 * tilt - group.rotation.y) * .05;
      group.rotation.x += (pointer.y * .06 * tilt - group.rotation.x) * .05;
      ctx.sun.position.x = Math.sin(now * .45) * 1.4;
    }
    if (drop) animateDrop(now);
    group.updateMatrixWorld();
    ctx.camera.updateMatrixWorld();
    placeAnchors();
  }, () => {
    half = Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov / 2));
    // Zoom 1 fits the whole mural on any screen; zoom in to explore.
    baseZ = Math.max(H / 2 / half, W / 2 / half / ctx.camera.aspect) * 1.02;
    clamp(goal);
  });

  // The donor's ticket flies into the mural, shatters, and its pieces become the newest stones.
  let drop = null;
  const front = (fraction) => Math.max(.06, Math.min(1, fraction)) * W;
  function dropTicket(fraction, amount, rank) {
    if (drop) finishDrop(drop);
    return new Promise((done) => {
      focus(front(fraction), 400, 2.2);
      if (still) { target = fraction >= 1 ? 1.05 : fraction; done(); return; }
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(96, 144), new THREE.MeshStandardMaterial({ map: ticketTexture(amount, rank), side: THREE.DoubleSide, roughness: .8 }));
      const pieces = Array.from({ length: 110 }, () => ({ ox: rand(-48, 48), oy: rand(-72, 72), tx: rand(-80, 80), ty: rand(-34, 34), spin: rand(-7, 7) }));
      const shards = new THREE.InstancedMesh(shard(5), new THREE.MeshStandardMaterial({ roughness: .25, metalness: .1, emissive: 0x111133 }), pieces.length);
      const palette = ['#F8FAFC', '#00AEEF', '#0077CC', '#ffc93c', '#C82A45'].map((c) => new THREE.Color(c));
      pieces.forEach((_, i) => shards.setColorAt(i, palette[i % 9 === 0 ? 4 : i % 4]));
      shards.visible = false;
      group.add(paper, shards);
      drop = { t0: null, paper, shards, pieces, x: front(fraction) - W / 2, y: H / 2 - 420, fraction, done };
    });
  }
  function animateDrop(now) {
    const d = drop;
    d.t0 ??= now;
    // The loop pauses off screen: resume the animation where it stopped, not skip it.
    if (d.last && now - d.last > .1) d.t0 += now - d.last - 1 / 60;
    d.last = now;
    const t = now - d.t0;
    if (t < 1.5) {
      const k = 1 - (1 - t / 1.5) ** 3;
      d.paper.position.set(d.x, d.y + 60 + (1 - k) * 140, 70 + (1 - k) * 600);
      d.paper.rotation.set((1 - k) * 1.3, (1 - k) * 6.28, Math.sin(t * 4) * .08);
      return;
    }
    if (t < 2.1) { d.paper.position.z = 70 + Math.sin((t - 1.5) * 14) * 4; return; }
    d.paper.visible = false;
    d.shards.visible = true;
    if (!d.lit) { d.lit = true; target = Math.max(target, d.fraction >= 1 ? 1.05 : d.fraction); }
    const e = 1 - (1 - Math.min(1, (t - 2.1) / 1.1)) ** 2;
    d.pieces.forEach((p, i) => {
      dummy.position.set(d.x + p.ox + (p.tx - p.ox) * e, d.y + 60 + p.oy + (p.ty - p.oy - 60) * e, 70 * (1 - e) + 10 + Math.sin(e * Math.PI) * 90);
      dummy.rotation.set(p.spin * (1 - e), p.spin * (1 - e) * .7, p.spin);
      dummy.scale.set(8 - e * 3.4, 8 - e * 3.8, 5);
      dummy.updateMatrix();
      d.shards.setMatrixAt(i, dummy.matrix);
    });
    d.shards.instanceMatrix.needsUpdate = true;
    if (t >= 3.3) finishDrop(d);
  }
  function finishDrop(d) {
    // The pieces stay: they are this donor's stones until the page reloads.
    group.remove(d.paper);
    [d.paper.geometry, d.paper.material.map, d.paper.material].forEach((x) => x.dispose());
    if (!d.lit) target = Math.max(target, d.fraction >= 1 ? 1.05 : d.fraction);
    drop = null;
    d.done();
  }

  const focus = (x, y, zoom) => Object.assign(goal, clamp({ x: x - W / 2, y: H / 2 - y, zoom }));
  return {
    reveal(fraction) { target = fraction >= 1 ? 1.05 : fraction; },
    focus,
    // Where the lit part of the road currently ends: the newest stones.
    focusFront() { focus(front(target), 400, 2.2); },
    dropTicket,
    zoomBy(f) { goal.zoom *= f; clamp(goal); },
    reset() { Object.assign(goal, clamp({ x: 0, y: 0, zoom: 1 })); },
  };
}

function ticketTexture(amount, rank) {
  const face = Object.assign(document.createElement('canvas'), { width: 256, height: 384 });
  const g = face.getContext('2d');
  g.fillStyle = '#F8FAFC'; g.fillRect(0, 0, 256, 384);
  g.fillStyle = '#00AEEF'; g.fillRect(0, 0, 256, 60);
  g.fillStyle = '#0E0868'; g.font = '800 30px Cairo, sans-serif'; g.fillText('Merci !', 20, 42);
  g.fillStyle = '#c3cad6'; for (let y = 86; y < 190; y += 26) { g.fillRect(20, y, 130, 8); g.fillRect(190, y, 46, 8); }
  g.fillStyle = '#C82A45'; g.font = '700 19px Quicksand, sans-serif'; g.fillText('Don volontaire SOS', 20, 232);
  g.fillStyle = '#0E0868'; g.font = '800 44px Cairo, sans-serif'; g.fillText(amount, 20, 284);
  g.font = '700 18px Quicksand, sans-serif'; g.fillText(`Ticket n° ${rank}`, 20, 316);
  for (let x = 20; x < 236; x += 7) g.fillRect(x, 334, 2 + (x % 3), 34);
  const texture = new THREE.CanvasTexture(face);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
