// SQL Fasa 4: tetapan Drive, state OAuth dan gambar.
const LAJUR = { demerit: 'demerit_id', merit: 'merit_id' }; // nama lajur tetap, bukan daripada input
export const MAKS_GAMBAR = 3;

export function repoGambar(db, { satu, semua, jalan, auditStmt }) {
  return {
    // ---- tetapan ----
    async tetapkanTetapan(nilai, audit = null) {
      const stmt = Object.entries(nilai).map(([k, v]) => db.prepare(`INSERT INTO tetapan (kunci, nilai) VALUES (?, ?)
        ON CONFLICT(kunci) DO UPDATE SET nilai = excluded.nilai, dikemas_pada = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`).bind(k, v));
      if (audit) stmt.push(auditStmt(audit));
      await db.batch(stmt);
    },
    async padamTetapan(kunci, audit = null) {
      const stmt = kunci.map((k) => db.prepare('DELETE FROM tetapan WHERE kunci = ?').bind(k));
      if (audit) stmt.push(auditStmt(audit));
      await db.batch(stmt);
    },
    padamFolderSesi: () => jalan(`DELETE FROM tetapan WHERE kunci GLOB 'drive_folder_sesi_*'`),

    // ---- state OAuth (sekali guna) ----
    simpanState: (hash, penggunaId, tamat, masa) => db.batch([
      db.prepare('DELETE FROM oauth_state WHERE tamat_pada <= ?').bind(masa),
      db.prepare('INSERT INTO oauth_state (state_hash, pengguna_id, tamat_pada) VALUES (?, ?, ?)').bind(hash, penggunaId, tamat),
    ]),
    gunaState: (hash, penggunaId, masa) =>
      satu('DELETE FROM oauth_state WHERE state_hash = ? AND pengguna_id = ? AND tamat_pada > ? RETURNING state_hash', hash, penggunaId, masa),

    // ---- gambar ----
    gambarRekod: (jenis, rekodId) =>
      semua(`SELECT id, mime, saiz, dicipta_pada FROM gambar WHERE ${LAJUR[jenis]} = ? AND dipadam_pada IS NULL ORDER BY dicipta_pada, rowid`, rekodId),
    bilGambar: (jenis, rekodId) =>
      satu(`SELECT COUNT(*) AS semua, COALESCE(SUM(dipadam_pada IS NULL), 0) AS aktif FROM gambar WHERE ${LAJUR[jenis]} = ?`, rekodId),
    // Sisipan bersyarat: dua upload serentak tidak boleh melebihi had. Memulangkan false jika sudah penuh.
    async tambahGambar(jenis, g, audit) {
      await db.batch([
        db.prepare(`INSERT INTO gambar (id, ${LAJUR[jenis]}, drive_file_id, mime, saiz, dimuat_oleh, dicipta_pada)
          SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT COUNT(*) FROM gambar WHERE ${LAJUR[jenis]} = ?2 AND dipadam_pada IS NULL) < ${MAKS_GAMBAR}`)
          .bind(g.id, g.rekod_id, g.drive_file_id, g.mime, g.saiz, g.dimuat_oleh, g.masa),
        db.prepare(`INSERT INTO log_audit (masa, pengguna_id, pengguna_emel, tindakan, sasaran_jenis, sasaran_id, butiran)
          SELECT ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM gambar WHERE id = ?)`)
          .bind(audit.masa, audit.pengguna_id, audit.pengguna_emel, audit.tindakan, audit.sasaran_jenis, audit.sasaran_id, audit.butiran, g.id),
      ]);
      return Boolean(await satu('SELECT 1 AS ada FROM gambar WHERE id = ?', g.id));
    },
    // Gambar yang masih aktif pada rekod yang belum dipadam, bersama status sesinya.
    gambarDariId: (id) => satu(`SELECT g.*, s.status AS sesi_status FROM gambar g
      LEFT JOIN rekod_demerit d ON d.id = g.demerit_id LEFT JOIN rekod_merit m ON m.id = g.merit_id
      JOIN sesi_akademik s ON s.id = COALESCE(d.sesi_id, m.sesi_id)
      WHERE g.id = ? AND g.dipadam_pada IS NULL AND COALESCE(d.dipadam_pada, m.dipadam_pada) IS NULL`, id),
    padamGambar: (id, masa, audit) => db.batch([db.prepare('UPDATE gambar SET dipadam_pada = ? WHERE id = ?').bind(masa, id), auditStmt(audit)]),
  };
}
