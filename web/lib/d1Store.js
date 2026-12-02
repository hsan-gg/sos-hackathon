// D1-backed store matching the claim/remove/names contract required by tickets.js.
export function d1Store(db) {
  return {
    async claim(name) {
      const result = await db.prepare('INSERT OR IGNORE INTO entries (name) VALUES (?)').bind(name).run();
      return (result.meta?.changes ?? 0) > 0;
    },
    async remove(names) {
      if (!names.length) return;
      const placeholders = names.map(() => '?').join(',');
      await db.prepare(`DELETE FROM entries WHERE name IN (${placeholders})`).bind(...names).run();
    },
    async names(prefix) {
      const { results } = await db
        .prepare('SELECT name FROM entries WHERE name >= ? AND name < ?')
        .bind(prefix, `${prefix}\uffff`)
        .all();
      return results.map((r) => r.name);
    },
  };
}
