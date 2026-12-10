// Pembantu log audit (F-19). Butiran: JSON ringkas, maksimum 1,000 aksara; tiada token, kandungan gambar atau nama pelajar penuh.
export function butiran(obj) {
  if (obj === null || obj === undefined) return null;
  const s = JSON.stringify(obj);
  return s.length <= 1000 ? s : JSON.stringify({ dipotong: true });
}

// Bina baris audit. `pelaku` = pengguna yang melakukan tindakan (boleh null untuk log masuk gagal).
export function auditBaru(c, pelaku, tindakan, { jenis = null, id = null, emel = null, detail = null } = {}) {
  return {
    masa: new Date(c.now).toISOString(),
    pengguna_id: pelaku?.id ?? null,
    pengguna_emel: (pelaku?.emel ?? emel ?? null)?.slice(0, 120) ?? null,
    tindakan, sasaran_jenis: jenis, sasaran_id: id === null || id === undefined ? null : String(id),
    butiran: butiran(detail),
  };
}
