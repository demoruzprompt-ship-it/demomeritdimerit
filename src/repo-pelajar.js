// SQL Fasa 2: sesi akademik, homeroom, pelajar, penempatan dan import. Digabungkan ke dalam repoD1.
// Import memakai json_each supaya satu kelompok 100 baris hanya beberapa pertanyaan (had D1: 50 setiap permintaan).

const PILIH_PELAJAR = `SELECT p.id, p.no_maktab, p.nama, p.status, p.tarikh_keluar, p.sebab_keluar,
  n.id AS penempatan_id, n.tingkatan, n.homeroom_id, h.nama AS homeroom, n.kelas
  FROM pelajar p LEFT JOIN penempatan n ON n.pelajar_id = p.id AND n.sesi_id = ?1 LEFT JOIN homeroom h ON h.id = n.homeroom_id`;

export function repoPelajar(db, { satu, semua, auditStmt }) {
  const stmtAudit = (a) => (a ? [auditStmt(a)] : []);
  return {
    // ---- sesi akademik ----
    sesiAktif: () => satu(`SELECT * FROM sesi_akademik WHERE status = 'AKTIF'`),
    sesiDariId: (id) => satu('SELECT * FROM sesi_akademik WHERE id = ?', id),
    sesiDariNama: (nama) => satu('SELECT * FROM sesi_akademik WHERE nama = ?', nama),
    senaraiSesi: () => semua(`SELECT s.*, (SELECT COUNT(*) FROM penempatan n WHERE n.sesi_id = s.id) AS bil_pelajar
      FROM sesi_akademik s ORDER BY s.id DESC`),
    async ciptaSesi(s, masa, audit) {
      await db.batch([db.prepare('INSERT INTO sesi_akademik (nama, tarikh_mula, tarikh_tamat, dicipta_pada) VALUES (?, ?, ?, ?)')
        .bind(s.nama, s.tarikh_mula, s.tarikh_tamat, masa), ...stmtAudit(audit)]);
      return satu('SELECT * FROM sesi_akademik WHERE nama = ?', s.nama);
    },
    // Index unik separa ux_sesi_aktif menghalang dua sesi AKTIF walaupun dua permintaan serentak.
    aktifkanSesi: (id, audit) => db.batch([db.prepare(`UPDATE sesi_akademik SET status = 'AKTIF' WHERE id = ? AND status = 'RANCANG'`).bind(id), ...stmtAudit(audit)]),

    // ---- homeroom ----
    senaraiHomeroom: (sesiId, semuaAktif, denganBil = true) => semua(`SELECT h.id, h.sesi_id, h.tingkatan, h.nama, h.aktif${denganBil ? `,
      (SELECT COUNT(*) FROM penempatan n JOIN pelajar p ON p.id = n.pelajar_id WHERE n.homeroom_id = h.id AND n.sesi_id = h.sesi_id AND p.status = 'AKTIF') AS bil_pelajar` : ''}
      FROM homeroom h WHERE h.sesi_id = ?1 AND (?2 = 1 OR h.aktif = 1) ORDER BY h.tingkatan, h.nama`, sesiId, semuaAktif ? 1 : 0),
    homeroomDariId: (id) => satu('SELECT * FROM homeroom WHERE id = ?', id),
    homeroomDariNama: (sesiId, tingkatan, nama) => satu('SELECT * FROM homeroom WHERE sesi_id = ? AND tingkatan = ? AND nama = ?', sesiId, tingkatan, nama),
    async ciptaHomeroom(h, audit) {
      await db.batch([db.prepare('INSERT INTO homeroom (sesi_id, tingkatan, nama) VALUES (?, ?, ?)').bind(h.sesi_id, h.tingkatan, h.nama), ...stmtAudit(audit)]);
      return satu('SELECT * FROM homeroom WHERE sesi_id = ? AND tingkatan = ? AND nama = ?', h.sesi_id, h.tingkatan, h.nama);
    },
    async kemaskiniHomeroom(id, { nama, aktif }, audit) {
      await db.batch([db.prepare('UPDATE homeroom SET nama = ?, aktif = ? WHERE id = ?').bind(nama, aktif, id), ...stmtAudit(audit)]);
      return satu('SELECT * FROM homeroom WHERE id = ?', id);
    },

    // ---- pelajar ----
    // Roster untuk carian key-in: pelajar AKTIF yang ada penempatan dalam sesi itu.
    roster: (sesiId) => semua(`SELECT p.id, p.no_maktab, p.nama, n.tingkatan, n.homeroom_id, h.nama AS homeroom, n.kelas
      FROM penempatan n JOIN pelajar p ON p.id = n.pelajar_id LEFT JOIN homeroom h ON h.id = n.homeroom_id
      WHERE n.sesi_id = ? AND p.status = 'AKTIF' ORDER BY p.nama`, sesiId),
    async cariPelajar(sesiId, { q, status, tingkatan, homeroom, had, lepas }) {
      const cari = q ? q.toLowerCase() : null;
      const di = `WHERE (?2 IS NULL OR instr(lower(p.nama), ?2) > 0 OR instr(lower(p.no_maktab), ?2) > 0)
        AND (?3 IS NULL OR p.status = ?3) AND (?4 IS NULL OR n.tingkatan = ?4) AND (?5 IS NULL OR n.homeroom_id = ?5)`;
      const p = [sesiId, cari, status, tingkatan, homeroom];
      const [senarai, jumlah] = await Promise.all([
        semua(`${PILIH_PELAJAR} ${di} ORDER BY p.nama, p.id LIMIT ?6 OFFSET ?7`, ...p, had, lepas),
        satu(`SELECT COUNT(*) AS c FROM pelajar p LEFT JOIN penempatan n ON n.pelajar_id = p.id AND n.sesi_id = ?1 ${di}`, ...p),
      ]);
      return { senarai, jumlah: jumlah.c };
    },
    pelajarDariId: (id, sesiId) => satu(`${PILIH_PELAJAR} WHERE p.id = ?2`, sesiId, id),
    pelajarDariNo: (no) => satu('SELECT * FROM pelajar WHERE no_maktab = ?', no),
    penempatanDariId: (id) => satu('SELECT * FROM penempatan WHERE id = ?', id),
    // Cipta pelajar, penempatan (jika ada sesi) dan audit dalam satu batch.
    async ciptaPelajar(p, pen, masa, audit) {
      const stmt = [db.prepare('INSERT INTO pelajar (no_maktab, nama, dicipta_pada, dikemas_pada) VALUES (?, ?, ?, ?)').bind(p.no_maktab, p.nama, masa, masa)];
      if (pen) stmt.push(db.prepare(`INSERT INTO penempatan (pelajar_id, sesi_id, tingkatan, homeroom_id, kelas, dicipta_pada, dikemas_pada)
        SELECT id, ?, ?, ?, ?, ?, ? FROM pelajar WHERE no_maktab = ?`).bind(pen.sesi_id, pen.tingkatan, pen.homeroom_id, pen.kelas, masa, masa, p.no_maktab));
      await db.batch([...stmt, ...stmtAudit(audit)]);
      return satu('SELECT id FROM pelajar WHERE no_maktab = ?', p.no_maktab);
    },
    // `nilai` = baris pelajar penuh selepas perubahan; `pen` = penempatan untuk dicipta atau dikemas kini (pilihan).
    async kemaskiniPelajar(id, nilai, pen, masa, audit) {
      const stmt = [db.prepare('UPDATE pelajar SET nama = ?, status = ?, tarikh_keluar = ?, sebab_keluar = ?, dikemas_pada = ? WHERE id = ?')
        .bind(nilai.nama, nilai.status, nilai.tarikh_keluar, nilai.sebab_keluar, masa, id)];
      if (pen) stmt.push(db.prepare(`INSERT INTO penempatan (pelajar_id, sesi_id, tingkatan, homeroom_id, kelas, dicipta_pada, dikemas_pada) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
        ON CONFLICT(pelajar_id, sesi_id) DO UPDATE SET tingkatan = excluded.tingkatan, homeroom_id = excluded.homeroom_id, kelas = excluded.kelas, dikemas_pada = excluded.dikemas_pada`)
        .bind(id, pen.sesi_id, pen.tingkatan, pen.homeroom_id, pen.kelas, masa));
      await db.batch([...stmt, ...stmtAudit(audit)]);
    },

    // ---- import ----
    pelajarIkutNo: (senaraiNo) => semua('SELECT no_maktab, status FROM pelajar WHERE no_maktab IN (SELECT value FROM json_each(?))', JSON.stringify(senaraiNo)),
    // Satu kelompok import dalam satu transaksi. Pelajar KELUAR atau TAMAT tidak diubah (status disemak dalam SQL juga).
    async importKelompok(sesiId, baris, masa, audit) {
      const j = JSON.stringify(baris);
      const F = (k) => `json_extract(j.value, '$.${k}')`;
      await db.batch([
        db.prepare(`INSERT OR IGNORE INTO homeroom (sesi_id, tingkatan, nama)
          SELECT ?1, ${F('tingkatan')}, ${F('homeroom')} FROM json_each(?2) j
          WHERE ${F('homeroom')} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pelajar p WHERE p.no_maktab = ${F('no_maktab')} AND p.status <> 'AKTIF')`).bind(sesiId, j),
        db.prepare(`INSERT INTO pelajar (no_maktab, nama, dicipta_pada, dikemas_pada)
          SELECT ${F('no_maktab')}, ${F('nama')}, ?1, ?1 FROM json_each(?2) j WHERE true
          ON CONFLICT(no_maktab) DO UPDATE SET nama = excluded.nama, dikemas_pada = excluded.dikemas_pada WHERE pelajar.status = 'AKTIF'`).bind(masa, j),
        db.prepare(`INSERT INTO penempatan (pelajar_id, sesi_id, tingkatan, homeroom_id, kelas, dicipta_pada, dikemas_pada)
          SELECT p.id, ?1, ${F('tingkatan')}, h.id, ${F('kelas')}, ?2, ?2 FROM json_each(?3) j
          JOIN pelajar p ON p.no_maktab = ${F('no_maktab')} AND p.status = 'AKTIF'
          LEFT JOIN homeroom h ON h.sesi_id = ?1 AND h.tingkatan = ${F('tingkatan')} AND h.nama = ${F('homeroom')}
          WHERE true
          ON CONFLICT(pelajar_id, sesi_id) DO UPDATE SET tingkatan = excluded.tingkatan, homeroom_id = excluded.homeroom_id, kelas = excluded.kelas, dikemas_pada = excluded.dikemas_pada`).bind(sesiId, masa, j),
        ...stmtAudit(audit),
      ]);
    },
  };
}
