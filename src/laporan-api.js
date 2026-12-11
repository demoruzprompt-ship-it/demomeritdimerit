// API Fasa 5 dan 6 (bacaan): profil (S-06), analisis (S-07), homeroom (S-08), export CSV, log audit (S-15).
import { json, ralat, tidakDijumpai, kaedahSalah } from './lib/http.js';
import { perlu } from './lib/auth.js';
import { ROLE } from './lib/peranan.js';
import { auditBaru } from './lib/audit.js';
import { hariIni } from './lib/tarikh.js';
import { sahTarikh, sahTingkatan, sahIdInt } from './lib/sahih.js';
import { csv } from '../public/csv.js';

const idDari = (s) => { const r = sahIdInt(s); return r.ralat ? null : r.nilai; };
const tarikhQ = (q, k) => sahTarikh(q.get(k)).nilai ?? null;

// Sesi yang diminta (?sesi=ID) atau sesi aktif.
async function sesiDiminta(repo, q) {
  const id = idDari(q.get('sesi'));
  return id ? repo.sesiDariId(id) : repo.sesiAktif();
}
// Tempoh lalai: awal bulan ini hingga hari ini.
function tempoh(q, now) {
  const hari = hariIni(now);
  return { dari: tarikhQ(q, 'dari') ?? hari.slice(0, 8) + '01', hingga: tarikhQ(q, 'hingga') ?? hari };
}
const fail = (nama, isi) => new Response(isi, { headers: {
  'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${nama}"`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

export async function laporanApi(c) {
  const { req, url, repo, now } = c;
  const p = url.pathname;
  const q = url.searchParams;
  let m;
  const profil = p.match(/^\/api\/pelajar\/([^/]+)\/profil$/);
  const dikenali = profil || p === '/api/analisis/kesalahan' || p === '/api/analisis/rekod' || p === '/api/ringkasan/homeroom' ||
    /^\/api\/export\/(rekod|analisis|homeroom)$/.test(p) || p === '/api/audit';
  if (!dikenali) return null;

  const a = await perlu(c, p === '/api/audit' ? [ROLE.ADMIN] : null);
  if (a.res) return a.res;
  if (req.method !== 'GET') return kaedahSalah();

  if (profil) {
    const id = idDari(profil[1]);
    const aktif = await repo.sesiAktif();
    const pelajar = id && (await repo.pelajarDariId(id, aktif?.id ?? 0));
    if (!pelajar) return tidakDijumpai();
    const semua = q.get('skop') === 'semua';
    const sesiId = semua ? null : aktif?.id ?? 0;
    const [demerit, merit, sejarah] = await Promise.all([
      repo.jumlahPelajar('demerit', id, sesiId), repo.jumlahPelajar('merit', id, sesiId), repo.sejarahPelajar(id, sesiId)]);
    return json({ pelajar, sesi: aktif, skop: semua ? 'semua' : 'sesi', demerit, merit, bersih: merit.mata - demerit.mata, sejarah });
  }

  if (p === '/api/audit') {
    const dari = tarikhQ(q, 'dari'), hingga = tarikhQ(q, 'hingga');
    // Tarikh penapis ialah tarikh Malaysia; masa disimpan dalam UTC.
    const utc = (t, tambahHari) => new Date(Date.parse(t + 'T00:00:00+08:00') + tambahHari * 864e5).toISOString();
    const lepas = Math.min(Math.max(Number.parseInt(q.get('lepas'), 10) || 0, 0), 100000);
    const senarai = await repo.senaraiAudit({
      emel: (q.get('emel') || '').slice(0, 120) || null, tindakan: (q.get('tindakan') || '').slice(0, 40) || null,
      dari: dari && utc(dari, 0), hingga: hingga && utc(hingga, 1),
    }, 51, lepas);
    return json({ senarai: senarai.slice(0, 50), ada_lagi: senarai.length > 50, pengguna: (await repo.emelPengguna()).map((x) => x.emel) });
  }

  const sesi = await sesiDiminta(repo, q);
  const tingkatan = sahTingkatan(q.get('tingkatan')).nilai ?? null;
  const t = tempoh(q, now);

  if (p === '/api/analisis/kesalahan') {
    const senarai = sesi ? await repo.analisisKesalahan(sesi.id, t.dari, t.hingga, tingkatan) : [];
    return json({ sesi, ...t, senarai, jumlah_kejadian: senarai.reduce((s, x) => s + x.bilangan, 0) });
  }
  if (p === '/api/analisis/rekod') {
    const kid = idDari(q.get('kesalahan'));
    if (!kid) return ralat('kesalahan-tidak-sah');
    return json({ senarai: sesi ? await repo.rekodKesalahan(sesi.id, kid, t.dari, t.hingga, tingkatan) : [] });
  }
  if (p === '/api/ringkasan/homeroom') {
    return json({ sesi, ...t, senarai: sesi ? await repo.ringkasanHomeroom(sesi.id, t.dari, t.hingga, tingkatan) : [] });
  }

  // ---- export CSV ----
  m = p.match(/^\/api\/export\/(rekod|analisis|homeroom)$/);
  if (!sesi) return ralat('tiada-sesi-aktif', 409);
  const jenis = m[1];
  let nama, isi;
  if (jenis === 'rekod') {
    const j = q.get('jenis') === 'merit' ? 'merit' : 'demerit';
    const baris = await repo.exportRekod(j, sesi.id, { dari: tarikhQ(q, 'dari'), hingga: tarikhQ(q, 'hingga'), tingkatan, homeroom: idDari(q.get('homeroom')) });
    nama = `rekod-${j}.csv`;
    isi = csv([['tarikh', 'Tarikh'], ['no_maktab', 'No Maktab'], ['pelajar', 'Nama'], ['tingkatan', 'Tingkatan'], ['homeroom', 'Homeroom'], ['kelas', 'Kelas'],
      ['butiran', j === 'merit' ? 'Aktiviti' : 'Kesalahan'], ...(j === 'merit' ? [['tahap', 'Tahap']] : []), ['mata', 'Mata'], ['catatan', 'Catatan'], ['pelapor', 'Pelapor']], baris);
  } else if (jenis === 'analisis') {
    nama = `analisis-${t.dari}-${t.hingga}.csv`;
    isi = csv([['nama', 'Kesalahan'], ['kategori', 'Kategori'], ['bilangan', 'Bilangan'], ['jumlah_mata', 'Jumlah Mata'], ['bil_pelajar', 'Bilangan Pelajar']],
      await repo.analisisKesalahan(sesi.id, t.dari, t.hingga, tingkatan));
  } else {
    nama = `homeroom-${t.dari}-${t.hingga}.csv`;
    isi = csv([['tingkatan', 'Tingkatan'], ['nama', 'Homeroom'], ['bil_pelajar', 'Bilangan Pelajar'], ['merit', 'Mata Merit'], ['demerit', 'Mata Demerit']],
      await repo.ringkasanHomeroom(sesi.id, t.dari, t.hingga, tingkatan));
  }
  try { await repo.catatAudit(auditBaru(c, a.pengguna, 'EXPORT', { jenis: 'export', detail: { jenis } })); } catch (e) { console.error('audit gagal', e?.message); }
  return fail(nama, isi);
}
