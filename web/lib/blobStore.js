import { put, head, del, list, BlobNotFoundError } from '@vercel/blob';

async function exists(name) {
  try {
    await head(name);
    return true;
  } catch (error) {
    if (error instanceof BlobNotFoundError) return false;
    throw error;
  }
}

export const blobStore = {
  async claim(name) {
    try {
      await put(name, '1', { access: 'private', allowOverwrite: false, addRandomSuffix: false, contentType: 'text/plain' });
      return true;
    } catch (error) {
      if (await exists(name)) return false;
      throw error;
    }
  },
  async remove(names) {
    if (names.length) await del(names);
  },
  async names(prefix) {
    const found = [];
    let cursor;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      found.push(...page.blobs.map((b) => b.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return found;
  },
};
