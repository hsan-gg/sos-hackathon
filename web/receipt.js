export const MAX_DT = 500;

const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// OCR confuses 0/o, 1/i/l and 5/s; fold them before looking for the label.
const fold = (s) => plain(s).replace(/0/g, 'o').replace(/[1l|!]/g, 'i').replace(/5/g, 's').replace(/[^a-z]/g, '');
const LABEL = 'voiontai'; // "volontai", as tills truncate "Don volontaire SOS" to "DON VOLONTAI"
// Up to 2 misread letters in the label: real OCR gives "VOLCNTAT", "NOLONTAI".
const nearLabel = (f) => Array.from({ length: f.length - LABEL.length + 1 }, (_, i) => f.slice(i, i + LABEL.length))
  .some((w) => [...w].filter((c, k) => c !== LABEL[k]).length <= 2);
const isDonationLine = (line) => {
  const f = fold(line);
  return nearLabel(f) || f.includes('donsos');
};
// Receipts print money with decimals; a bare integer after it is usually a tax code or OCR noise.
const numbersIn = (line) => {
  const found = line.match(/\d+(?:\s?[.,]\s?\d{1,3})?/g) ?? [];
  const decimals = found.filter((n) => /[.,]/.test(n));
  return (decimals.length ? decimals : found).map((n) => Number(n.replace(/\s/g, '').replace(',', '.')));
};
const validAmount = (n) => n > 0 && n <= MAX_DT;

// A till prints one line per donation scanned, so the gift is the sum of those lines.
export function findDonation(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const amounts = lines.flatMap((line, i) => {
    if (!isDonationLine(line)) return [];
    const next = /^[\d\s.,]+(dt|tnd)?$/i.test(lines[i + 1] ?? '') ? lines[i + 1] : '';
    const amount = [numbersIn(line), numbersIn(next)].map((n) => n.filter(validAmount).at(-1)).find(Boolean);
    return amount ? [amount] : [];
  });
  const sum = Math.round(amounts.reduce((a, b) => a + b, 0) * 1000) / 1000;
  return validAmount(sum) ? [sum] : [];
}

export const hasDonationLabel = (text) => text.split('\n').some(isDonationLine);

// Identity of a physical receipt: stable across different photos of it.
export function ticketKeys(text) {
  const t = plain(text);
  const iso = t.match(/\b20(\d{2})-(\d{2})-(\d{2})\b/);
  const date = iso ? [iso[0], iso[3], iso[2], iso[1]] : t.match(/\b(\d{2})\s?[/.-]\s?(\d{2})\s?[/.-]\s?(\d{4}|\d{2})\b/);
  if (!date) return [];
  const day = `${date[1]}-${date[2]}-${date[3].slice(-2)}`;
  const time = t.match(/\b([01]\d|2[0-3])\s?[:h]\s?([0-5]\d)(?:\s?:\s?([0-5]\d))?\b/);
  const number = t.match(/(?:ticket|recu|facture|transaction|tkt)\s*(?:n[o°.]*)?\s*[:#]?\s*(\d{3,20})(?![\d/.,])/);
  const total = [...t.matchAll(/\btotal\b[^\d\n]*(\d+\s?[.,]\s?\d{1,3})/g)].at(-1);
  const keys = [];
  if (number) keys.push(`no:${day}|${number[1]}`);
  if (time && total) {
    keys.push(`dt:${day}|${time[1]}:${time[2]}|${Number(total[1].replace(/\s/g, '').replace(',', '.')).toFixed(3)}`);
  }
  return keys;
}
