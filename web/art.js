// The mural's source painting. mosaic.js cuts it into 8 px tesserae of one flat colour each,
// so forms are bold and outlined, and the smallest figures are drawn straight on that grid.
export const W = 1200;
export const H = 520;
export const ROAD = [[-20, 458], [130, 450], [280, 462], [430, 452], [580, 452], [720, 448], [850, 440], [950, 414], [1010, 382], [1040, 354]];
// Where each hotspot sits on the painting, in mural pixels.
export const PLACES = { books: [270, 345], supplies: [486, 330], bus: [752, 350], school: [1040, 240] };

const NAVY = '#0E0868', BLUE = '#0077CC', CYAN = '#00AEEF', CLOUD = '#F8FAFC', ROSE = '#C82A45', INK = '#232323', SUN = '#ffc93c';
const CELL = 8;
const SKY = ['#0b2a7e', '#103b96', '#1650ad', '#1f67c1', '#2b80d2', '#3f9de1', '#5fb8eb', '#8ccff3', '#bfe6f9'];
const GLASS = '#c4ecfb', HAIR = '#2a1810', OLIVES = ['#5d8236', '#6f9741', '#7fa64b'];
const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
// Seen from behind, so no faces: hair, backpack, hands held.
const GIRL = ['.hhhh.', 'hhhhhh', 'hhhhhh', 'hhhhhh', 'thhhht', 'tbbbbt', 'tboobt', 'sbbbbs', '.kkkk.', 'kkkkkk', '.s..s.', '.f..f.'];
const BOY = ['.hhhh.', 'hhhhhh', 'hhhhhh', '.hhhh.', 'tbbbbt', 'tbbbbt', 'tboobt', 'sbbbbs', '.kkkk.', '.s..s.', '.f..f.'];
const LITTLE = ['.hhhh.', 'hhhhhh', '.hhhh.', 'tbbbbt', 'tboobt', 'sbbbbs', '.kkkk.', '.s..s.', '.f..f.'];

const hash = (i, j) => (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0;

function pen(g) {
  const paint = (color) => { g.fillStyle = color; g.fill(); };
  const path = (pts) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); };
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const p = {
    g,
    poly: (color, pts) => { path(pts); paint(color); },
    // Closed shape with soft corners: curves through the midpoints of its edges.
    blob: (color, pts) => {
      g.beginPath();
      g.moveTo(...mid(pts.at(-1), pts[0]));
      pts.forEach((a, i) => g.quadraticCurveTo(...a, ...mid(a, pts[(i + 1) % pts.length])));
      paint(color);
    },
    box: (color, x, y, w, h, r = 0) => { g.beginPath(); g.roundRect(x, y, w, h, r); paint(color); },
    dot: (color, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); paint(color); },
    line: (color, width, pts) => { path(pts); g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.stroke(); },
    // Fills everything below a gentle wave.
    ridge: (color, y, amp, period, phase) => p.poly(color, [[0, H], ...Array.from({ length: 61 }, (_, i) => [i * 20, y + Math.sin((i * 20 * 2 * Math.PI) / period + phase) * amp]), [W, H]]),
    // Pixel art straight on the tessera grid: one character, one stone.
    sprite: (x, y, rows, colors) => rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (!colors[ch]) return;
      g.fillStyle = colors[ch];
      g.fillRect(x + i * CELL, y + j * CELL, CELL, CELL);
    })),
    // Scattered single stones: flowers, wave glints.
    speckle: (x0, y0, x1, y1, every, colors) => {
      for (let j = Math.ceil(y0 / CELL); j < y1 / CELL; j++) {
        for (let i = Math.ceil(x0 / CELL); i < x1 / CELL; i++) {
          const k = hash(i, j);
          if (k % every === 0) { g.fillStyle = colors[(k >> 9) % colors.length]; g.fillRect(i * CELL, j * CELL, CELL, CELL); }
        }
      }
    },
  };
  return p;
}

const cloud = (p, x, y, s) => {
  [[-38, 4, 22], [-10, -10, 30], [24, -2, 24], [48, 8, 16]].forEach(([dx, dy, r]) => p.dot(CLOUD, x + dx * s, y + dy * s, r * s));
  p.box(CLOUD, x - 58 * s, y + 4 * s, 120 * s, 20 * s, 10 * s);
};

const olive = (p, x, y, s = 1) => {
  p.poly('#6b4a30', [[x - 7 * s, y], [x - 10 * s, y - 26 * s], [x - 3 * s, y - 42 * s], [x + 6 * s, y - 40 * s], [x + 3 * s, y - 24 * s], [x + 8 * s, y]]);
  [[-20, -50, 20, 0], [16, -54, 22, 1], [-2, -72, 22, 2], [28, -38, 14, 0], [-30, -36, 14, 1]].forEach(([dx, dy, r, c]) => p.dot(OLIVES[c], x + dx * s, y + dy * s, r * s));
  [[-8, -78], [20, -60], [-24, -52]].forEach(([dx, dy]) => p.dot('#b7cf8a', x + dx * s, y + dy * s, 7 * s));
};

function sky(p) {
  SKY.forEach((color, i) => p.ridge(color, i * 26 - 8, i && 5, 430, i * 1.4));
  const [x, y] = [800, 100];
  [[122, '#3d9be0'], [100, '#63baed'], [82, '#9fd8f6']].forEach(([r, c]) => p.dot(c, x, y, r));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, at = (r, da) => [x + Math.cos(a + da) * r, y + Math.sin(a + da) * r];
    p.poly(SUN, [at(56, -.2), at(i % 2 ? 92 : 108, 0), at(56, .2)]);
  }
  p.dot(SUN, x, y, 60);
  p.dot('#ffe39a', x - 8, y - 8, 34);
  cloud(p, 200, 80, 1); cloud(p, 590, 52, .8); cloud(p, 1150, 112, .65);
  // One heart above the village: the care the journey starts from.
  p.sprite(96, 136, HEART, { '#': ROSE });
}

function land(p) {
  p.box('#1c6fc2', 0, 214, W, 70);
  p.box('#2b8bd8', 0, 238, W, 10);
  p.speckle(0, 216, W, 256, 9, [CLOUD, '#7fd0f5']);
  p.blob('#3c7cc3', [[440, 330], [520, 250], [640, 214], [780, 200], [900, 170], [1020, 146], [1120, 158], [1220, 176], [1240, 330]]);
  p.blob('#2c95b5', [[600, 330], [700, 252], [820, 236], [920, 222], [1000, 234], [1090, 220], [1180, 228], [1240, 330]]);
  p.ridge('#4db58c', 256, 6, 380, 1);
  for (let row = 0; row < 2; row++) for (let x = 12 + row * 22; x < W; x += 44) p.dot('#3f8a4a', x, 272 + row * 16, 8);
  p.ridge('#2a9e80', 300, 10, 520, 2.2);
  p.ridge('#17836e', 396, 8, 460, .4);
  p.speckle(0, 304, W, 496, 23, [SUN, CLOUD, '#8fdcf7']);
}

function village(p) {
  olive(p, 28, 262, .7);
  const house = (x, y, w, h, door) => {
    p.box(CLOUD, x, y, w, h);
    p.box('#cfe0ee', x + w - 14, y, 14, h);
    p.box(CLOUD, x - 4, y - 6, w + 8, 8, 2);
    p.box(door, x + w / 2 - 9, y + h - 34, 18, 34, [9, 9, 0, 0]);
  };
  house(6, 256, 64, 60, BLUE);
  p.dot(BLUE, 104, 238, 26);
  house(66, 238, 76, 78, CYAN);
  house(138, 270, 52, 46, SUN);
  [[20, 270], [80, 254], [116, 254], [150, 282]].forEach(([x, y]) => p.box(BLUE, x, y, 16, 16, 3));
}

function kids(p) {
  const skin = { s: '#c98a58', f: INK };
  p.sprite(16, 320, GIRL, { ...skin, h: HAIR, t: CYAN, b: SUN, o: '#ffe39a', k: NAVY });
  p.sprite(72, 344, LITTLE, { ...skin, h: '#3a2416', t: CLOUD, b: CYAN, o: '#8fdcf7', k: BLUE, s: '#b97848' });
  p.sprite(128, 328, BOY, { ...skin, h: HAIR, t: SUN, b: BLUE, o: CYAN, k: NAVY, s: '#a8693c' });
  // Hands held across the gaps.
  p.sprite(64, 384, ['s'], { s: '#c98a58' });
  p.sprite(120, 384, ['s'], { s: '#b97848' });
}

function book(p) {
  const x = 272;
  p.box(NAVY, 180, 372, 184, 58, 10);
  p.box(BLUE, 188, 402, 168, 20, 4);
  p.box(CYAN, 194, 380, 156, 20, 4);
  [[204, 402, SUN], [334, 402, SUN], [210, 380, CLOUD], [326, 380, CLOUD]].forEach(([bx, by, c]) => p.box(c, bx, by, 8, 20));
  const page = (side) => [[x + side * 4, 318], [x + side * 30, 300], [x + side * 62, 294], [x + side * 88, 300], [x + side * 88, 368], [x + side * 60, 364], [x + side * 30, 370], [x + side * 4, 388]];
  for (const side of [-1, 1]) p.line(NAVY, 20, [...page(side), page(side)[0]]);
  p.poly(NAVY, [[x - 96, 372], [x, 398], [x + 96, 372], [x + 96, 384], [x, 410], [x - 96, 384]]);
  for (const side of [-1, 1]) {
    p.poly(CLOUD, page(side));
    for (let i = 0; i < 4; i++) {
      const y = 316 + i * 15;
      p.poly(i % 2 ? CYAN : BLUE, [[x + side * 16, y + 8], [x + side * 78, y - 6], [x + side * 78, y + 2], [x + side * 16, y + 16]]);
    }
  }
  p.poly(SUN, [[x - 7, 386], [x + 7, 386], [x + 7, 426], [x, 418], [x - 7, 426]]);
}

function supplies(p) {
  const { g } = p;
  g.save();
  g.translate(500, 270);
  g.rotate(-.95);
  const outline = [[-178, -26], [86, -26], [158, 0], [86, 26], [-178, 26]];
  p.poly(NAVY, outline);
  p.box(CLOUD, -170, -18, 34, 36, [8, 0, 0, 8]);
  p.box('#b8c3cf', -136, -18, 28, 36);
  p.box('#8592a3', -126, -18, 6, 36);
  p.box(SUN, -108, -18, 190, 36);
  p.box('#ffe08a', -108, -18, 190, 11);
  p.box('#e9a425', -108, 7, 190, 11);
  p.poly('#f3cf98', [[82, -18], [124, -8], [124, 8], [82, 18]]);
  p.poly(INK, [[124, -8], [150, 0], [124, 8]]);
  g.restore();

  g.save();
  g.translate(568, 364);
  g.rotate(.14);
  p.box(NAVY, -40, -58, 80, 116, 10);
  p.box(CLOUD, -32, -50, 64, 100, 4);
  for (let i = 0; i < 4; i++) p.box(CYAN, -24, -26 + i * 18, 48, 8);
  for (let i = 0; i < 4; i++) p.box(NAVY, -27 + i * 16, -66, 8, 18, 4);
  g.restore();

  p.line(NAVY, 12, [[466, 274], [470, 248], [502, 248], [506, 274]]);
  p.box(NAVY, 420, 262, 132, 158, 42);
  p.box(BLUE, 428, 270, 116, 142, 36);
  p.box('#0a5fae', 428, 270, 116, 56, [36, 36, 20, 20]);
  p.box(SUN, 477, 310, 18, 24, 4);
  p.box(NAVY, 444, 340, 84, 62, 16);
  p.box(CYAN, 450, 346, 72, 50, 12);
  p.box(SUN, 450, 356, 72, 8);
}

function bus(p) {
  p.box(NAVY, 630, 288, 214, 124, 26);
  p.box(NAVY, 828, 330, 50, 82, 16);
  p.box(SUN, 638, 296, 198, 108, 20);
  p.box(SUN, 834, 338, 36, 66, 10);
  for (let i = 0; i < 4; i++) p.box(GLASS, 652 + i * 36, 310, 28, 36, 6);
  // Passengers on their way to school.
  [[666, HAIR], [738, '#3a2416'], [774, HAIR]].forEach(([x, c]) => { p.dot(c, x, 338, 10); p.box(c, x - 10, 338, 20, 8); });
  p.box(GLASS, 798, 310, 30, 50, 6);
  p.box(NAVY, 638, 366, 232, 10);
  [684, 806].forEach((x) => { p.dot(NAVY, x, 404, 32); p.dot(INK, x, 404, 24); p.dot('#c9d3de', x, 404, 10); });
  p.dot(CLOUD, 864, 352, 7);
  p.box(NAVY, 856, 392, 26, 14, 5);
}

function school(p) {
  const x = 1040;
  olive(p, 892, 340, .9);
  olive(p, 1180, 350, 1.1);
  p.poly(NAVY, [[886, 204], [922, 162], [1158, 162], [1194, 204]]);
  p.poly(BLUE, [[900, 200], [928, 170], [1152, 170], [1180, 200]]);
  p.box(NAVY, 902, 194, 276, 168);
  p.box(CLOUD, 910, 202, 260, 156);
  for (const wx of [926, 958, 1094, 1126]) for (const wy of [222, 290]) { p.box(BLUE, wx, wy, 26, 40, 4); p.box(CYAN, wx, wy, 26, 12, [4, 4, 0, 0]); }
  p.box(NAVY, x - 56, 128, 112, 234);
  p.box(CLOUD, x - 48, 136, 96, 222);
  p.poly(NAVY, [[x - 70, 146], [x, 82], [x + 70, 146]]);
  p.dot(BLUE, x, 178, 24);
  p.dot(CLOUD, x, 178, 15);
  p.box(NAVY, x - 3, 166, 6, 14);
  p.box(NAVY, x - 2, 176, 12, 5);
  p.box(BLUE, x - 30, 220, 60, 12);
  p.box(NAVY, x - 22, 286, 44, 72, [22, 22, 0, 0]);
  p.box(SUN, x + 10, 322, 6, 6);
  p.sprite(1040, 32, ['p....', 'pffff', 'pfff.', 'pffff', 'p....', 'p....', 'p....'], { p: INK, f: SUN });
}

function frieze(p) {
  p.box(NAVY, 0, 496, W, 24);
  for (let x = 0; x < W; x += 4 * CELL) p.sprite(x, 496, ['c.y.', '.c.c', 'w.c.'], { c: CYAN, y: SUN, w: CLOUD });
}

export function paintMural() {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const p = pen(canvas.getContext('2d', { willReadFrequently: true }));
  [sky, land, village, kids, book, supplies, bus, school, frieze].forEach((paint) => paint(p));
  return canvas;
}
