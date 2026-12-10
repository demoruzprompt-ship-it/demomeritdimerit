// Penyesuai D1 di atas node:sqlite dalam memori: ujian unit menjalankan SQL sebenar (repoD1) tanpa wrangler.
// Meniru had D1 yang penting: 100 parameter setiap pernyataan, batch ialah satu transaksi, dan kiraan pertanyaan.
import { DatabaseSync } from 'node:sqlite';
import { pastikanSkema, _setSemula } from '../src/skema.js';
import { repoD1 } from '../src/repo.js';

export function d1Sqlite() {
  const s = new DatabaseSync(':memory:');
  s.exec('PRAGMA foreign_keys = ON');
  const db = {
    bilPertanyaan: 0,
    prepare(sql) {
      let p = [];
      const ikat = () => {
        db.bilPertanyaan++;
        if (p.length > 100) throw new Error('D1: lebih 100 parameter');
        // D1 membenarkan ?1, ?2 berulang; node:sqlite menerimanya sebagai parameter bernombor.
        return s.prepare(sql);
      };
      const st = {
        bind(...a) { p = a.map((x) => (x === undefined ? null : x)); return st; },
        _jalan() { const r = ikat().run(...p); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
        async run() { return st._jalan(); },
        async first() { const r = ikat().get(...p); return r ? { ...r } : null; },
        async all() { return { results: ikat().all(...p).map((r) => ({ ...r })) }; },
      };
      return st;
    },
    async batch(stmts) {
      s.exec('BEGIN');
      try {
        const out = stmts.map((st) => st._jalan());
        s.exec('COMMIT');
        return out;
      } catch (e) { s.exec('ROLLBACK'); throw e; }
    },
  };
  return db;
}

// Pangkalan data baharu dengan skema dan seed lengkap.
export async function dbBaharu() {
  const db = d1Sqlite();
  _setSemula();
  while (!(await pastikanSkema(db, 1000))) { /* ulang sehingga lengkap */ }
  db.bilPertanyaan = 0;
  return { db, repo: repoD1(db) };
}
