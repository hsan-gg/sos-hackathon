import { findDonation, hasDonationLabel, ticketKeys, MAX_DT } from './receipt.js';
import { shareCard } from './card.js';
import { PLACES } from './art.js';

const $ = (s) => document.querySelector(s);
const dt = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const STEPS = ['pick', 'reading', 'confirm', 'thanks'];
const show = (step) => {
  document.querySelectorAll('[data-step]').forEach((el) => { el.hidden = el.dataset.step !== step; });
  const at = STEPS.indexOf(step);
  // An error keeps the indicator where the flow stopped.
  if (at >= 0) document.querySelectorAll('.steps li').forEach((li, i) => {
    li.classList.toggle('done', i < at || step === 'thanks');
    li.classList.toggle('now', i === at && step !== 'thanks');
    li.toggleAttribute('aria-current', i === at);
  });
  // Move keyboard and screen reader users to the step that just appeared.
  const heading = document.querySelector(`[data-step="${step}"] h2`);
  heading?.setAttribute('tabindex', '-1');
  heading?.focus();
};
const countUp = (el, to, format) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = format(to); return; }
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - start) / 1200);
    el.textContent = format(to * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
let card = null;
let certificate = null;
let lastReason;
const fail = (title, text, reason) => {
  lastReason = reason;
  $('#errTitle').textContent = title;
  $('#errText').textContent = text;
  show('error');
  chat.then((m) => m?.nudge());
};

// 3D is decoration: scanning must still work if WebGL or the CDN fails.
const SOS = 'https://www.sosve.tn/';
const SPOTS = {
  books: { title: 'Les livres', text: 'SOS souhaite acheter des livres pour les enfants en décrochage scolaire, pour les aider à reprendre le chemin de la classe.',
    links: [['Qui est SOS Villages d’Enfants ? (en arabe)', 'notre-association-ar/'], ['Actualités (en arabe)', 'blog/']] },
  supplies: { title: 'Les fournitures', text: 'Des stylos et du matériel scolaire : de quoi apprendre dans de bonnes conditions.',
    links: [['Soutien aux familles (en arabe)', 'service-renforcement-de-la-famille/'], ['Développement communautaire (en arabe)', 'developpement-communautaire/']] },
  bus: { title: 'Le bus', text: 'Un moyen de transport pour que la distance ne soit plus un obstacle entre les enfants et l’école.',
    links: [['Développement communautaire (en arabe)', 'developpement-communautaire/'], ['Le village SOS de Siliana (en arabe)', 'village-sos-siliana/']] },
  school: { title: 'L’école', text: 'La destination du voyage collectif. La mosaïque illustre la progression, pas un achat déjà réalisé.',
    links: [['Rapports moraux (en arabe)', 'rapports-moral/'], ['Devenir bénévole (en arabe)', 'devenir-benevole/']] },
};
const anchors = [...document.querySelectorAll('.hot')].map((el) => {
  const [x, y] = PLACES[el.dataset.spot];
  return { el, x, y, ...SPOTS[el.dataset.spot] };
});
const scenes = Promise.all([import('./mosaic.js'), import('./ticket3d.js')])
  .then(([m, t]) => ({ mural: m.createMural($('#mural3d'), anchors), ticket: t.createTicket($('#ticket3d')) }))
  .catch((error) => { console.error('3D unavailable', error); return null; });

// The donor's own tickets, kept on this device only, so their stones and certificate survive a reload.
const MINE = 'sos-mine';
const mine = () => {
  try { return JSON.parse(localStorage.getItem(MINE)) ?? []; } catch { return []; }
};
const remember = (entry) => {
  try { localStorage.setItem(MINE, JSON.stringify([...mine(), entry].slice(-20))); } catch (error) { console.error('cannot remember ticket', error); }
};
scenes.then((s) => mine().forEach((t) => s?.mural.markMine?.(t.from, t.to)));
const summary = (list) => ({ amount: list.reduce((sum, t) => sum + t.amount, 0), count: list.length, rank: list.at(-1).rank, date: list.at(-1).date, demo: false });

// Returning donors find their stones and certificate without scanning again.
function greet() {
  const count = mine().length;
  if (!count) return;
  $('#welcomeText').textContent = count > 1 ? `Bon retour ! Vos ${count} tickets sont dans la mosaïque.` : 'Bon retour ! Votre ticket est dans la mosaïque.';
  $('#welcome').hidden = false;
}
greet();

function openCertificate(data, button) {
  import('./certificate.js').then((m) => m.openCertificate(data)).catch((error) => {
    console.error(error);
    button.textContent = 'Certificat indisponible sur cet appareil';
  });
}
$('#certBtn').addEventListener('click', (e) => openCertificate(certificate, e.currentTarget));
$('#welcomeCert').addEventListener('click', (e) => openCertificate(summary(mine()), e.currentTarget));
$('#welcomeFind').addEventListener('click', () => {
  $('#frame').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  scenes.then((s) => s?.mural.findMine?.());
});

let latest = { tickets: 0, percent: 0 };
let peeking = false;
let landing = false;
let pending = null;

function render(progress, hold = false) {
  // A cached poll can be older than the answer to our own scan.
  if (progress.tickets < latest.tickets) return;
  latest = progress;
  $('#percent').textContent = `${(Math.floor(progress.percent * 10) / 10).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
  $('#goal').textContent = progress.goalDt;
  $('#count').textContent = progress.tickets;
  $('#total').textContent = dt(progress.totalDt);
  $('#fill').style.width = `${progress.percent}%`;
  $('.bar').setAttribute('aria-valuenow', Math.round(progress.percent));
  $('#empty').hidden = progress.tickets > 0;
  $('#heroCount').textContent = progress.tickets
    ? `${progress.tickets} ticket${progress.tickets > 1 ? 's' : ''} déjà dans la mosaïque`
    : 'Soyez le premier ticket de la mosaïque';
  const miles = [...document.querySelectorAll('.miles li')];
  miles.forEach((li) => li.classList.toggle('on', progress.percent >= Number(li.dataset.at)));
  const next = miles.find((li) => progress.percent < Number(li.dataset.at));
  $('#next').textContent = next
    ? `Encore ${dt(Number(next.dataset.at) / 100 * progress.goalDt - progress.totalDt)} DT avant : ${next.textContent.replace(/^\S+ %\s*/, '')}`
    : 'Objectif de démonstration atteint. Merci à tous !';
  // hold: the donor's own ticket animation reveals the new stones itself.
  if (!peeking && !hold && !landing) scenes.then((s) => s?.mural.reveal(progress.percent / 100));
}

async function poll() {
  if (document.hidden) return;
  try {
    const response = await fetch('/api/progress');
    if (!response.ok) throw new Error(`progress ${response.status}`);
    render(await response.json());
  } catch (error) {
    console.error(error);
    if (!latest.goalDt) $('#count').textContent = '… (progression momentanément indisponible)';
  }
}
poll();
setInterval(poll, 60000); // each uncached poll spends a Blob list() from the free quota

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

const score = (text) => hasDonationLabel(text) + (findDonation(text).length > 0) + (ticketKeys(text).length > 0);

// Thermal-paper phone photos are faint: the retry reads a grey, high-contrast copy.
async function resized(file, width, enhance) {
  const image = await createImageBitmap(file);
  const scale = Math.min(3, width / image.width);
  const canvas = Object.assign(document.createElement('canvas'), { width: image.width * scale, height: image.height * scale });
  const g = canvas.getContext('2d');
  if (enhance) g.filter = 'grayscale(1) contrast(1.5)';
  g.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}

// Passes are compared, never merged: merging would count each donation line twice.
async function readBest(worker, file) {
  // Full-size phone photos (4000 px) are slow to read and no more legible than 2000 px.
  const probe = await createImageBitmap(file);
  const big = probe.width > 2000;
  probe.close();
  const first = (await worker.recognize(big ? await resized(file, 2000, false) : file, { rotateAuto: true })).data.text;
  if (score(first) === 3) return first;
  $('#ocr').value = 0;
  $('#readingNote').textContent = 'Photo difficile à lire : deuxième lecture avec plus de contraste…';
  const second = (await worker.recognize(await resized(file, 2000, true), { rotateAuto: true })).data.text;
  return score(second) > score(first) ? second : first;
}

async function read(file, demo = false) {
  if (!file) return;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10e6) {
    return fail('Fichier non pris en charge', 'Choisissez une photo JPG, PNG ou WebP de 10 Mo maximum.', 'file');
  }
  URL.revokeObjectURL($('#preview').src);
  $('#preview').src = URL.createObjectURL(file);
  $('#ocr').value = 0;
  $('#readingNote').textContent = 'Nous cherchons la ligne « Don volontaire SOS ».';
  show('reading');
  try {
    const imageHash = hex(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
    const worker = await Tesseract.createWorker('fra', 1, { logger: (m) => { if (m.status === 'recognizing text') $('#ocr').value = m.progress; } });
    const text = await readBest(worker, file).finally(() => worker.terminate());
    const amounts = findDonation(text);
    const keys = ticketKeys(text);
    if (!hasDonationLabel(text)) return fail('Ligne « Don volontaire SOS » introuvable', 'Vérifiez qu’il s’agit du bon ticket et que la ligne du don est nette et bien éclairée.', 'label');
    if (!keys.length) return fail('Ticket incomplet', 'Cadrez tout le ticket : la date, l’heure, le total ou le numéro doivent être lisibles.', 'keys');
    pending = { keys, imageHash, demo };
    $('#amount').value = amounts.length === 1 ? amounts[0] : '';
    $('#found').textContent = amounts.length === 1 ? `Montant détecté : ${dt(amounts[0])} DT`
      : amounts.length ? `Plusieurs montants détectés (${amounts.map(dt).join(', ')}). Indiquez le bon.`
      : 'Ligne du don trouvée, mais montant illisible. Saisissez-le.';
    show('confirm');
  } catch (error) {
    console.error(error);
    fail('La lecture a échoué', 'Vérifiez votre connexion puis réessayez avec une photo nette.', 'read');
  }
}

const thanks = (amount) =>
  amount >= 10 ? ['Un immense merci !', 'Votre générosité éclaire un grand bout de la route.']
  : amount >= 5 ? ['Merci, de tout cœur !', 'Votre geste donne de l’élan au voyage collectif.']
  : amount >= 2 ? ['Un grand merci !', 'Vous avez ajouté de belles pierres à la mosaïque.']
  : ['Merci !', 'Chaque dinar compte : votre pierre est posée.'];

async function submit(scan) {
  const response = await fetch('/api/scan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(scan) });
  if (response.status !== 201 && response.status !== 409) throw new Error(`scan ${response.status}`);
  return response.json();
}

$('#demo').addEventListener('click', async () => {
  const blob = await (await fetch('demo-ticket.jpg')).blob();
  read(new File([blob], 'demo-ticket.jpg', { type: 'image/jpeg' }), true);
});

$('form[data-step]').addEventListener('submit', async (event) => {
  event.preventDefault();
  const amount = Number($('#amount').value);
  if (!(amount > 0 && amount <= MAX_DT)) return;
  const button = event.submitter;
  button.disabled = true;
  try {
    // The demo ticket is never sent: the counter only holds real receipts.
    const { accepted, progress } = pending.demo
      ? { accepted: true, progress: { ...latest, tickets: latest.tickets + 1 } }
      : await submit({ keys: pending.keys, imageHash: pending.imageHash, amount });
    $('#demoNote').hidden = !pending.demo;
    const demo = pending.demo;
    if (!demo) render(progress, accepted);
    if (!accepted) return fail('Ce ticket a déjà été compté', 'Merci ! Un même ticket ne peut être ajouté qu’une seule fois.', 'duplicate');
    const [title, text] = thanks(amount);
    $('#thanksTitle').textContent = title;
    $('#thanksText').textContent = text;
    card = { amount, rank: progress.tickets, title };
    const entry = { amount, rank: progress.tickets, date: new Date().toISOString() };
    if (demo) certificate = { ...entry, count: 1, demo: true };
    else {
      // The stones this donation lit: the slice of the road between the totals before and after it.
      const mark = { ...entry, from: Math.max(0, progress.totalDt - amount) / progress.goalDt, to: progress.totalDt / progress.goalDt };
      remember(mark);
      scenes.then((s) => s?.mural.markMine?.(mark.from, mark.to));
      certificate = summary(mine());
      greet();
    }
    show('thanks');
    countUp($('#mine'), amount, (n) => `${dt(n)} DT`);
    countUp($('#rank'), progress.tickets, (n) => Math.round(n));
    scenes.then((s) => s?.ticket.celebrate());
    setTimeout(() => flyToMosaic(amount, progress, demo), 1800);
  } catch (error) {
    console.error(error);
    fail('Enregistrement impossible', 'Le service est momentanément indisponible. Reprenez la photo dans un instant.', 'server');
  } finally {
    button.disabled = false;
  }
});

$('#card').addEventListener('click', () => shareCard(card).catch((error) => {
  console.error(error);
  $('#card').textContent = 'Carte indisponible sur cet appareil';
}));
$('#file').addEventListener('change',(e) => { read(e.target.files[0]); e.target.value = ''; });
const drop = $('#drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); read(e.dataTransfer.files[0]); });
document.querySelectorAll('[data-reset]').forEach((b) => b.addEventListener('click', () => { pending = null; show('pick'); }));

// After a scan: go to the mosaic and let the ticket land in it.
async function flyToMosaic(amount, progress, demo) {
  peeking = false;
  $('#frame').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $('#peek').textContent = 'Aperçu de la mosaïque complète (démo)';
  const landed = $('#landed');
  landed.hidden = false;
  landed.textContent = 'Votre ticket arrive dans la mosaïque…';
  const s = await scenes;
  if (!s) { landed.hidden = true; return; }
  landing = true;
  await s.mural.dropTicket(progress.percent / 100, `${dt(amount)} DT`, progress.tickets).finally(() => { landing = false; });
  landed.textContent = demo
    ? 'Ticket de démonstration posé, le temps de cette visite. Il n’est pas compté.'
    : `Votre ticket n° ${progress.tickets} est posé dans la mosaïque. Merci pour votre geste !`;
  landed.focus({ preventScroll: true });
}
$('#toMosaic').addEventListener('click', () => scenes.then((s) => s?.mural.focusFront()));

const panel = $('#panel');
function explore(spot) {
  const info = SPOTS[spot];
  const [x, y] = PLACES[spot];
  document.querySelectorAll('[data-spot]').forEach((o) => o.setAttribute('aria-pressed', o.dataset.spot === spot));
  scenes.then((s) => s?.mural.focus(x, y, 2.6));
  $('#spotTitle').textContent = info.title;
  $('#spotText').textContent = info.text;
  $('#spotLinks').replaceChildren(...info.links.map(([label, path]) =>
    Object.assign(document.createElement('a'), { href: SOS + path, textContent: `${label} ↗`, target: '_blank', rel: 'noopener' })));
  panel.classList.remove('swap');
  void panel.offsetWidth; // restart the entrance animation
  panel.classList.add('swap');
}
document.querySelectorAll('[data-spot]').forEach((b) => b.addEventListener('click', () => explore(b.dataset.spot)));
document.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => scenes.then((s) => s?.mural.zoomBy(Number(b.dataset.zoom)))));
$('#overview').addEventListener('click', () => {
  document.querySelectorAll('[data-spot]').forEach((o) => o.setAttribute('aria-pressed', false));
  scenes.then((s) => s?.mural.reset());
});
$('#front').addEventListener('click', () => scenes.then((s) => s?.mural.focusFront()));

// Phone: keep the main action within thumb reach once the scanner scrolls away.
new IntersectionObserver(([e]) => { $('#float').hidden = e.isIntersecting; }).observe($('.scanner'));

$('#peek').addEventListener('click', () => {
  peeking = !peeking;
  $('#peek').textContent = peeking ? 'Revenir à la progression réelle' : 'Aperçu de la mosaïque complète (démo)';
  scenes.then((s) => s?.mural.reveal(peeking ? 1 : latest.percent / 100));
});

// What the assistant may do on the page. It only offers these as buttons; the person decides.
const smooth = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
const toMosaic = () => $('#frame').scrollIntoView({ block: 'center', behavior: smooth() });
const siteActions = {
  scanner() {
    pending = null;
    show('pick');
    $('#top').scrollIntoView({ behavior: smooth() });
    $('#file').focus({ preventScroll: true });
  },
  demo() {
    $('#top').scrollIntoView({ behavior: smooth() });
    $('#demo').click();
  },
  voir(spot) { toMosaic(); explore(spot); },
  ensemble() { toMosaic(); $('#overview').click(); },
  mes_pierres() { toMosaic(); scenes.then((s) => s?.mural.findMine?.()); },
  rejouer() { toMosaic(); scenes.then((s) => s?.mural.replay?.()); },
  certificat() { openCertificate(summary(mine()), $('#welcomeCert')); },
};
const chatContext = () => ({
  percent: latest.percent, tickets: latest.tickets, reason: lastReason,
  mineCount: mine().length, mineDt: mine().reduce((sum, t) => sum + t.amount, 0),
});
const chat = import('./chat.js')
  .then((m) => { m.setupChat({ actions: siteActions, context: chatContext }); return m; })
  .catch((error) => { console.error('assistant unavailable', error); return null; });
