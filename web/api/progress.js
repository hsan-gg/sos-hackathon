import { readProgress } from '../lib/tickets.js';
import { blobStore } from '../lib/blobStore.js';

export async function GET() {
  try {
    // CDN cache: many visitors polling cost one storage listing per window.
    return Response.json(await readProgress(blobStore), {
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
    });
  } catch (error) {
    console.error('progress failed', error);
    return Response.json({ error: 'unavailable' }, { status: 503 });
  }
}
