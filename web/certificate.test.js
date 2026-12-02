import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDt, formatDate, cleanName, impactLine, certificateText, wrapText, stoneSpot, NAME_MAX, DEMO_LINE, SMALL_PRINT } from './certificate-text.js';

const data = { amount: 3, count: 1, rank: 12, date: '2026-12-02T12:00:00.000Z', demo: false };

test('formats dinars with three decimals and long French dates', () => {
  assert.equal(formatDt(3), '3,000 DT');
  assert.equal(formatDt(1234.5), '1 234,500 DT');
  assert.equal(formatDate('2026-12-02T12:00:00.000Z'), '2 décembre 2026');
  assert.equal(formatDate('not a date'), '');
});

test('cleans the first name without splitting characters', () => {
  assert.equal(cleanName('  Amira  '), 'Amira');
  assert.equal(cleanName('Anne\n\tMarie\u0007 '), 'Anne Marie');
  assert.equal(cleanName(undefined), '');
  assert.equal(cleanName('x'.repeat(60)).length, NAME_MAX);
  assert.equal([...cleanName('😀'.repeat(50))].length, NAME_MAX);
  assert.equal(cleanName('مريم'), 'مريم');
});

test('impact wording grows with the amount and never claims a purchase', () => {
  const tiers = [1, 2, 4.999, 5, 9.999, 10, 80].map(impactLine);
  assert.equal(new Set(tiers.slice(0, 3)).size, 1);
  assert.equal(new Set(tiers.slice(3, 5)).size, 1);
  assert.equal(new Set(tiers.slice(5)).size, 1);
  assert.equal(new Set(tiers).size, 3);
  for (const line of tiers) assert.doesNotMatch(line, /livre|fourniture|bus|école|achet|offert|financ/i);
});

test('one ticket: singular wording, rank phrase and date', () => {
  const t = certificateText(data, '  Amira ');
  assert.equal(t.recipient, 'Amira');
  assert.equal(t.named, true);
  assert.deepEqual(t.stats, [['Votre don', '3,000 DT'], ['Ticket scanné', '1'], ['Votre ticket', 'n° 12', 'de la mosaïque collective']]);
  assert.deepEqual(t.signoff, ['Don du', '2 décembre 2026']);
  assert.match(t.alt, /Amira.*3,000 DT, 1 ticket, ticket n° 12 de la mosaïque collective, 2 décembre 2026\./);
  assert.ok(t.alt.endsWith(SMALL_PRINT));
  assert.ok(!t.alt.includes(DEMO_LINE));
});

test('several tickets, no name, demo and a broken date', () => {
  const t = certificateText({ ...data, amount: 12.5, count: 3, demo: true, date: 'oops' });
  assert.equal(t.recipient, 'vous, qui avez posé votre pierre');
  assert.equal(t.named, false);
  assert.deepEqual(t.stats.map((s) => s[0]), ['Vos dons', 'Tickets scannés', 'Dernier ticket']);
  assert.equal(t.signoff, null);
  assert.equal(t.demo, true);
  assert.ok(t.alt.includes('3 tickets') && t.alt.includes(DEMO_LINE));
});

test('rejects data that would print nonsense', () => {
  for (const bad of [{ amount: 0 }, { amount: '3' }, { amount: NaN }, { count: 0 }, { count: 1.5 }, { rank: 0 }, { rank: undefined }]) {
    assert.throws(() => certificateText({ ...data, ...bad }), TypeError);
  }
});

test('wraps words to the width, keeping a too-long word whole', () => {
  const measure = (s) => s.length;
  assert.deepEqual(wrapText('aa bb cc', 5, measure), ['aa bb', 'cc']);
  assert.deepEqual(wrapText('abcdefgh ij', 4, measure), ['abcdefgh', 'ij']);
  assert.deepEqual(wrapText('', 4, measure), []);
});

test('the heart spot is stable, inside the picture and moves with the rank', () => {
  for (let rank = 1; rank <= 2000; rank++) {
    const [x, y] = stoneSpot(rank);
    assert.ok(x >= 0.1 && x <= 0.9 && y >= 0.3 && y <= 0.75, `rank ${rank}`);
  }
  assert.deepEqual(stoneSpot(12), stoneSpot(12));
  assert.notDeepEqual(stoneSpot(12), stoneSpot(13));
});
