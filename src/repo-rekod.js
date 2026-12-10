// SQL Fasa 3: jenis kesalahan dan merit, rekod demerit dan merit, ringkasan halaman utama, rekod dipadam.
// `jenis` ialah 'demerit' atau 'merit' (dipetakan kepada nama jadual tetap; tidak pernah daripada input terus).

const JADUAL = { demerit: 'rekod_demerit', merit: 'rekod_merit' };
const RINGKAS = {
  demerit: `(SELECT group_concat(i.nama_snap, ', ') FROM rekod_demerit_item i WHERE i.rekod_id = r.id)`,
  merit: `r.aktiviti`,
};
const ASAS = `r.id, r.pelajar_id, p.nama AS pelajar_nama, p.no_maktab, r.tarikh, r.tingkatan, r.kelas, h.nama AS homeroom, r.jumlah_mata, r.pelapor_nama`;
const SERTA = `JOIN pelajar p ON p.id = r.pelajar_id LEFT JOIN homeroom h ON h.id = r.homeroom_id`;

export function repoRekod(db, { satu, semua, auditStmt }) {
  const itemStmt = (id, item) => db.prepare(`INSERT INTO rekod_demerit_item (rekod_id, jenis_kesalahan_id, nama_snap, kategori_snap, mata_snap)
    SELECT ?1, json_extract(value, '$.jenis_kesalahan_id'), json_extract(value, '$.nama_snap'), json_extract(value, '$.kategori_snap'), json_extract(value, '$.mata_snap')
    FROM json_each(?2)`).bind(id, JSON.stringify(item));

  return {
    // ---- senarai rujukan ----
    senaraiKesalahan: (semuaJenis) => semua('SELECT * FROM jenis_kesalahan WHERE (?1 = 1 OR aktif = 1) ORDER BY susunan, kod', semuaJenis ? 1 : 0),
    kesalahanDariId: (id) => satu('SELECT * FROM jenis_kesalahan WHERE id = ?', id),
    async ciptaKesalahan(k, audit) {
      // Kod baharu auto: K28, K29, ...
      await db.batch([db.prepare(`INSERT INTO jenis_kesalahan (kod, nama, kategori, mata, wajib_catatan, susunan)
        SELECT printf('K%02d', COALESCE(MAX(CAST(substr(kod, 2) AS INTEGER)), 0) + 1), ?1, ?2, ?3, ?4, COALESCE(MAX(susunan), 0) + 1 FROM jenis_kesalahan`)
        .bind(k.nama, k.kategori, k.mata, k.wajib_catatan), auditStmt(audit)]);
      return satu('SELECT * FROM jenis_kesalahan ORDER BY id DESC LIMIT 1');
    },
    async kemaskiniKesalahan(id, k, audit) {
      await db.batch([db.prepare('UPDATE jenis_kesalahan SET nama = ?, kategori = ?, mata = ?, wajib_catatan = ?, aktif = ? WHERE id = ?')
        .bind(k.nama, k.kategori, k.mata, k.wajib_catatan, k.aktif, id), auditStmt(audit)]);
      return satu('SELECT * FROM jenis_kesalahan WHERE id = ?', id);
    },
    senaraiMerit: (semuaJenis) => semua('SELECT * FROM jenis_merit WHERE (?1 = 1 OR aktif = 1) ORDER BY susunan, id', semuaJenis ? 1 : 0),
    meritDariId: (id) => satu('SELECT * FROM jenis_merit WHERE id = ?', id),
    meritDariNama: (nama) => satu('SELECT * FROM jenis_merit WHERE nama = ? COLLATE NOCASE', nama),
    async ciptaJenisMerit(j, audit) {
      await db.batch([db.prepare('INSERT INTO jenis_merit (nama, mata, susunan) SELECT ?1, ?2, COALESCE(MAX(susunan), 0) + 1 FROM jenis_merit').bind(j.nama, j.mata), auditStmt(audit)]);
      return satu('SELECT * FROM jenis_merit WHERE nama = ?', j.nama);
    },
    async kemaskiniJenisMerit(id, j, audit) {
      await db.batch([db.prepare('UPDATE jenis_merit SET nama = ?, mata = ?, aktif = ? WHERE id = ?').bind(j.nama, j.mata, j.aktif, id), auditStmt(audit)]);
      return satu('SELECT * FROM jenis_merit WHERE id = ?', id);
    },

    // ---- rekod ----
    async senaraiRekod(jenis, sesiId, f) {
      const cari = f.q ? f.q.toLowerCase() : null; // instr(), bukan LIKE: D1 hadkan corak LIKE kepada 50 bait
      const diTanpaCari = `WHERE r.sesi_id = ?1 AND r.dipadam_pada IS NULL
        AND (?2 IS NULL OR r.tarikh >= ?2) AND (?3 IS NULL OR r.tarikh <= ?3)
        AND (?4 IS NULL OR r.tingkatan = ?4) AND (?5 IS NULL OR r.homeroom_id = ?5) AND (?6 IS NULL OR r.pelajar_id = ?6)`;
      const di = diTanpaCari + ` AND (?7 IS NULL OR instr(lower(p.nama), ?7) > 0 OR instr(lower(p.no_maktab), ?7) > 0)`;
      const par = [sesiId, f.dari, f.hingga, f.tingkatan, f.homeroom, f.pelajar, cari];
      // Tanpa penapis, jumlah dibaca daripada jumlah_rekod (1 baris) dan bukan dikira semula.
      const ditapis = par.slice(1).some((x) => x !== null);
      const [senarai, jum] = await Promise.all([
        semua(`SELECT ${ASAS}, ${RINGKAS[jenis]} AS ringkasan FROM ${JADUAL[jenis]} r ${SERTA} ${di}
          ORDER BY r.tarikh DESC, r.dicipta_pada DESC LIMIT ?8 OFFSET ?9`, ...par, f.had, f.lepas),
        ditapis
          ? satu(`SELECT COUNT(*) AS c FROM ${JADUAL[jenis]} r ${cari ? 'JOIN pelajar p ON p.id = r.pelajar_id' : ''} ${cari ? di : diTanpaCari} `, ...(cari ? par : par.slice(0, 6)))
          : satu('SELECT bil AS c FROM jumlah_rekod WHERE sesi_id = ? AND jenis = ?', sesiId, jenis),
      ]);
      return { senarai, jumlah: jum?.c ?? 0 };
    },
    // Rekod penuh (termasuk yang dipadam; pemanggil yang memutuskan).
    rekodDariId: (jenis, id) => satu(`SELECT r.*, p.nama AS pelajar_nama, p.no_maktab, h.nama AS homeroom, s.status AS sesi_status, s.nama AS sesi_nama,
      u.nama AS dikeyin_nama, e.nama AS dikemas_nama
      FROM ${JADUAL[jenis]} r ${SERTA} JOIN sesi_akademik s ON s.id = r.sesi_id
      LEFT JOIN pengguna u ON u.id = r.dikeyin_oleh LEFT JOIN pengguna e ON e.id = r.dikemas_oleh WHERE r.id = ?`, id),
    itemDemerit: (id) => semua('SELECT jenis_kesalahan_id, nama_snap, kategori_snap, mata_snap FROM rekod_demerit_item WHERE rekod_id = ? ORDER BY id', id),

    ciptaDemerit: (r, item, audit) => db.batch([
      db.prepare(`INSERT INTO rekod_demerit (id, pelajar_id, sesi_id, tingkatan, homeroom_id, kelas, tarikh, catatan, pelapor_nama, dikeyin_oleh, jumlah_mata, dicipta_pada, dikemas_pada)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12)`)
        .bind(r.id, r.pelajar_id, r.sesi_id, r.tingkatan, r.homeroom_id, r.kelas, r.tarikh, r.catatan, r.pelapor_nama, r.dikeyin_oleh, r.jumlah_mata, r.masa),
      itemStmt(r.id, item), auditStmt(audit),
    ]),
    kemaskiniDemerit: (r, item, audit) => db.batch([
      db.prepare(`UPDATE rekod_demerit SET pelajar_id = ?, tingkatan = ?, homeroom_id = ?, kelas = ?, tarikh = ?, catatan = ?, pelapor_nama = ?, jumlah_mata = ?, dikemas_pada = ?, dikemas_oleh = ?
        WHERE id = ? AND dipadam_pada IS NULL`).bind(r.pelajar_id, r.tingkatan, r.homeroom_id, r.kelas, r.tarikh, r.catatan, r.pelapor_nama, r.jumlah_mata, r.masa, r.dikemas_oleh, r.id),
      db.prepare('DELETE FROM rekod_demerit_item WHERE rekod_id = ?').bind(r.id),
      itemStmt(r.id, item), auditStmt(audit),
    ]),
    ciptaMerit: (r, audit) => db.batch([
      db.prepare(`INSERT INTO rekod_merit (id, pelajar_id, sesi_id, tingkatan, homeroom_id, kelas, tarikh, aktiviti, jenis_merit_id, tahap_snap, jumlah_mata, catatan, pelapor_nama, dikeyin_oleh, dicipta_pada, dikemas_pada)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?15)`)
        .bind(r.id, r.pelajar_id, r.sesi_id, r.tingkatan, r.homeroom_id, r.kelas, r.tarikh, r.aktiviti, r.jenis_merit_id, r.tahap_snap, r.jumlah_mata, r.catatan, r.pelapor_nama, r.dikeyin_oleh, r.masa),
      auditStmt(audit),
    ]),
    kemaskiniMerit: (r, audit) => db.batch([
      db.prepare(`UPDATE rekod_merit SET pelajar_id = ?, tingkatan = ?, homeroom_id = ?, kelas = ?, tarikh = ?, aktiviti = ?, jenis_merit_id = ?, tahap_snap = ?, jumlah_mata = ?, catatan = ?, pelapor_nama = ?, dikemas_pada = ?, dikemas_oleh = ?
        WHERE id = ? AND dipadam_pada IS NULL`)
        .bind(r.pelajar_id, r.tingkatan, r.homeroom_id, r.kelas, r.tarikh, r.aktiviti, r.jenis_merit_id, r.tahap_snap, r.jumlah_mata, r.catatan, r.pelapor_nama, r.masa, r.dikemas_oleh, r.id),
      auditStmt(audit),
    ]),
    padamRekod: (jenis, id, penggunaId, masa, audit) => db.batch([
      db.prepare(`UPDATE ${JADUAL[jenis]} SET dipadam_pada = ?, dipadam_oleh = ? WHERE id = ? AND dipadam_pada IS NULL`).bind(masa, penggunaId, id), auditStmt(audit)]),
    pulihRekod: (jenis, id, audit) => db.batch([
      db.prepare(`UPDATE ${JADUAL[jenis]} SET dipadam_pada = NULL, dipadam_oleh = NULL WHERE id = ?`).bind(id), auditStmt(audit)]),
    rekodDipadam: () => semua(`SELECT * FROM (
      SELECT 'demerit' AS jenis, ${ASAS}, ${RINGKAS.demerit} AS ringkasan, r.dipadam_pada, u.nama AS dipadam_nama FROM rekod_demerit r ${SERTA} LEFT JOIN pengguna u ON u.id = r.dipadam_oleh WHERE r.dipadam_pada IS NOT NULL
      UNION ALL
      SELECT 'merit' AS jenis, ${ASAS}, ${RINGKAS.merit} AS ringkasan, r.dipadam_pada, u.nama AS dipadam_nama FROM rekod_merit r ${SERTA} LEFT JOIN pengguna u ON u.id = r.dipadam_oleh WHERE r.dipadam_pada IS NOT NULL
    ) ORDER BY dipadam_pada DESC LIMIT 100`),

    // ---- kad ringkasan halaman utama ----
    async ringkasanUtama(sesiId, isnin, hariIni) {
      // Jumlah sesi daripada jumlah_rekod; hanya rekod minggu ini dibaca (melalui index tarikh).
      const kira = async (jenis) => {
        const [j, m] = await Promise.all([
          satu('SELECT bil, mata FROM jumlah_rekod WHERE sesi_id = ? AND jenis = ?', sesiId, jenis),
          satu(`SELECT COUNT(*) AS c FROM ${JADUAL[jenis]} WHERE sesi_id = ? AND dipadam_pada IS NULL AND tarikh >= ? AND tarikh <= ?`, sesiId, isnin, hariIni),
        ]);
        return { bil: j?.bil ?? 0, mata: j?.mata ?? 0, bil_minggu: m.c };
      };
      const [demerit, merit] = await Promise.all([kira('demerit'), kira('merit')]);
      return { demerit, merit };
    },
  };
}
