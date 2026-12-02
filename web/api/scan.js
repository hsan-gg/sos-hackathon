import { validateScan, registerTicket, readProgress } from '../lib/tickets.js';
import { blobStore } from '../lib/blobStore.js';

export async function POST(request) {
  const scan = validateScan(await request.json().catch(() => null));
  if (!scan) return Response.json({ error: 'invalid' }, { status: 400 });
  try {
    const accepted = await registerTicket(blobStore, scan);
    const progress = await readProgress(blobStore);
    return Response.json({ accepted, progress }, { status: accepted ? 201 : 409 });
  } catch (error) {
    console.error('scan failed', error);
    return Response.json({ error: 'unavailable' }, { status: 503 });
  }
}
