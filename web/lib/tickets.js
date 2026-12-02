import { createHash } from 'node:crypto';
import { MAX_DT } from '../receipt.js';

export const GOAL_DT = 200; // demo goal, labelled as such in the UI

const sha = (s) => createHash('sha256').update(s).digest('hex');
const KEY = /^(no|dt):[0-9|:.-]{8,60}$/;

export function validateScan(body) {
  const { keys, imageHash, amount } = body ?? {};
  const ok =
    Array.isArray(keys) && keys.length >= 1 && keys.length <= 2 &&
    keys.every((k) => typeof k === 'string' && KEY.test(k)) &&
    /^[a-f0-9]{64}$/.test(imageHash) &&
    typeof amount === 'number' && amount > 0 && amount <= MAX_DT;
  return ok ? { keys, imageHash, millimes: Math.round(amount * 1000) } : null;
}

// store.claim(name) must atomically create `name` and return false if it already exists.
export async function registerTicket(store, { keys, imageHash, millimes }) {
  // Fixed order, so concurrent copies of one receipt always race on the same first lock.
  const locks = [...[...keys].sort(), `img:${imageHash}`].map((k) => `lock/${sha(k)}`);
  const owned = [];
  try {
    for (const lock of locks) {
      if (!(await store.claim(lock))) return false;
      owned.push(lock);
    }
    await store.claim(`tally/${sha(locks[0])}_${millimes}`);
    return true;
  } catch (error) {
    // Release, or the donor could never retry a ticket that was not counted.
    await store.remove(owned);
    throw error;
  }
}

export async function readProgress(store) {
  const names = await store.names('tally/');
  const totalDt = names.reduce((sum, n) => sum + Number(n.split('_').at(-1)), 0) / 1000;
  return { tickets: names.length, totalDt, goalDt: GOAL_DT, percent: Math.min(100, (totalDt / GOAL_DT) * 100) };
}
