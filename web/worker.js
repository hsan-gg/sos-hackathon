import { validateScan, registerTicket, readProgress } from './lib/tickets.js';
import { d1Store } from './lib/d1Store.js';
import { validateChat, askModel } from './lib/assistant.js';

const RATE_LIMIT = 15;
const WINDOW_MS = 60_000;
const hits = new Map();

function rateLimited(request) {
  const ip = request.headers.get('cf-connecting-ip')
    || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || 'anon';
  const now = Date.now();
  if (hits.size > 500) {
    for (const [key, entry] of hits) {
      if (now >= entry.reset) hits.delete(key);
    }
  }
  const entry = hits.get(ip);
  if (!entry || now >= entry.reset) {
    hits.set(ip, { count: 1, reset: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT;
}

async function handleProgress(env) {
  try {
    if (!env.DB) throw new Error('DB binding missing');
    return Response.json(await readProgress(d1Store(env.DB)), {
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
    });
  } catch (error) {
    console.error('progress failed', error);
    return Response.json({ error: 'unavailable' }, { status: 503 });
  }
}

async function handleScan(request, env) {
  const scan = validateScan(await request.json().catch(() => null));
  if (!scan) return Response.json({ error: 'invalid' }, { status: 400 });
  try {
    if (!env.DB) throw new Error('DB binding missing');
    const store = d1Store(env.DB);
    const accepted = await registerTicket(store, scan);
    const progress = await readProgress(store);
    return Response.json({ accepted, progress }, { status: accepted ? 201 : 409 });
  } catch (error) {
    console.error('scan failed', error);
    return Response.json({ error: 'unavailable' }, { status: 503 });
  }
}

async function handleAssistant(request, env) {
  const chat = validateChat(await request.json().catch(() => null));
  if (!chat) return Response.json({ error: 'invalid' }, { status: 400 });
  if (rateLimited(request)) return Response.json({ fallback: true }, { status: 429 });
  if (!env.AI?.run) return Response.json({ fallback: true }, { status: 503 });
  try {
    const reply = await askModel(chat, (model, input) => env.AI.run(model, input));
    return Response.json(reply);
  } catch (error) {
    console.error('assistant failed', error);
    return Response.json({ fallback: true }, { status: 503 });
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/progress' && request.method === 'GET') return handleProgress(env);
    if (pathname === '/api/scan' && request.method === 'POST') return handleScan(request, env);
    if (pathname === '/api/assistant' && request.method === 'POST') return handleAssistant(request, env);
    if (pathname.startsWith('/api/')) return Response.json({ error: 'not_found' }, { status: 404 });
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response('Not found', { status: 404 });
  },
};
