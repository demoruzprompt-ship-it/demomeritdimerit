// SQL Fasa 6 (urus): naik tingkatan, tukar sesi, backup, padam kekal dan pembersihan.

// Jadual yang dibackup. Jadual sementara (sesi_login, oauth_state, kaunter_had) tidak disertakan.
export const JADUAL_BACKUP = ['sesi_akademik', 'pengguna', 'pelajar', 'homeroom', 'penempatan', 'jenis_kesalahan', 'jenis_merit',
  'rekod_demerit', 'rekod_demerit_item', 'rekod_merit', 'gambar', 'tetapan', 'log_audit'];
export const HALAMAN_BACKUP = 2000;
export const HAD_FAIL_KEKAL = 40; // fail Drive setiap permintaan (had subrequest)

export function repoUrus(db, { satu, semua, jalan, auditStmt }) {
  return {
    // ---- naik tingkatan (F-14): Ting 1-4 naik satu (tanpa homeroom), Ting 5 menjadi TAMAT ----
    async naikTingkatan(dariId, keId, hari, masa, audit) {
      await db.batch([
        db.prepare(`INSERT OR IGNORE INTO penempatan (pelajar_id, sesi_id, tingkatan, homeroom_id, kelas, dicipta_pada, dikemas_pada)
          SELECT n.pelajar_id, ?2, n.tingkatan + 1, NULL, NULL, ?3, ?3 FROM penempatan n JOIN pelajar p ON p.id = n.pelajar_id
          WHERE n.sesi_id = ?1 AND n.tingkatan < 5 AND p.status = 'AKTIF'`).bind(dariId, keId, masa),
        db.prepare(`UPDATE pelajar SET status = 'TAMAT', tarikh_keluar = ?3, sebab_keluar = 'Tamat Tingkatan 5', dikemas_pada = ?4
          WHERE status = 'AKTIF' AND id IN (SELECT pelajar_id FROM penempatan WHERE sesi_id = ?1 AND tingkatan = 5)
            AND NOT EXISTS (SELECT 1 FROM penempatan b WHERE b.pelajar_id = pelajar.id AND b.sesi_id = ?2)`).bind(dariId, keId, hari, masa),
        auditStmt(audit),
      ]);
    },
    kiraNaik: (dariId) => satu(`SELECT COALESCE(SUM(n.tingkatan < 5), 0) AS naik, COALESCE(SUM(n.tingkatan = 5), 0) AS tamat
      FROM penempatan n JOIN pelajar p ON p.id = n.pelajar_id WHERE n.sesi_id = ? AND p.status = 'AKTIF'`, dariId),
    // Tutup sesi lama dahulu (index unik hanya membenarkan satu AKTIF), dalam satu transaksi.
    tukarSesi: (lamaId, baruId, audit) => db.batch([
      db.prepare(`UPDATE sesi_akademik SET status = 'TUTUP' WHERE id = ? AND status = 'AKTIF'`).bind(lamaId),
      db.prepare(`UPDATE sesi_akademik SET status = 'AKTIF' WHERE id = ? AND status = 'RANCANG'`).bind(baruId),
      auditStmt(audit),
    ]),
    // Pelajar aktif yang tiada penempatan, atau ada penempatan tetapi belum ada homeroom.
    tanpaPenempatan: (sesiId) => semua(`SELECT p.id, p.no_maktab, p.nama, n.tingkatan FROM pelajar p
      LEFT JOIN penempatan n ON n.pelajar_id = p.id AND n.sesi_id = ?
      WHERE p.status = 'AKTIF' AND (n.id IS NULL OR n.homeroom_id IS NULL) ORDER BY n.tingkatan, p.nama LIMIT 1000`, sesiId),

    // ---- backup (F-21): halaman demi halaman mengikut rowid ----
    async halamanJadual(nama, lepas) {
      if (!JADUAL_BACKUP.includes(nama)) throw new Error('jadual tidak dikenali');
      const lajur = (await semua(`SELECT name FROM pragma_table_info('${nama}') ORDER BY cid`)).map((x) => x.name);
      // Token Drive tidak pernah keluar daripada pangkalan data.
      const tapis = nama === 'tetapan' ? `AND kunci <> 'drive_refresh_token_enc'` : '';
      const baris = await semua(`SELECT rowid AS _baris, * FROM ${nama} WHERE rowid > ? ${tapis} ORDER BY rowid LIMIT ${HALAMAN_BACKUP}`, lepas);
      const seterusnya = baris.length === HALAMAN_BACKUP ? baris[baris.length - 1]._baris : null;
      return { lajur, baris: baris.map(({ _baris, ...b }) => b), seterusnya };
    },

    // ---- padam kekal (F-22) ----
    calonKekal: (sebelum) => semua(`SELECT p.id, p.no_maktab, p.nama, p.status, p.tarikh_keluar,
        (SELECT COUNT(*) FROM rekod_demerit d WHERE d.pelajar_id = p.id) + (SELECT COUNT(*) FROM rekod_merit m WHERE m.pelajar_id = p.id) AS bil_rekod
      FROM pelajar p WHERE p.status IN ('KELUAR', 'TAMAT') AND p.tarikh_keluar IS NOT NULL AND p.tarikh_keluar <= ?
      ORDER BY p.tarikh_keluar, p.nama LIMIT 500`, sebelum),
    gambarPelajar: (id) => semua(`SELECT id, drive_file_id FROM gambar WHERE demerit_id IN (SELECT id FROM rekod_demerit WHERE pelajar_id = ?1)
      OR merit_id IN (SELECT id FROM rekod_merit WHERE pelajar_id = ?1) LIMIT ${HAD_FAIL_KEKAL + 1}`, id),
    padamBarisGambar: (ids) => jalan('DELETE FROM gambar WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify(ids)),
    padamKekal: (id, audit) => db.batch([
      db.prepare('DELETE FROM rekod_demerit_item WHERE rekod_id IN (SELECT id FROM rekod_demerit WHERE pelajar_id = ?)').bind(id),
      db.prepare('DELETE FROM rekod_demerit WHERE pelajar_id = ?').bind(id),
      db.prepare('DELETE FROM rekod_merit WHERE pelajar_id = ?').bind(id),
      db.prepare('DELETE FROM penempatan WHERE pelajar_id = ?').bind(id),
      db.prepare('DELETE FROM pelajar WHERE id = ?').bind(id),
      auditStmt(audit),
    ]),

    // ---- pembersihan berkala (6.7) ----
    bersihkan: (masa, tetingkap, hadAudit) => db.batch([
      db.prepare('DELETE FROM sesi_login WHERE tamat_pada <= ?').bind(masa),
      db.prepare('DELETE FROM kaunter_had WHERE tetingkap < ?').bind(tetingkap),
      db.prepare('DELETE FROM log_audit WHERE masa < ?').bind(hadAudit),
    ]),
  };
}
