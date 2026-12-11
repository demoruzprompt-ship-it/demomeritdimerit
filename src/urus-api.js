// API Fasa 6 (Admin sahaja): naik tingkatan, tetapan, backup (F-21) dan padam kekal (F-22).
import { json, ralat, tidakDijumpai, kaedahSalah, bacaBadan } from './lib/http.js';
import { perlu } from './lib/auth.js';
import { ROLE } from './lib/peranan.js';
import { auditBaru } from './lib/audit.js';
import { hariIni, tambahBulan } from './lib/tarikh.js';
import { sahIdInt, sahInt, sahEmel } from './lib/sahih.js';
import { storan, RalatDrive } from './lib/drive.js';
import { JADUAL_BACKUP, HAD_FAIL_KEKAL } from './repo-urus.js';

export const SIMPAN_BACKUP = 12;
const MAKS_FAIL_BACKUP = 5 * 1024 * 1024;
const idDari = (s) => { const r = sahIdInt(s); return r.ralat ? null : r.nilai; };

const ralatDrive = (e) => {
  if (!(e instanceof RalatDrive)) throw e;
  return ralat(e.kod, e.kod === 'drive-gagal' ? 502 : 409);
};

async function bacaTetapan(repo) {
  const [emel, bulan, backup] = await Promise.all(['emel_hubungan', 'tempoh_simpan_bulan', 'backup_terakhir'].map((k) => repo.nilaiTetapan(k)));
  return { emel_hubungan: emel || '', tempoh_simpan_bulan: Number(bulan) || 12, backup_terakhir: backup };
}

export async function urusApi(c) {
  const { req, url, repo, now } = c;
  const p = url.pathname;
  const kaedah = req.method;
  const naik = p.match(/^\/api\/sesi\/([^/]+)\/(naik-tingkatan|tanpa-penempatan)$/);
  const kekal = p.match(/^\/api\/pelajar\/([^/]+)\/kekal$/);
  const jadual = p.match(/^\/api\/backup\/jadual\/([a-z_]+)$/);
  if (!(naik || kekal || jadual || p === '/api/kekal' || p === '/api/tetapan' || p === '/api/export/penuh' || p === '/api/backup/drive' || p === '/api/backup/drive/selesai')) return null;

  const a = await perlu(c, [ROLE.ADMIN]);
  if (a.res) return a.res;
  const masa = new Date(now).toISOString();
  const hari = hariIni(now);

  // ---------------- naik tingkatan ----------------
  if (naik) {
    const id = idDari(naik[1]);
    const sesi = id && (await repo.sesiDariId(id));
    if (!sesi) return tidakDijumpai();
    if (naik[2] === 'tanpa-penempatan') {
      if (kaedah !== 'GET') return kaedahSalah();
      return json({ sesi, senarai: await repo.tanpaPenempatan(sesi.id) });
    }
    if (kaedah !== 'POST') return kaedahSalah();
    if (sesi.status !== 'RANCANG') return ralat('sesi-bukan-rancang', 409);
    const lama = await repo.sesiAktif();
    if (!lama) return ralat('tiada-sesi-aktif', 409);
    const kira = await repo.kiraNaik(lama.id);
    await repo.naikTingkatan(lama.id, sesi.id, hari, masa,
      auditBaru(c, a.pengguna, 'SESI_NAIK_TINGKATAN', { jenis: 'sesi', id: sesi.id, detail: { dari: lama.nama, ke: sesi.nama, ...kira } }));
    return json({ naik: kira.naik, tamat: kira.tamat });
  }

  // ---------------- tetapan ----------------
  if (p === '/api/tetapan') {
    if (kaedah === 'GET') return json(await bacaTetapan(repo));
    if (kaedah !== 'PUT') return kaedahSalah();
    const { b, res } = await bacaBadan(req); if (res) return res;
    const nilai = {};
    if (b.emel_hubungan !== undefined) {
      if (b.emel_hubungan === '') nilai.emel_hubungan = '';
      else { const r = sahEmel(b.emel_hubungan); if (r.ralat) return ralat(r.ralat); nilai.emel_hubungan = r.nilai; }
    }
    if (b.tempoh_simpan_bulan !== undefined) {
      const r = sahInt(b.tempoh_simpan_bulan, 'tempoh-tidak-sah', 1, 120);
      if (r.ralat) return ralat(r.ralat);
      nilai.tempoh_simpan_bulan = String(r.nilai);
    }
    if (Object.keys(nilai).length) await repo.tetapkanTetapan(nilai, auditBaru(c, a.pengguna, 'TETAPAN_UBAH', { jenis: 'tetapan', detail: nilai }));
    return json(await bacaTetapan(repo));
  }

  // ---------------- backup ----------------
  if (p === '/api/export/penuh') {
    if (kaedah !== 'GET') return kaedahSalah();
    await repo.catatAudit(auditBaru(c, a.pengguna, 'EXPORT', { jenis: 'export', detail: { jenis: 'penuh' } }));
    return json({ jadual: JADUAL_BACKUP });
  }
  if (jadual) {
    if (kaedah !== 'GET') return kaedahSalah();
    if (!JADUAL_BACKUP.includes(jadual[1])) return tidakDijumpai();
    const lepas = Math.max(Number.parseInt(url.searchParams.get('lepas'), 10) || 0, 0);
    return json(await repo.halamanJadual(jadual[1], lepas));
  }
  if (p === '/api/backup/drive') {
    if (kaedah !== 'POST') return kaedahSalah();
    const nama = url.searchParams.get('nama') || '';
    const m = nama.match(/^([a-z_]+?)(-\d{1,3})?\.csv$/);
    if (!m || !JADUAL_BACKUP.includes(m[1])) return ralat('nama-tidak-sah');
    if (Number(req.headers.get('content-length')) > MAKS_FAIL_BACKUP) return ralat('fail-terlalu-besar', 413);
    const bait = new Uint8Array(await req.arrayBuffer());
    if (bait.length > MAKS_FAIL_BACKUP) return ralat('fail-terlalu-besar', 413);
    try { await storan.backup(c, hari, nama, bait); } catch (e) { return ralatDrive(e); }
    return json({ ok: true }, 201);
  }
  if (p === '/api/backup/drive/selesai') {
    if (kaedah !== 'POST') return kaedahSalah();
    try { await storan.kemasBackup(c, SIMPAN_BACKUP); } catch (e) { return ralatDrive(e); }
    await repo.tetapkanTetapan({ backup_terakhir: masa }, auditBaru(c, a.pengguna, 'BACKUP', { jenis: 'tetapan', detail: { folder: hari } }));
    return json({ ok: true, tarikh: hari });
  }

  // ---------------- padam kekal ----------------
  const { tempoh_simpan_bulan: bulan } = await bacaTetapan(repo);
  const sebelum = tambahBulan(hari, -bulan);
  if (p === '/api/kekal') {
    if (kaedah !== 'GET') return kaedahSalah();
    return json({ tempoh_simpan_bulan: bulan, sebelum, senarai: await repo.calonKekal(sebelum) });
  }
  if (kaedah !== 'DELETE') return kaedahSalah();
  const id = idDari(kekal[1]);
  const pelajar = id && (await repo.pelajarDariId(id, 0));
  if (!pelajar) return tidakDijumpai();
  if (pelajar.status === 'AKTIF' || !pelajar.tarikh_keluar || pelajar.tarikh_keluar > sebelum) return ralat('belum-layak-dipadam', 409);
  const { b, res } = await bacaBadan(req); if (res) return res;
  if (b.sahkan !== 'PADAM') return ralat('pengesahan-salah');

  // Fail Drive dipadam dahulu, berkelompok. Pangkalan data hanya dipadam selepas semua fail hilang.
  const gambar = await repo.gambarPelajar(id);
  const kelompok = gambar.slice(0, HAD_FAIL_KEKAL);
  const hilang = [];
  try {
    for (const g of kelompok) {
      try { await storan.padam(c, g.drive_file_id); }
      catch (e) { if (e.status !== 404) throw e; }
      hilang.push(g.id);
    }
  } catch (e) {
    if (hilang.length) await repo.padamBarisGambar(hilang);
    return ralatDrive(e);
  }
  if (hilang.length) await repo.padamBarisGambar(hilang);
  if (gambar.length > kelompok.length) return json({ selesai: false, fail_dipadam: hilang.length });
  // Audit hanya bilangan, tanpa nama atau No Maktab.
  await repo.padamKekal(id, auditBaru(c, a.pengguna, 'PADAM_KEKAL', { jenis: 'pelajar', detail: { pelajar: 1, fail: hilang.length } }));
  return json({ selesai: true, fail_dipadam: hilang.length });
}
