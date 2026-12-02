// "Mon certificat de gratitude": a symbolic keepsake drawn on the device. The optional first name never leaves it.
import { paintMural, W as MW, H as MH } from './art.js';
import { NAME_MAX, SMALL_PRINT, DEMO_LINE, certificateText, wrapText, stoneSpot } from './certificate-text.js';

// A4 landscape at 150 dpi, so the PNG prints sharp.
const W = 1754;
const H = 1240;
const FILE = 'certificat-gratitude-sos.png';
const C = { cyan: '#00AEEF', blue: '#0077CC', navy: '#0E0868', rose: '#C82A45', ink: '#232323', sun: '#FFC93C', sky: '#BDEAFB' };
const TAU = Math.PI * 2;
const FONTS = ['800 10px Cairo', '600 10px Cairo', '500 10px Quicksand', '700 10px Quicksand'];
const SAMPLE = 'Certificat de gratitude شهادة شكر ';
const DRAW_FAILED = 'Le certificat n’a pas pu être dessiné sur cet appareil. Fermez la fenêtre puis réessayez.';
const THUMB = Math.min(440 / MW, 196 / MH);

// mulberry32: a ticket always gets the same hand-laid stones, and re-renders do not flicker.
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

function write(g, text, x, y, font, color, { align = 'center', spacing = '0px', max } = {}) {
  g.font = font;
  g.fillStyle = color;
  g.textAlign = align;
  g.letterSpacing = spacing;
  g.fillText(text, x, y, max);
}

// Long names get a smaller font instead of squeezed letters.
function fit(g, text, size, max) {
  g.letterSpacing = '0px';
  g.font = `800 ${size}px Cairo, sans-serif`;
  const width = g.measureText(text).width;
  return width > max ? `800 ${Math.floor((size * max) / width)}px Cairo, sans-serif` : g.font;
}

// Same heart as the share card (card.js), centred on cy, with an optional white outline.
function heart(g, x, cy, s, outline = 0) {
  const y = cy - s / 2;
  g.beginPath();
  g.moveTo(x, y + s * 0.3);
  g.bezierCurveTo(x, y, x - s / 2, y, x - s / 2, y + s * 0.3);
  g.bezierCurveTo(x - s / 2, y + s * 0.6, x, y + s * 0.8, x, y + s);
  g.bezierCurveTo(x, y + s * 0.8, x + s / 2, y + s * 0.6, x + s / 2, y + s * 0.3);
  g.bezierCurveTo(x + s / 2, y, x, y, x, y + s * 0.3);
  if (outline) {
    g.strokeStyle = '#fff';
    g.lineWidth = outline;
    g.lineJoin = 'round';
    g.stroke();
  }
  g.fillStyle = C.rose;
  g.fill();
}

function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.fill();
}

// An irregular stone, as if cut by hand; whatever shows between stones is the grout.
function stone(g, x, y, w, h, rnd) {
  const j = () => (rnd() - 0.5) * Math.min(w, h) * 0.22;
  g.beginPath();
  g.moveTo(x + j(), y + j());
  g.lineTo(x + w + j(), y + j());
  g.lineTo(x + w + j(), y + h + j());
  g.lineTo(x + j(), y + h + j());
  g.fill();
}

function frame(g, rnd) {
  const size = 24, step = 29, cols = Math.floor((W - 70) / step), rows = Math.floor((H - 70) / step);
  const x0 = (W - cols * step + step - size) / 2, y0 = (H - rows * step + step - size) / 2, band = step + size;
  const mix = [C.cyan, C.cyan, C.blue, C.blue, C.sky, C.navy];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if (Math.min(i, j, cols - 1 - i, rows - 1 - j) > 1) continue;
      const corner = (i < 2 || i >= cols - 2) && (j < 2 || j >= rows - 2);
      g.fillStyle = corner ? C.navy : rnd() < 0.05 ? C.sun : mix[Math.floor(rnd() * mix.length)];
      stone(g, x0 + i * step, y0 + j * step, size, size, rnd);
    }
  }
  g.fillStyle = C.sun;
  for (const [x, y] of [[x0, y0], [W - x0 - band, y0], [x0, H - y0 - band], [W - x0 - band, H - y0 - band]]) {
    g.save();
    g.translate(x + band / 2, y + band / 2);
    g.rotate(Math.PI / 4);
    g.fillRect(-9, -9, 18, 18);
    g.restore();
  }
  const ix = x0 + band + 16, iy = y0 + band + 16;
  g.lineWidth = 3;
  g.strokeStyle = C.navy;
  g.strokeRect(ix, iy, W - 2 * ix, H - 2 * iy);
  g.lineWidth = 1.5;
  g.strokeStyle = C.cyan;
  g.strokeRect(ix + 10, iy + 10, W - 2 * ix - 20, H - 2 * iy - 20);
}

// A rosette, not a stamp: nothing on it imitates an official seal.
function seal(g, x, y, r, rnd) {
  for (const side of [-1, 1]) {
    g.save();
    g.translate(x, y);
    g.rotate(side * 0.4);
    g.fillStyle = side < 0 ? C.blue : C.cyan;
    g.beginPath();
    g.moveTo(-r * 0.24, 0);
    g.lineTo(r * 0.24, 0);
    g.lineTo(r * 0.24, r * 1.25);
    g.lineTo(0, r * 1.05);
    g.lineTo(-r * 0.24, r * 1.25);
    g.fill();
    g.restore();
  }
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU, s = r * 0.13;
    g.save();
    g.translate(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
    g.rotate(a);
    g.fillStyle = i % 6 === 0 ? C.sun : i % 2 ? C.blue : C.cyan;
    stone(g, -s / 2, -s / 2, s, s, rnd);
    g.restore();
  }
  g.fillStyle = C.navy;
  g.beginPath();
  g.arc(x, y, r * 0.78, 0, TAU);
  g.fill();
  g.strokeStyle = C.sun;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(x, y, r * 0.7, 0, TAU);
  g.stroke();
  g.fillStyle = C.sun;
  for (let i = -2; i <= 2; i++) star(g, x + Math.sin(i * 0.45) * r * 0.5, y - Math.cos(i * 0.45) * r * 0.5, r * 0.075);
  heart(g, x, y + r * 0.02, r * 0.46, 4);
  write(g, 'MERCI', x, y + r * 0.48, `700 ${Math.round(r * 0.16)}px Quicksand, sans-serif`, '#fff', { spacing: '3px' });
}

// The mural re-cut into stones on a 2D canvas: the live 3D mosaic, small enough for paper.
function mosaic(rank) {
  const w = Math.round(MW * THUMB), h = Math.round(MH * THUMB), cols = Math.round(w / 8), rows = Math.round(h / 8);
  const small = Object.assign(document.createElement('canvas'), { width: cols, height: rows });
  const s = small.getContext('2d', { willReadFrequently: true });
  s.imageSmoothingQuality = 'high';
  s.drawImage(paintMural(), 0, 0, cols, rows);
  const px = s.getImageData(0, 0, cols, rows).data;
  const out = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = out.getContext('2d');
  const rnd = seeded(rank);
  g.fillStyle = '#dfe6ee';
  g.fillRect(0, 0, w, h);
  const cw = w / cols, ch = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 4, k = 0.93 + rnd() * 0.14;
      g.fillStyle = `rgb(${px[i] * k}, ${px[i + 1] * k}, ${px[i + 2] * k})`;
      stone(g, c * cw + 0.5, r * ch + 0.5, cw - 1, ch - 1, rnd);
    }
  }
  const [fx, fy] = stoneSpot(rank);
  const hx = (Math.floor(fx * cols) + 0.5) * cw, hy = (Math.floor(fy * rows) + 0.5) * ch;
  g.fillStyle = '#ffffffdd';
  g.beginPath();
  g.arc(hx, hy, 22, 0, TAU);
  g.fill();
  heart(g, hx, hy + 1, 26);
  return out;
}

function draw(g, t, rank, thumb) {
  const cx = W / 2;
  const paper = g.createRadialGradient(cx, H * 0.42, 80, cx, H / 2, W * 0.7);
  paper.addColorStop(0, '#ffffff');
  paper.addColorStop(1, '#eaf2f9');
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);
  const rnd = seeded(rank);
  frame(g, rnd);

  write(g, 'OPÉRATION 1 DINAR — DON VOLONTAIRE SOS', cx, 184, '700 22px Quicksand, sans-serif', C.blue, { spacing: '5px' });
  write(g, 'Certificat de gratitude', cx, 280, '800 92px Cairo, sans-serif', C.navy);
  g.save();
  g.direction = 'rtl';
  write(g, 'شهادة شكر', cx, 352, '800 54px Cairo, sans-serif', C.blue);
  g.restore();
  g.strokeStyle = C.cyan;
  g.lineWidth = 2;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx + side * 34, 388);
    g.lineTo(cx + side * 220, 388);
    g.stroke();
  }
  heart(g, cx, 388, 30);

  write(g, 'Avec toute notre gratitude, à', cx, 448, '500 30px Quicksand, sans-serif', C.ink);
  write(g, t.recipient, cx, 526, t.named ? fit(g, t.recipient, 74, 1040) : '600 50px Cairo, sans-serif', C.blue);
  g.save();
  g.setLineDash([2, 10]);
  g.lineCap = 'round';
  g.lineWidth = 3;
  g.strokeStyle = C.cyan;
  g.beginPath();
  g.moveTo(cx - 380, 554);
  g.lineTo(cx + 380, 554);
  g.stroke();
  g.restore();

  t.stats.forEach(([label, value, note], i) => {
    const x = cx + (i - 1) * 420;
    write(g, label.toUpperCase(), x, 618, '700 19px Quicksand, sans-serif', C.blue, { spacing: '4px' });
    write(g, value, x, 678, '800 52px Cairo, sans-serif', C.navy, { max: 380 });
    if (note) write(g, note, x, 712, '500 22px Quicksand, sans-serif', C.ink);
  });
  g.strokeStyle = C.sky;
  g.lineWidth = 2;
  for (const dx of [-210, 210]) {
    g.beginPath();
    g.moveTo(cx + dx, 594);
    g.lineTo(cx + dx, 716);
    g.stroke();
  }

  g.font = '600 30px Cairo, sans-serif';
  g.letterSpacing = '0px';
  wrapText(t.impact, 1150, (s) => g.measureText(s).width)
    .forEach((line, i) => write(g, line, cx, 778 + i * 42, '600 30px Cairo, sans-serif', C.navy));

  const tx = 416 - thumb.width / 2;
  heart(g, tx + 10, 850, 18);
  write(g, 'Votre pierre, parmi toutes les autres', tx + 28, 857, '700 19px Quicksand, sans-serif', C.blue, { align: 'left' });
  g.save();
  g.beginPath();
  g.roundRect(tx, 872, thumb.width, thumb.height, 12);
  g.clip();
  g.drawImage(thumb, tx, 872);
  g.restore();
  g.lineWidth = 3;
  g.strokeStyle = C.navy;
  g.beginPath();
  g.roundRect(tx, 872, thumb.width, thumb.height, 12);
  g.stroke();

  seal(g, cx, 958, 88, rnd);

  const sx = W - 416;
  if (t.signoff) {
    write(g, t.signoff[0].toUpperCase(), sx, 918, '700 19px Quicksand, sans-serif', C.blue, { spacing: '4px' });
    write(g, t.signoff[1], sx, 968, '800 40px Cairo, sans-serif', C.navy);
  }
  g.strokeStyle = C.cyan;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(sx - 170, 992);
  g.lineTo(sx + 170, 992);
  g.stroke();
  write(g, 'Un voyage construit ensemble', sx, 1030, '500 24px Quicksand, sans-serif', C.ink);

  write(g, SMALL_PRINT, cx, 1096, '500 19px Quicksand, sans-serif', '#4b5563');
  if (t.demo) demoBand(g);
}

function demoBand(g) {
  g.save();
  g.translate(W / 2, H / 2 + 30);
  g.rotate(-0.24);
  g.globalAlpha = 0.9;
  g.fillStyle = C.sun;
  g.fillRect(-W, -86, 2 * W, 172);
  g.globalAlpha = 1;
  g.fillStyle = C.navy;
  g.fillRect(-W, -86, 2 * W, 6);
  g.fillRect(-W, 80, 2 * W, 6);
  write(g, 'DÉMONSTRATION', 0, 12, '800 100px Cairo, sans-serif', C.navy, { spacing: '18px' });
  write(g, DEMO_LINE, 0, 60, '700 32px Quicksand, sans-serif', C.navy);
  g.restore();
}

let ui = null;
let shown = null;
let thumb = null;
let blob = null;
let timer = 0;
let rendering = Promise.resolve();

function say(message, isError = false) {
  ui.status.textContent = message;
  ui.status.classList.toggle('err', isError);
}

async function paint() {
  try {
    const t = certificateText(shown, ui.name.value);
    // A font that cannot load falls back to sans-serif: the certificate still draws.
    await Promise.allSettled(FONTS.map((font) => document.fonts.load(font, SAMPLE + t.recipient)));
    await document.fonts.ready;
    if (thumb?.rank !== shown.rank) thumb = { rank: shown.rank, canvas: mosaic(shown.rank) };
    draw(ui.canvas.getContext('2d'), t, shown.rank, thumb.canvas);
    ui.canvas.setAttribute('aria-label', t.alt);
    blob = await new Promise((resolve) => ui.canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('certificate toBlob failed');
    URL.revokeObjectURL(ui.printed.src);
    ui.printed.src = URL.createObjectURL(blob);
  } catch (error) {
    console.error(error);
    blob = null;
    say(DRAW_FAILED, true);
  }
}

function queue() {
  clearTimeout(timer);
  timer = 0;
  rendering = rendering.then(paint);
  return rendering;
}

async function act(kind) {
  await (timer ? queue() : rendering);
  if (!blob) return say(DRAW_FAILED, true);
  say('');
  try {
    if (kind === 'download') {
      const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: FILE });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      say(`Téléchargement lancé : ${FILE}`);
    } else if (kind === 'share') {
      const file = new File([blob], FILE, { type: 'image/png' });
      await navigator.share({ files: [file], title: 'Mon certificat de gratitude', text: 'J’ai posé ma pierre dans la mosaïque de l’opération 1 dinar.' });
    } else window.print();
  } catch (error) {
    if (error.name === 'AbortError') return;
    console.error(error);
    say(kind === 'share' ? 'Le partage n’a pas abouti. Téléchargez le certificat pour l’envoyer.' : 'Cette action n’est pas disponible sur cet appareil.', true);
  }
}

function build() {
  const dialog = Object.assign(document.createElement('dialog'), { className: 'cert' });
  dialog.setAttribute('aria-labelledby', 'certTitle');
  dialog.innerHTML = `
    <div class="cert-head">
      <div><h2 id="certTitle">Mon certificat de gratitude</h2><small>Un souvenir symbolique de votre geste, dessiné sur votre appareil.</small></div>
      <button type="button" class="cert-close" aria-label="Fermer">✕</button>
    </div>
    <div class="cert-body">
      <canvas class="cert-preview" width="${W}" height="${H}" role="img" aria-label="Aperçu du certificat de gratitude"></canvas>
      <div class="cert-side">
        <label for="certName">Votre prénom <small>(facultatif)</small></label>
        <input id="certName" maxlength="${NAME_MAX}" autocomplete="given-name" placeholder="Ex. : Amira" autofocus>
        <p class="cert-hint">Il reste sur cet appareil : votre prénom n’est jamais envoyé.</p>
        <div class="cert-actions">
          <button type="button" class="pill big" data-act="download">Télécharger (PNG)</button>
          <button type="button" class="pill ghost" data-act="share">Partager</button>
          <button type="button" class="pill ghost" data-act="print">Imprimer / PDF</button>
        </div>
        <p class="cert-status" aria-live="polite"></p>
      </div>
    </div>`;
  const print = Object.assign(document.createElement('div'), { className: 'cert-print', innerHTML: '<img alt="">' });
  print.setAttribute('aria-hidden', 'true');
  document.body.append(dialog, print);
  const $ = (s) => dialog.querySelector(s);
  $('[data-act=share]').hidden = !navigator.canShare?.({ files: [new File([''], FILE, { type: 'image/png' })] });
  $('.cert-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act)));
  $('#certName').addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(queue, 200);
  });
  return { dialog, canvas: $('canvas'), name: $('#certName'), status: $('.cert-status'), printed: print.firstElementChild };
}

export async function openCertificate(data) {
  certificateText(data); // invalid data throws here, before any dialog shows
  ui ??= build();
  shown = data;
  say('');
  if (!ui.dialog.open) ui.dialog.showModal();
  await queue();
}
