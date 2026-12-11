// SQL Fasa 5 dan 6 (bacaan): profil pelajar, analisis kesalahan, ringkasan homeroom, export dan log audit.
const JADUAL = { demerit: 'rekod_demerit', merit: 'rekod_merit' };
const RINGKAS = {
  demerit: `(SELECT group_concat(i.nama_snap, ', ') FROM rekod_demerit_item i WHERE i.rekod_id = r.id)`,
  merit: `r.aktiviti`,
};
export const HAD_EXPORT = 5000;

export function repoLaporan(db, { satu, semua }) {
  return {
    // ---- profil pelajar (F-09); sesiId null = sepanjang pengajian ----
    jumlahPelajar: (jenis, pelajarId, sesiId) => satu(`SELECT COUNT(*) AS bil, COALESCE(SUM(jumlah_mata), 0) AS mata FROM ${JADUAL[jenis]}
      WHERE pelajar_id = ?1 AND (?2 IS NULL OR sesi_id = ?2) AND dipadam_pada IS NULL`, pelajarId, sesiId),
    sejarahPelajar: (pelajarId, sesiId) => semua(`SELECT * FROM (
      SELECT 'demerit' AS jenis, r.id, r.tarikh, r.jumlah_mata, r.pelapor_nama, ${RINGKAS.demerit} AS ringkasan, s.nama AS sesi, r.dicipta_pada
        FROM rekod_demerit r JOIN sesi_akademik s ON s.id = r.sesi_id WHERE r.pelajar_id = ?1 AND (?2 IS NULL OR r.sesi_id = ?2) AND r.dipadam_pada IS NULL
      UNION ALL
      SELECT 'merit' AS jenis, r.id, r.tarikh, r.jumlah_mata, r.pelapor_nama, ${RINGKAS.merit} AS ringkasan, s.nama AS sesi, r.dicipta_pada
        FROM rekod_merit r JOIN sesi_akademik s ON s.id = r.sesi_id WHERE r.pelajar_id = ?1 AND (?2 IS NULL OR r.sesi_id = ?2) AND r.dipadam_pada IS NULL
    ) ORDER BY tarikh DESC, dicipta_pada DESC LIMIT 200`, pelajarId, sesiId),

    // ---- analisis kesalahan (F-10), mengikut BSD pertanyaan utama ----
    analisisKesalahan: (sesiId, dari, hingga, tingkatan) => semua(`SELECT j.id, j.nama, j.kategori, COUNT(*) AS bilangan, SUM(i.mata_snap) AS jumlah_mata,
        COUNT(DISTINCT r.pelajar_id) AS bil_pelajar
      FROM rekod_demerit r JOIN rekod_demerit_item i ON i.rekod_id = r.id JOIN jenis_kesalahan j ON j.id = i.jenis_kesalahan_id
      WHERE r.sesi_id = ?1 AND r.tarikh BETWEEN ?2 AND ?3 AND r.dipadam_pada IS NULL AND (?4 IS NULL OR r.tingkatan = ?4)
      GROUP BY j.id, j.nama, j.kategori ORDER BY bilangan DESC, jumlah_mata DESC, j.nama`, sesiId, dari, hingga, tingkatan),
    rekodKesalahan: (sesiId, jenisId, dari, hingga, tingkatan) => semua(`SELECT r.id, r.tarikh, r.tingkatan, p.nama AS pelajar_nama, h.nama AS homeroom, i.mata_snap AS jumlah_mata
      FROM rekod_demerit r JOIN rekod_demerit_item i ON i.rekod_id = r.id AND i.jenis_kesalahan_id = ?2
        JOIN pelajar p ON p.id = r.pelajar_id LEFT JOIN homeroom h ON h.id = r.homeroom_id
      WHERE r.sesi_id = ?1 AND r.tarikh BETWEEN ?3 AND ?4 AND r.dipadam_pada IS NULL AND (?5 IS NULL OR r.tingkatan = ?5)
      ORDER BY r.tarikh DESC, r.dicipta_pada DESC LIMIT 100`, sesiId, jenisId, dari, hingga, tingkatan),

    // ---- ringkasan homeroom (F-11). Tiga kumpulan berasingan supaya setiap rekod dibaca sekali sahaja. ----
    async ringkasanHomeroom(sesiId, dari, hingga, tingkatan) {
      const jumlah = (jadual) => semua(`SELECT homeroom_id, COUNT(*) AS bil, SUM(jumlah_mata) AS mata FROM ${jadual}
        WHERE sesi_id = ?1 AND tarikh BETWEEN ?2 AND ?3 AND dipadam_pada IS NULL GROUP BY homeroom_id`, sesiId, dari, hingga);
      const [homeroom, pelajar, demerit, merit] = await Promise.all([
        semua('SELECT id, tingkatan, nama FROM homeroom WHERE sesi_id = ?1 AND (?2 IS NULL OR tingkatan = ?2) ORDER BY tingkatan, nama', sesiId, tingkatan),
        semua('SELECT homeroom_id, COUNT(*) AS bil FROM penempatan WHERE sesi_id = ? GROUP BY homeroom_id', sesiId),
        jumlah('rekod_demerit'), jumlah('rekod_merit'),
      ]);
      const peta = (a) => new Map(a.map((x) => [x.homeroom_id, x]));
      const p = peta(pelajar), d = peta(demerit), m = peta(merit);
      return homeroom.map((h) => ({ ...h, bil_pelajar: p.get(h.id)?.bil ?? 0, demerit: d.get(h.id)?.mata ?? 0, merit: m.get(h.id)?.mata ?? 0,
        bil_demerit: d.get(h.id)?.bil ?? 0, bil_merit: m.get(h.id)?.bil ?? 0 }));
    },

    // ---- export rekod (F-17) ----
    exportRekod: (jenis, sesiId, f) => semua(`SELECT r.tarikh, p.no_maktab, p.nama AS pelajar, r.tingkatan, h.nama AS homeroom, r.kelas,
        ${RINGKAS[jenis]} AS butiran, ${jenis === 'merit' ? 'r.tahap_snap' : 'NULL'} AS tahap, r.jumlah_mata AS mata, r.catatan, r.pelapor_nama AS pelapor
      FROM ${JADUAL[jenis]} r JOIN pelajar p ON p.id = r.pelajar_id LEFT JOIN homeroom h ON h.id = r.homeroom_id
      WHERE r.sesi_id = ?1 AND r.dipadam_pada IS NULL AND (?2 IS NULL OR r.tarikh >= ?2) AND (?3 IS NULL OR r.tarikh <= ?3)
        AND (?4 IS NULL OR r.tingkatan = ?4) AND (?5 IS NULL OR r.homeroom_id = ?5)
      ORDER BY r.tarikh DESC, r.dicipta_pada DESC LIMIT ${HAD_EXPORT}`, sesiId, f.dari, f.hingga, f.tingkatan, f.homeroom),

    // ---- log audit (F-19) ----
    senaraiAudit: (f, had, lepas) => semua(`SELECT id, masa, pengguna_emel, tindakan, sasaran_jenis, sasaran_id, butiran FROM log_audit
      WHERE (?1 IS NULL OR pengguna_emel = ?1) AND (?2 IS NULL OR tindakan = ?2) AND (?3 IS NULL OR masa >= ?3) AND (?4 IS NULL OR masa < ?4)
      ORDER BY masa DESC, id DESC LIMIT ?5 OFFSET ?6`, f.emel, f.tindakan, f.dari, f.hingga, had, lepas),
    emelPengguna: () => semua('SELECT emel FROM pengguna ORDER BY emel'),
  };
}
