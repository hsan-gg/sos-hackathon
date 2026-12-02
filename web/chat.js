// The SOS assistant: four specialists in one docked panel that can steer the page while it stays open.
// Claude answers when /api/assistant reaches it; otherwise the prepared answers do. Site actions are
// always offered as buttons, never run behind the person's back.
import { AGENTS, TOUR, scripted, helpFor } from './agents.js';

const $ = (s) => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, still ? 0 : ms));
const SPOT_NAMES = { books: 'les livres', supplies: 'les fournitures', bus: 'le bus', school: 'l’école' };
const ACT_LABELS = {
  scanner: 'Scanner mon ticket', demo: 'Essayer la démo', mes_pierres: 'Trouver mes pierres',
  rejouer: 'Rejouer l’histoire', certificat: 'Mon certificat', ensemble: 'Vue d’ensemble',
};
const NOTES = {
  unknown: 'Vos questions peuvent être traitées par un modèle d’IA (Claude). N’y écrivez pas d’informations personnelles.',
  online: 'Réponses générées par IA (Claude) à partir des informations de sosve.tn : vérifiez l’essentiel sur le site officiel. N’écrivez pas d’informations personnelles.',
  offline: 'Réponses préparées à l’avance, informations issues de sosve.tn.',
};
const NEEDS_TICKET = ['mes_pierres', 'certificat'];
const SHOWS_PAGE = ['scanner', 'demo', 'certificat'];

let site = { actions: {}, context: () => ({}) };
let agent = 'guide';
let online = null; // unknown until the server says whether Claude is reachable
let opener = null;
let tourStep = -1;
const histories = { guide: [], scan: [], share: [] };

const actLabel = ({ do: action, spot }) => (action === 'voir' ? `Voir ${SPOT_NAMES[spot]}` : ACT_LABELS[action]);
const button = (label, onclick, className = '') => Object.assign(document.createElement('button'), { type: 'button', className, textContent: label, onclick });
const scrollEnd = (el) => el.scrollIntoView({ block: 'end', behavior: still ? 'auto' : 'smooth' });

function message(className, text = '') {
  const el = Object.assign(document.createElement('div'), { className: `msg ${className}` });
  // dir auto: Arabic messages read right to left, links and French stay left to right.
  const p = el.appendChild(Object.assign(document.createElement('p'), { textContent: text, dir: 'auto' }));
  $('#chatLog').append(el);
  scrollEnd(el);
  return { el, p };
}

// acts: [label, site action, spot?] or [label, function]
function actRow(acts) {
  const row = Object.assign(document.createElement('div'), { className: 'acts' });
  row.append(...acts.map(([label, action, spot]) => button(label, () => (typeof action === 'function' ? action() : act(action, spot)))));
  return row;
}

async function say(answer, who = agent) {
  const { el, p } = message('sos');
  el.setAttribute('aria-busy', 'true');
  el.prepend(Object.assign(document.createElement('b'), { className: 'who', textContent: AGENTS[who].name }));
  if (still) p.textContent = answer.text;
  else for (const word of answer.text.split(/(?<=\s)/)) { p.textContent += word; await wait(22); }
  for (const [label, href] of answer.links ?? []) {
    el.append(Object.assign(document.createElement('a'), { textContent: `${label} ↗`, href, target: '_blank', rel: 'noopener' }));
  }
  const acts = [...(answer.acts ?? []), ...(answer.share ? shareActs(answer.text) : [])];
  if (acts.length) el.append(actRow(acts));
  el.setAttribute('aria-busy', 'false');
  scrollEnd(el);
}

const shareActs = (text) => [
  ['Copier', () => navigator.clipboard.writeText(text).then(
    () => say({ text: 'Message copié. Merci de faire passer le mot !' }),
    () => say({ text: 'Copie impossible ici : sélectionnez le message pour le copier.' }),
  )],
  ...(navigator.share ? [['Partager', () => navigator.share({ text }).catch((error) => {
    if (error.name !== 'AbortError') say({ text: 'Partage impossible sur cet appareil : utilisez « Copier ».' });
  })]] : []),
];

function setOnline(value) {
  online = value;
  $('#chatNote').textContent = NOTES[value ? 'online' : 'offline'];
}

async function fromClaude(brain, text) {
  if (online === false) return null;
  const history = [...histories[brain], { role: 'user', content: text }];
  try {
    const response = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agent: brain, messages: history, context: site.context() }),
    });
    const data = await response.json();
    if (!response.ok || data.fallback) {
      if (response.status === 503) setOnline(false);
      return null;
    }
    setOnline(true);
    const reply = data.reply || actLabel(data.action);
    histories[brain] = [...history, { role: 'assistant', content: reply }].slice(-10);
    return { text: reply, acts: data.action ? [[actLabel(data.action), data.action.do, data.action.spot]] : [], share: brain === 'share' };
  } catch (error) {
    console.error('assistant request failed', error);
    return null;
  }
}

async function ask(text) {
  const asked = agent;
  const brain = asked === 'tour' ? 'guide' : asked;
  message('me', text);
  const typing = message('sos typing', '…');
  const answer = (await fromClaude(brain, text)) ?? scripted(brain, text, site.context());
  typing.el.remove();
  await say(answer, asked);
}

function minimize(on) {
  $('#chat').classList.toggle('min', on);
  const toggle = $('#chatMin');
  toggle.setAttribute('aria-expanded', String(!on));
  toggle.setAttribute('aria-label', on ? 'Agrandir l’assistant' : 'Réduire l’assistant');
  toggle.textContent = on ? '+' : '–';
}

function close({ restoreFocus = true } = {}) {
  $('#chat').close();
  $('.ask-fab').hidden = false;
  if (restoreFocus) opener?.focus?.({ preventScroll: true });
}

function act(action, spot) {
  if (action.startsWith('agent:')) return switchTo(action.slice(6));
  if (NEEDS_TICKET.includes(action) && !site.context().mineCount) {
    return say({ text: 'Cette action arrive après votre premier ticket scanné sur cet appareil.', acts: [['Scanner mon ticket', 'scanner'], ['Essayer la démo', 'demo']] });
  }
  // The page has to be visible: scanning closes the panel, mosaic moves shrink it to one line.
  if (SHOWS_PAGE.includes(action)) close({ restoreFocus: false });
  else minimize(true);
  site.actions[action]?.(spot);
}

function setChips(labels) {
  $('#chatChips').replaceChildren(...labels.map((label) => button(label, () => chip(label))));
}

function tour(step) {
  tourStep = step;
  const stop = TOUR[step];
  act(...stop.act);
  say({ text: `${step + 1}/${TOUR.length} · ${stop.text}` });
  setChips(step < TOUR.length - 1 ? ['Suivant ›', 'Terminer la visite'] : ['Recommencer la visite', 'Terminer la visite']);
}

function chip(label) {
  if (agent !== 'tour') return ask(label);
  if (label === 'Suivant ›') return tour(tourStep + 1);
  if (label !== 'Terminer la visite') return tour(0);
  tourStep = -1;
  minimize(false);
  setChips(['Recommencer la visite']);
  say({ text: 'Merci pour la visite ! Posez-moi une question quand vous voulez.' });
}

function switchTo(key) {
  agent = key;
  document.querySelectorAll('[data-agent]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.agent === key)));
  minimize(false);
  setChips(AGENTS[key].chips);
  $('#chatInput').placeholder = key === 'share' ? 'Un ton, une langue, un détail…' : 'Votre question…';
  say({ text: AGENTS[key].hello });
}

export function openAssistant(which = 'guide') {
  const dialog = $('#chat');
  if (!dialog.open) {
    opener = document.activeElement;
    dialog.show();
    $('.ask-fab').hidden = true;
  }
  minimize(false);
  if (which !== agent || !$('#chatLog').childElementCount) switchTo(which);
  // Opened from a failed scan: start with the advice for that failure.
  const help = which === 'scan' && helpFor(site.context().reason);
  if (help) say(help);
  $('#chatInput').focus({ preventScroll: true });
}

// A scan just failed: draw the eye to the assistant without opening it.
export function nudge() {
  const fab = $('.ask-fab');
  fab.classList.remove('nudge');
  void fab.offsetWidth; // restart the animation
  fab.classList.add('nudge');
}

export function setupChat({ actions, context }) {
  site = { actions, context };
  const dialog = $('#chat');
  document.querySelectorAll('[data-chat]').forEach((b) => b.addEventListener('click', () => openAssistant(b.dataset.chat || 'guide')));
  document.querySelectorAll('[data-agent]').forEach((b) => b.addEventListener('click', () => switchTo(b.dataset.agent)));
  $('#chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#chatInput');
    const text = input.value.trim().slice(0, 300);
    if (!text) return;
    input.value = '';
    minimize(false);
    ask(text);
  });
  $('#chatClose').addEventListener('click', () => close());
  $('#chatMin').addEventListener('click', () => minimize(!dialog.classList.contains('min')));
  dialog.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  $('#chatNote').textContent = NOTES.unknown;
}
