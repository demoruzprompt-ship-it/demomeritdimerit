// Semua akses D1 di satu tempat. Semua SQL menggunakan parameter (bind). Ujian unit memakai repo dalam memori
// dengan antara muka yang sama (test/repo-palsu.js); ujian SQL sebenar ada dalam test/repo-d1.integ.js.

import { repoPelajar } from './repo-pelajar.js';
import { repoRekod } from './repo-rekod.js';
import { repoGambar } from './repo-gambar.js';
import { repoLaporan } from './repo-laporan.js';
import { repoUrus } from './repo-urus.js';

const KOLUM_PENGGUNA = ['nama', 'role', 'aktif', 'hari_sesi'];
const SQL_AUDIT = 'INSERT INTO log_audit (masa, pengguna_id, pengguna_emel, tindakan, sasaran_jenis, sasaran_id, butiran) VALUES (?, ?, ?, ?, ?, ?, ?)';

export function repoD1(db) {
  const auditStmt = (a) => db.prepare(SQL_AUDIT).bind(a.masa, a.pengguna_id ?? null, a.pengguna_emel ?? null, a.tindakan, a.sasaran_jenis ?? null, a.sasaran_id ?? null, a.butiran ?? null);
  const satu = (sql, ...p) => db.prepare(sql).bind(...p).first();
  const jalan = (sql, ...p) => db.prepare(sql).bind(...p).run();
  const semua = async (sql, ...p) => (await db.prepare(sql).bind(...p).all()).results;
  const alat = { satu, semua, jalan, auditStmt };
  return {
    ...repoPelajar(db, alat),
    ...repoRekod(db, alat),
    ...repoGambar(db, alat),
    ...repoLaporan(db, alat),
    ...repoUrus(db, alat),

    // ---- pengguna ----
    penggunaDariEmel: (emel) => satu('SELECT * FROM pengguna WHERE emel = ?', emel),
    penggunaDariId: (id) => satu('SELECT * FROM pengguna WHERE id = ?', id),
    // Senarai untuk S-13, termasuk bilangan sesi yang masih sah.
    senaraiPengguna: (masa) => semua(
      `SELECT p.id, p.emel, p.nama, p.role, p.aktif, p.hari_sesi, p.dicipta_pada, p.log_masuk_terakhir,
         (SELECT COUNT(*) FROM sesi_login s WHERE s.pengguna_id = p.id AND s.tamat_pada > ?) AS sesi_aktif
       FROM pengguna p ORDER BY p.aktif DESC, p.nama COLLATE NOCASE, p.id`, masa),
    async bilAdminAktif() { return (await satu(`SELECT COUNT(*) AS c FROM pengguna WHERE role = 'ADMIN' AND aktif = 1`)).c; },
    // Cipta pengguna dan baris audit dalam satu batch. Melontar ralat jika emel sudah wujud (UNIQUE).
    async ciptaPengguna(p, masa, audit = null) {
      const stmt = [db.prepare(`INSERT INTO pengguna (emel, nama, role, aktif, hari_sesi, dicipta_pada, dicipta_oleh) VALUES (?, ?, ?, 1, ?, ?, ?)`)
        .bind(p.emel, p.nama, p.role, p.hari_sesi ?? null, masa, p.dicipta_oleh ?? null)];
      if (audit) stmt.push(db.prepare(`INSERT INTO log_audit (masa, pengguna_id, pengguna_emel, tindakan, sasaran_jenis, sasaran_id, butiran)
        SELECT ?, ?, ?, ?, ?, CAST(id AS TEXT), ? FROM pengguna WHERE emel = ?`).bind(audit.masa, audit.pengguna_id, audit.pengguna_emel, audit.tindakan, audit.sasaran_jenis, audit.butiran, p.emel));
      await db.batch(stmt);
      return satu('SELECT * FROM pengguna WHERE emel = ?', p.emel);
    },
    // Ubah lajur yang dibenarkan sahaja. Menyahaktifkan pengguna memadam semua sesinya dalam batch yang sama.
    async kemaskiniPengguna(id, nilai, audit = null) {
      const k = Object.keys(nilai).filter((x) => KOLUM_PENGGUNA.includes(x));
      const stmt = [];
      if (k.length) stmt.push(db.prepare(`UPDATE pengguna SET ${k.map((x) => x + ' = ?').join(', ')} WHERE id = ?`).bind(...k.map((x) => nilai[x]), id));
      if (nilai.aktif === 0) stmt.push(db.prepare('DELETE FROM sesi_login WHERE pengguna_id = ?').bind(id));
      if (audit) stmt.push(auditStmt(audit));
      if (stmt.length) await db.batch(stmt);
      return satu('SELECT * FROM pengguna WHERE id = ?', id);
    },

    // ---- sesi login ----
    // Pengguna bagi satu sesi yang belum tamat (aktif atau tidak: penyemak memadam sesi pengguna tidak aktif).
    sesiDanPengguna: (hash, masa) =>
      satu(`SELECT p.* FROM sesi_login s JOIN pengguna p ON p.id = s.pengguna_id WHERE s.token_hash = ? AND s.tamat_pada > ?`, hash, masa),
    mulaSesi: ({ hash, pengguna_id, dicipta, tamat }) => db.batch([
      db.prepare('INSERT INTO sesi_login (token_hash, pengguna_id, dicipta_pada, tamat_pada) VALUES (?, ?, ?, ?)').bind(hash, pengguna_id, dicipta, tamat),
      db.prepare('UPDATE pengguna SET log_masuk_terakhir = ? WHERE id = ?').bind(dicipta, pengguna_id),
    ]),
    padamSesi: (hash) => jalan('DELETE FROM sesi_login WHERE token_hash = ?', hash),
    padamSemuaSesi: (penggunaId, audit = null) => db.batch([db.prepare('DELETE FROM sesi_login WHERE pengguna_id = ?').bind(penggunaId), ...(audit ? [auditStmt(audit)] : [])]),

    // ---- audit dan had percubaan ----
    catatAudit: (a) => auditStmt(a).run(),
    // Tambah kaunter baldi 10 minit dan pulangkan bilangan semasa (atomik).
    async tambahKaunter(kunci, tetingkap) {
      return (await satu(`INSERT INTO kaunter_had (kunci, tetingkap, bilangan) VALUES (?, ?, 1)
        ON CONFLICT(kunci, tetingkap) DO UPDATE SET bilangan = bilangan + 1 RETURNING bilangan`, kunci, tetingkap)).bilangan;
    },

    // ---- tetapan ----
    async nilaiTetapan(kunci) { return (await satu('SELECT nilai FROM tetapan WHERE kunci = ?', kunci))?.nilai ?? null; },

    // ---- Semakan Setup (S-14): bacaan sahaja ----
    async statusSetup() {
      const [skema, kes, mer, adm, nama] = await Promise.all([
        satu(`SELECT nilai FROM tetapan WHERE kunci = 'skema_versi'`),
        satu('SELECT COUNT(*) AS c FROM jenis_kesalahan'),
        satu('SELECT COUNT(*) AS c FROM jenis_merit'),
        satu(`SELECT COUNT(*) AS c FROM pengguna WHERE role = 'ADMIN' AND aktif = 1`),
        satu(`SELECT nilai FROM tetapan WHERE kunci = 'nama_sistem'`),
      ]);
      return { skema_versi: Number(skema?.nilai) || 0, bil_kesalahan: kes.c, bil_merit: mer.c, bil_admin_aktif: adm.c, nama_sistem: nama?.nilai ?? null };
    },
  };
}
