import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findDonation, ticketKeys } from './receipt.js';
import { registerTicket, readProgress, validateScan } from './lib/tickets.js';

const receipt = `SUPERMARCHE DEMO
Ticket N: 004521   02/12/2026 17:35
LAIT 1,350
D0n volontaire S0S      2,000 DT
TOTAL 14,750`;

const memoryStore = () => {
  const files = new Set();
  return {
    claim: async (n) => (files.has(n) ? false : Boolean(files.add(n))),
    remove: async (ns) => ns.forEach((n) => files.delete(n)),
    names: async (p) => [...files].filter((n) => n.startsWith(p)),
  };
};

test('reads the donation line, not the total', () => {
  assert.deepEqual(findDonation(receipt), [2]);
  assert.deepEqual(findDonation('TOTAL 14,750'), []);
  assert.deepEqual(ticketKeys(receipt), ['no:02-12-26|004521', 'dt:02-12-26|17:35|14.750']);
});

test('50 concurrent copies of one ticket count once, even with different photos', async () => {
  const store = memoryStore();
  const results = await Promise.all(
    Array.from({ length: 50 }, (_, i) =>
      registerTicket(store, { keys: ticketKeys(receipt), imageHash: String(i).padStart(64, 'a'), millimes: 2000 })),
  );
  assert.equal(results.filter(Boolean).length, 1);
  assert.deepEqual(await readProgress(store), { tickets: 1, totalDt: 2, goalDt: 200, percent: 1 });
});

test('rejects bad input', () => {
  const good = { keys: ticketKeys(receipt), imageHash: 'a'.repeat(64), amount: 2 };
  assert.ok(validateScan(good));
  for (const bad of [null, { ...good, amount: -1 }, { ...good, amount: 9999 }, { ...good, keys: [] }, { ...good, imageHash: 'x' }]) {
    assert.equal(validateScan(bad), null);
  }
});

test('handles trailing tax codes, other layouts and ISO dates', () => {
  assert.deepEqual(findDonation('Don volontaire SOS   2,000 7'), [2]);
  assert.deepEqual(findDonation('DON VOLONTAIRE SOS ........ 1.000DT'), [1]);
  assert.deepEqual(findDonation('Don volontaire SOS : 5 DT'), [5]);
  assert.deepEqual(findDonation('Don volontaire SOS\n3,500'), [3.5]);
  assert.deepEqual(ticketKeys('2026-12-02 17:35\nTOTAL TTC 14,750'), ['dt:02-12-26|17:35|14.750']);
});

test('real organizer receipt: truncated, misread label on several lines is summed', () => {
  const ocr = `4 BOUTEILL JUS 5.00 5.300
4 van 1004 0.00 0.100
bon VOLONTAI 1.000 1.000
TOON VOLCNTAT 1400 1.000
T'O0N VOLONTAI T.C00 1.000
TOTAL( 10) 2.80
02/12/2026 / 13:56:24
Caissier 011950 Ticket No 32817 = 30`;
  assert.deepEqual(findDonation(ocr), [3]);
  assert.deepEqual(findDonation('1 DON VOLONTAI 1.A0I 1.000\n1 DON VOLONTAI 1.COU | OU\n! DON VOLONTAI 1,(0C | .OUU'), [3]);
  assert.deepEqual(ticketKeys(ocr), ['no:02-12-26|32817']);
  assert.deepEqual(findDonation('1 BOUTEILL JUS 5.00 5.300\nCaissier 011950'), []);
});

test('chat picks the prepared answer, or sends to sosve.tn', async () => {
  const { bestAnswer, ANSWERS } = await import('./answers.js');
  assert.equal(bestAnswer('Est-ce que ma photo est stockée ?'), ANSWERS[2]);
  assert.equal(bestAnswer('à quoi sert l’argent ?'), ANSWERS[1]);
  assert.equal(bestAnswer('comment devenir bénévole'), ANSWERS.at(-1));
  assert.match(bestAnswer('quel est le téléphone ?').a, /58 371 002/);
  assert.match(bestAnswer('météo demain').links[0][1], /sosve\.tn/);
});
