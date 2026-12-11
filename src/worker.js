// Worker: API, log masuk Google dan penghantaran fail statik.
// Fail statik (public/) dihidangkan oleh Workers static assets; Worker hanya dijalankan untuk laluan dalam
// `run_worker_first` (wrangler.toml). Vars: GOOGLE_CLIENT_ID, ADMIN_EMELS (dipisah koma), pilihan SITE_URL.
// Rahsia: GOOGLE_CLIENT_SECRET (Secret Cloudflare) hanya digunakan untuk sambungan Drive (Fasa 4).
// Jadual pangkalan data dicipta sendiri pada permintaan pertama (src/skema.js): tiada SQL perlu dijalankan.

import { sahkanIdToken } from './lib/google.js';
import { tokenBaru, hashToken, bacaKuki, kukiSesi, kukiPadam, hariSesi } from './lib/sesi.js';
import { repoD1 } from './repo.js';
import { json } from './lib/http.js';
import { perlu, asalSah, tolakAsal } from './lib/auth.js';
import { ROLE, adminEmel } from './lib/peranan.js';
import { auditBaru } from './lib/audit.js';
import { HAD_AUTH, TETINGKAP_MS } from './lib/had.js';
import { penggunaApi } from './pengguna-api.js';
import { pelajarApi } from './pelajar-api.js';
import { rekodApi } from './rekod-api.js';
import { driveApi, statusDrive } from './drive-api.js';
import { laporanApi } from './laporan-api.js';
import { urusApi } from './urus-api.js';
import { halamanPrivasi } from './privasi.js';
import { tambahBulan, hariIni } from './lib/tarikh.js';
import { pastikanSkema, LANGKAH } from './skema.js';
import { SEED_KESALAHAN, SEED_MERIT } from './seed.js';


// Audit tidak boleh menggagalkan log masuk: ralat audit dilog dan diabaikan.
async function catat(repo, a) { try { await repo.catatAudit(a); } catch (e) { console.error('audit gagal', e?.message); } }

const profil = (p) => ({ pengguna: { emel: p.emel, nama: p.nama, role: p.role } });

// Semakan Setup (S-14): bacaan sahaja. status: ok | amaran | ralat | menunggu (ciri fasa kemudian)
function semakanSetup(env, s, drive, backup, now) {
  const k = [];
  k.push({ id: 'skema', label: 'Skema pangkalan data', status: s.skema_versi === LANGKAH.length ? 'ok' : 'ralat', nota: `versi ${s.skema_versi} daripada ${LANGKAH.length}` });
  k.push({ id: 'kesalahan', label: 'Senarai kesalahan (seed)', status: s.bil_kesalahan >= SEED_KESALAHAN.length ? 'ok' : 'ralat', nota: `${s.bil_kesalahan} jenis (seed: ${SEED_KESALAHAN.length})` });
  k.push({ id: 'merit', label: 'Tahap merit (seed)', status: s.bil_merit >= SEED_MERIT.length ? 'ok' : 'ralat', nota: `${s.bil_merit} tahap (seed: ${SEED_MERIT.length})` });
  k.push({ id: 'admin', label: 'Admin aktif', status: s.bil_admin_aktif >= 1 ? 'ok' : 'ralat', nota: `${s.bil_admin_aktif} Admin aktif` });
  k.push({ id: 'oauth', label: 'Log masuk Google (Client ID)', status: env.GOOGLE_CLIENT_ID ? 'ok' : 'ralat', nota: env.GOOGLE_CLIENT_ID ? 'Client ID ditetapkan' : 'GOOGLE_CLIENT_ID belum diisi' });
  k.push({ id: 'drive', label: 'Google Drive', status: drive.bersambung && drive.rahsia_ada ? 'ok' : 'amaran',
    nota: !drive.rahsia_ada ? 'Secret GOOGLE_CLIENT_SECRET belum diisi di Cloudflare' : drive.bersambung ? `Bersambung: ${drive.emel || 'akaun Google'}` : 'Belum disambung' });
  const lama = !backup || now - Date.parse(backup) > 35 * 864e5;
  k.push({ id: 'backup', label: 'Backup terakhir', status: lama ? 'amaran' : 'ok', nota: backup ? `${hariIni(Date.parse(backup)).split('-').reverse().join('/')}${lama ? ' (lebih sebulan)' : ''}` : 'Belum pernah dibuat' });
  return { nama_sistem: s.nama_sistem, skema: { versi: s.skema_versi, dijangka: LANGKAH.length }, semakan: k, hijau: !k.some((x) => x.status === 'ralat') };
}

// `opts` = { repo, fetch, now } supaya ujian boleh menyuntik versi palsu.
export async function handle(req, env, opts = {}) {
  const now = opts.now ?? Date.now();
  const fetchFn = opts.fetch || fetch;
  const repo = opts.repo || repoD1(env.DB);
  const url = new URL(req.url);
  const p = url.pathname;
  // Dibalut supaya c.fetch() tidak memanggil fetch global dengan `this` = c (runtime Workers: "Illegal invocation").
  const c = { req, env, url, repo, now, fetch: (u, init) => fetchFn(u, init) };

  if (p === '/api/konfig' && req.method === 'GET') return json({ googleClientId: env.GOOGLE_CLIENT_ID || '' });

  if (p === '/auth/google' && req.method === 'POST') {
    if (!asalSah(c)) return tolakAsal();
    if (!(req.headers.get('content-type') || '').includes('application/json')) return json({ ralat: 'JSON sahaja' }, 415);
    const ip = req.headers.get('cf-connecting-ip') || 'tidak-diketahui';
    const bil = await repo.tambahKaunter('auth:' + (await hashToken(ip)).slice(0, 16), Math.floor(now / TETINGKAP_MS));
    if (bil > HAD_AUTH) return json({ ralat: 'terlalu-banyak' }, 429, { 'retry-after': '600' });
    let b; try { b = await req.json(); } catch { return json({ ralat: 'JSON tidak sah' }, 400); }
    let siapa;
    try { siapa = await sahkanIdToken(b?.credential, env, fetchFn, now); } catch { return json({ ralat: 'google-gagal' }, 502); }
    if (!siapa) return json({ ralat: 'token-tidak-sah' }, 401);
    const masa = new Date(now).toISOString();
    let pengguna = await repo.penggunaDariEmel(siapa.emel);
    // Admin pertama: emel dalam ADMIN_EMELS dicipta sebagai ADMIN pada log masuk pertama (tidak mengubah baris yang sudah wujud).
    if (!pengguna && adminEmel(env, siapa.emel)) {
      pengguna = await repo.ciptaPengguna({ emel: siapa.emel, nama: siapa.nama || siapa.emel.split('@')[0], role: ROLE.ADMIN }, masa,
        auditBaru(c, null, 'PENGGUNA_UBAH', { jenis: 'pengguna', emel: siapa.emel, detail: { jenis: 'admin-pertama', emel: siapa.emel } }));
    }
    // Mesej sama untuk emel tidak berdaftar dan dinyahaktifkan (tidak mendedahkan siapa yang pernah didaftarkan).
    if (!pengguna || !pengguna.aktif) {
      await catat(repo, auditBaru(c, pengguna, 'LOG_MASUK_DITOLAK', { emel: siapa.emel, jenis: 'pengguna', id: pengguna?.id, detail: { sebab: pengguna ? 'dinyahaktifkan' : 'tidak-berdaftar' } }));
      return json({ ralat: 'tidak-berdaftar' }, 403);
    }
    const hari = hariSesi(pengguna, await repo.nilaiTetapan('hari_sesi_lalai'));
    const token = tokenBaru();
    await repo.mulaSesi({ hash: await hashToken(token), pengguna_id: pengguna.id, dicipta: masa, tamat: new Date(now + hari * 864e5).toISOString() });
    await catat(repo, auditBaru(c, pengguna, 'LOG_MASUK', { jenis: 'pengguna', id: pengguna.id }));
    // Pembersihan berkala: sesi tamat, kaunter lama dan log audit lebih 24 bulan. Kegagalan tidak menyekat log masuk.
    try { await repo.bersihkan(masa, Math.floor(now / TETINGKAP_MS) - 1, tambahBulan(masa.slice(0, 10), -24)); } catch (e) { console.error('pembersihan gagal', e?.message); }
    return json(profil(pengguna), 200, { 'set-cookie': kukiSesi(token, hari) });
  }

  if (p === '/auth/keluar' && req.method === 'POST') {
    if (!asalSah(c)) return tolakAsal();
    const token = bacaKuki(req);
    if (token) await repo.padamSesi(await hashToken(token));
    return json({ ok: true }, 200, { 'set-cookie': kukiPadam() });
  }

  // Log keluar semua peranti: padam semua sesi pengguna ini (termasuk peranti semasa).
  if (p === '/auth/keluar-semua' && req.method === 'POST') {
    const a = await perlu(c);
    if (a.res) return a.res;
    await repo.padamSemuaSesi(a.pengguna.id, auditBaru(c, a.pengguna, 'PENGGUNA_UBAH', { jenis: 'pengguna', id: a.pengguna.id, detail: { jenis: 'log-keluar-semua', sendiri: true } }));
    return json({ ok: true }, 200, { 'set-cookie': kukiPadam() });
  }

  if (p === '/api/saya' && req.method === 'GET') {
    const a = await perlu(c);
    return a.res || json(profil(a.pengguna));
  }

  if (p === '/api/pengguna' || p.startsWith('/api/pengguna/')) {
    const r = await penggunaApi(c);
    if (r) return r;
  }

  if (p.startsWith('/api/') || p.startsWith('/auth/drive/')) {
    for (const modul of [urusApi, laporanApi, pelajarApi, rekodApi, driveApi]) {
      const r = await modul(c);
      if (r) return r;
    }
  }

  if (p === '/api/setup/status' && req.method === 'GET') {
    const a = await perlu(c, [ROLE.ADMIN]);
    if (a.res) return a.res;
    return json(semakanSetup(env, await repo.statusSetup(), await statusDrive(c), await repo.nilaiTetapan('backup_terakhir'), now));
  }

  // Laluan /api dan /auth yang tidak dikenali: 401 tanpa sesi, 404 dengan sesi.
  if (p.startsWith('/api/') || p.startsWith('/auth/')) {
    const a = await perlu(c);
    return a.res || json({ ralat: 'tidak-dijumpai' }, 404);
  }

  if (p === '/privasi' && req.method === 'GET') return halamanPrivasi(c);

  if (env.ASSETS) return env.ASSETS.fetch(req);
  return json({ ralat: 'tidak-dijumpai' }, 404);
}

export default {
  async fetch(req, env) {
    // Cipta atau naik taraf jadual jika perlu. Pada deploy pertama mungkin perlukan dua permintaan (had 50 pertanyaan percuma).
    const sedia = await pastikanSkema(env.DB);
    const url = new URL(req.url);
    if (!sedia && (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/'))) {
      return json({ ralat: 'sedang-disediakan' }, 503, { 'retry-after': '2' });
    }
    return handle(req, env);
  },
};
