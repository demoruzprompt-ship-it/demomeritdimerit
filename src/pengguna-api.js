// API Urus Pengguna (S-13, F-02): hanya Admin (R-01). Semua tindakan tulis dicatat dalam log audit dalam batch yang sama.
import { json } from './lib/http.js';
import { perlu } from './lib/auth.js';
import { ROLE } from './lib/peranan.js';
import { auditBaru } from './lib/audit.js';
import { sahEmel, sahNama, sahRole, sahAktif, sahHariSesi, sahIdInt } from './lib/sahih.js';

const awam = (p) => ({ id: p.id, emel: p.emel, nama: p.nama, role: p.role, aktif: p.aktif, hari_sesi: p.hari_sesi ?? null,
  dicipta_pada: p.dicipta_pada, log_masuk_terakhir: p.log_masuk_terakhir ?? null, sesi_aktif: p.sesi_aktif ?? 0 });

async function bacaBadan(req) {
  if (!(req.headers.get('content-type') || '').includes('application/json')) return { res: json({ ralat: 'JSON sahaja' }, 415) };
  try {
    const b = await req.json();
    return b && typeof b === 'object' && !Array.isArray(b) ? { b } : { res: json({ ralat: 'JSON tidak sah' }, 400) };
  } catch { return { res: json({ ralat: 'JSON tidak sah' }, 400) }; }
}

// Memulangkan Response atau null jika laluan bukan milik modul ini.
export async function penggunaApi(c) {
  const { req, url, repo, now } = c;
  const p = url.pathname;
  const m = p.match(/^\/api\/pengguna(?:\/([^/]+)(\/log-keluar)?)?$/);
  if (!m) return null;
  const [, idMentah, logKeluar] = m;

  const a = await perlu(c, [ROLE.ADMIN]);
  if (a.res) return a.res;
  const admin = a.pengguna;
  const masa = new Date(now).toISOString();

  // GET /api/pengguna
  if (!idMentah && req.method === 'GET') return json({ senarai: (await repo.senaraiPengguna(masa)).map(awam) });

  // POST /api/pengguna: tambah pengguna
  if (!idMentah && req.method === 'POST') {
    const { b, res } = await bacaBadan(req); if (res) return res;
    const emel = sahEmel(b.emel), nama = sahNama(b.nama), role = sahRole(b.role ?? ROLE.PEMERHATI);
    const hari = b.hari_sesi === undefined ? { nilai: null } : sahHariSesi(b.hari_sesi);
    const salah = [emel, nama, role, hari].find((x) => x.ralat);
    if (salah) return json({ ralat: salah.ralat }, 400);
    if (await repo.penggunaDariEmel(emel.nilai)) return json({ ralat: 'emel-wujud' }, 409);
    let baru;
    try {
      baru = await repo.ciptaPengguna({ emel: emel.nilai, nama: nama.nilai, role: role.nilai, hari_sesi: hari.nilai, dicipta_oleh: admin.id }, masa,
        auditBaru(c, admin, 'PENGGUNA_UBAH', { jenis: 'pengguna', detail: { jenis: 'cipta', emel: emel.nilai, role: role.nilai } }));
    } catch { return json({ ralat: 'emel-wujud' }, 409); } // perlumbaan: dua Admin menambah emel sama serentak
    return json({ pengguna: awam(baru) }, 201);
  }

  // Laluan dengan ID
  if (!idMentah) return json({ ralat: 'kaedah-tidak-dibenarkan' }, 405);
  const id = sahIdInt(idMentah);
  if (id.ralat) return json({ ralat: 'tidak-dijumpai' }, 404);
  const sasaran = await repo.penggunaDariId(id.nilai);
  if (!sasaran) return json({ ralat: 'tidak-dijumpai' }, 404);

  // POST /api/pengguna/:id/log-keluar: padam semua sesi pengguna itu
  if (logKeluar) {
    if (req.method !== 'POST') return json({ ralat: 'kaedah-tidak-dibenarkan' }, 405);
    await repo.padamSemuaSesi(sasaran.id, auditBaru(c, admin, 'PENGGUNA_UBAH', { jenis: 'pengguna', id: sasaran.id, detail: { jenis: 'log-keluar-semua' } }));
    return json({ ok: true });
  }

  // PUT /api/pengguna/:id: ubah nama, role, aktif, hari sesi (emel tidak boleh diubah)
  if (req.method === 'PUT') {
    const { b, res } = await bacaBadan(req); if (res) return res;
    const nilai = {};
    for (const [kunci, sah] of [['nama', sahNama], ['role', sahRole], ['aktif', sahAktif], ['hari_sesi', sahHariSesi]]) {
      if (b[kunci] === undefined) continue;
      const r = sah(b[kunci]);
      if (r.ralat) return json({ ralat: r.ralat }, 400);
      if (r.nilai !== sasaran[kunci]) nilai[kunci] = r.nilai;
    }
    if (!Object.keys(b).some((k) => ['nama', 'role', 'aktif', 'hari_sesi'].includes(k))) return json({ ralat: 'tiada-perubahan' }, 400);
    if (!Object.keys(nilai).length) return json({ pengguna: awam(sasaran) }); // tiada beza: tiada tindakan, tiada audit
    // Admin aktif terakhir tidak boleh dinyahaktifkan atau diturunkan role.
    const hilangAdmin = sasaran.role === ROLE.ADMIN && sasaran.aktif === 1 && (nilai.role !== undefined && nilai.role !== ROLE.ADMIN || nilai.aktif === 0);
    if (hilangAdmin && (await repo.bilAdminAktif()) <= 1) return json({ ralat: 'admin-terakhir' }, 409);
    const dari = {}; for (const k of Object.keys(nilai)) dari[k] = sasaran[k];
    const baru = await repo.kemaskiniPengguna(sasaran.id, nilai,
      auditBaru(c, admin, 'PENGGUNA_UBAH', { jenis: 'pengguna', id: sasaran.id, detail: { jenis: 'ubah', emel: sasaran.emel, dari, ke: nilai } }));
    return json({ pengguna: awam(baru) });
  }

  return json({ ralat: 'kaedah-tidak-dibenarkan' }, 405);
}
