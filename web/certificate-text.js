// Wording and formatting for the gratitude certificate. No DOM here, so node:test can check every word.
export const NAME_MAX = 40;
export const SMALL_PRINT = 'Prototype de hackathon — document symbolique, non officiel, sans valeur de reçu fiscal.';
export const DEMO_LINE = 'Ticket de démonstration : il n’est pas compté.';

export const formatDt = (amount) => `${amount.toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} DT`;

export function formatDate(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Line breaks and control characters would break the drawing; spreading the string keeps emoji and accents whole.
export const cleanName = (raw) => [...String(raw ?? '').replace(/[\s\p{Cc}]+/gu, ' ').trim()].slice(0, NAME_MAX).join('').trim();

// The mosaic shows collective progress, never a purchase: the wording stays on the journey, not on objects.
export const impactLine = (amount) =>
  amount >= 10 ? 'Votre grande générosité illumine de nombreuses pierres : avec tous les donateurs, vous faites avancer le voyage.'
  : amount >= 5 ? 'Votre générosité donne de l’élan au voyage : pierre après pierre, nous avançons ensemble.'
  : 'Chaque dinar compte : avec les gestes de tous, le vôtre fait avancer le voyage.';

export function certificateText({ amount, count, rank, date, demo }, rawName = '') {
  if (!(Number.isFinite(amount) && amount > 0 && Number.isInteger(count) && count > 0 && Number.isInteger(rank) && rank > 0)) {
    throw new TypeError('Données du certificat invalides');
  }
  const name = cleanName(rawName);
  const many = count > 1;
  const day = formatDate(date);
  const tickets = `${count} ticket${many ? 's' : ''}`;
  return {
    recipient: name || 'vous, qui avez posé votre pierre',
    named: Boolean(name),
    stats: [
      [many ? 'Vos dons' : 'Votre don', formatDt(amount)],
      [many ? 'Tickets scannés' : 'Ticket scanné', String(count)],
      [many ? 'Dernier ticket' : 'Votre ticket', `n° ${rank}`, 'de la mosaïque collective'],
    ],
    impact: impactLine(amount),
    signoff: day ? [many ? 'Dernier don le' : 'Don du', day] : null,
    demo: Boolean(demo),
    alt: [
      `Certificat de gratitude pour ${name || 'vous'} : ${formatDt(amount)}, ${tickets}, ticket n° ${rank} de la mosaïque collective${day ? `, ${day}` : ''}.`,
      demo ? DEMO_LINE : '',
      SMALL_PRINT,
    ].filter(Boolean).join(' '),
  };
}

// Greedy word wrap; the caller passes the measuring function (canvas measureText in the browser).
export function wrapText(text, maxWidth, measure) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return line ? [...lines, line] : lines;
}

// Where the donor's heart sits on the thumbnail, as fractions of the mural. Irrational steps spread
// consecutive ticket numbers apart; it is a symbol, the real stones are lit in the live mosaic.
export const stoneSpot = (rank) => [0.1 + 0.8 * ((rank * 0.6180339887) % 1), 0.3 + 0.45 * ((rank * 0.7548776662) % 1)];
