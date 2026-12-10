// API Fasa 4: sambungan Google Drive (Admin) dan gambar bukti (proksi; pautan Drive tidak pernah didedahkan).
import { json, ralat, tidakDijumpai, kaedahSalah } from './lib/http.js';
import { perlu } from './lib/auth.js';
import { ROLE } from './lib/peranan.js';
import { auditBaru } from './lib/audit.js';
import { sahUuid } from './lib/sahih.js';
import { tokenBaru, hashToken } from './lib/sesi.js';
import { sulitkan, nyahsulit } from './lib/sulit.js';
import { TETINGKAP_MS } from './lib/had.js';
import { storan, RalatDrive, SKOP_DRIVE, NAMA_FOLDER, alamatBalik, urlKebenaran, tukarKod, batalkanToken, ciptaFolder, folderWujud } from './lib/drive.js';
import { MAKS_GAMBAR } from './repo-gambar.js';

const ADMIN = [ROLE.ADMIN];
const BOLEH_MUAT = [ROLE.ADMIN, ROLE.KEYIN_PADAM, ROLE.KEYIN];
export const MAKS_BAIT = 1572864; // 1.5 MB (sama dengan CHECK pada jadual gambar)
export const HAD_MUAT = 30;       // gambar setiap pengguna setiap 10 minit
const SAMBUNGAN = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// Jenis ditentukan daripada bait awal fail, bukan daripada header yang dihantar client.
export function jenisGambar(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((x, i) => b[i] === x)) return 'image/png';
  const teks = (a, z) => String.fromCharCode(...b.subarray(a, z));
  if (teks(0, 4) === 'RIFF' && teks(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

const ralatDrive = (e) => {
  if (!(e instanceof RalatDrive)) throw e;
  return ralat(e.kod, e.kod === 'drive-gagal' ? 502 : 409);
};
const alih = (c, hasil) => new Response(null, { status: 302, headers: { location: `/?drive=${hasil}#/drive`, 'cache-control': 'no-store' } });

export async function statusDrive(c) {
  const [enc, emel, ok] = await Promise.all(['drive_refresh_token_enc', 'drive_emel', 'drive_terakhir_ok'].map((k) => c.repo.nilaiTetapan(k)));
  return { rahsia_ada: Boolean(c.env.GOOGLE_CLIENT_SECRET), bersambung: Boolean(enc), emel: enc ? emel : null, terakhir_ok: ok, redirect_uri: alamatBalik(c) };
}

// Emel daripada id_token. Diterima terus daripada endpoint token Google melalui TLS, jadi tandatangan tidak perlu disemak semula.
function emelDariIdToken(t) {
  try {
    const b = String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return String(JSON.parse(atob(b)).email || '').slice(0, 120) || null;
  } catch { return null; }
}

async function callback(c, pengguna) {
  const q = c.url.searchParams;
  const masa = new Date(c.now).toISOString();
  const state = q.get('state') || '';
  if (!state || !(await c.repo.gunaState(await hashToken(state), pengguna.id, masa))) return alih(c, 'state');
  if (q.get('error') || !q.get('code')) return alih(c, 'batal');
  if (!c.env.GOOGLE_CLIENT_SECRET) return alih(c, 'tiada-rahsia');
  try {
    const t = await tukarKod(c, q.get('code'));
    if (!String(t.scope || '').split(' ').includes(SKOP_DRIVE)) return alih(c, 'tiada-skop');
    if (!t.refresh_token || !t.access_token) return alih(c, 'gagal');
    const emel = emelDariIdToken(t.id_token);

    // Guna semula folder lama jika akaun sama dan folder masih ada; jika tidak, cipta baharu.
    const [emelLama, folderLama, backupLama] = await Promise.all(['drive_emel', 'drive_folder_id', 'drive_folder_backup'].map((k) => c.repo.nilaiTetapan(k)));
    const gunaSemula = folderLama && emelLama === emel && (await folderWujud(c, t.access_token, folderLama));
    const folder = gunaSemula ? folderLama : await ciptaFolder(c, t.access_token, NAMA_FOLDER);
    const backup = gunaSemula && backupLama && (await folderWujud(c, t.access_token, backupLama)) ? backupLama : await ciptaFolder(c, t.access_token, 'Backup', folder);
    if (!gunaSemula) await c.repo.padamFolderSesi();

    await c.repo.tetapkanTetapan({
      drive_refresh_token_enc: await sulitkan(t.refresh_token, c.env.GOOGLE_CLIENT_SECRET),
      drive_emel: emel || '', drive_folder_id: folder, drive_folder_backup: backup, drive_terakhir_ok: masa,
    }, auditBaru(c, pengguna, 'DRIVE_SAMBUNG', { jenis: 'tetapan', detail: { emel } }));
    return alih(c, 'ok');
  } catch (e) {
    if (!(e instanceof RalatDrive)) throw e;
    // 400/401 semasa tukar kod lazimnya bermaksud Client Secret salah.
    return alih(c, e.status === 400 || e.status === 401 ? 'rahsia-salah' : e.status === 403 ? 'api-tutup' : 'gagal');
  }
}

async function muatNaik(c, pengguna) {
  const { req, url, repo, now } = c;
  const jenis = url.searchParams.get('jenis');
  const rekodId = url.searchParams.get('rekod');
  if (!['demerit', 'merit'].includes(jenis) || !sahUuid(rekodId)) return tidakDijumpai();
  const rekod = await repo.rekodDariId(jenis, rekodId);
  if (!rekod || rekod.dipadam_pada) return tidakDijumpai();
  if (pengguna.role === ROLE.KEYIN && rekod.dikeyin_oleh !== pengguna.id) return ralat('tiada-kebenaran', 403);
  if (rekod.sesi_status === 'TUTUP') return ralat('sesi-ditutup', 409);

  if (Number(req.headers.get('content-length')) > MAKS_BAIT) return ralat('gambar-terlalu-besar', 413);
  const bait = new Uint8Array(await req.arrayBuffer());
  if (bait.length > MAKS_BAIT) return ralat('gambar-terlalu-besar', 413);
  const mime = jenisGambar(bait);
  if (!mime) return ralat('gambar-tidak-sah', 415);
  const bil = await repo.bilGambar(jenis, rekodId);
  if (bil.aktif >= MAKS_GAMBAR) return ralat('gambar-penuh', 409);
  if ((await repo.tambahKaunter('gambar:' + pengguna.id, Math.floor(now / TETINGKAP_MS))) > HAD_MUAT) return ralat('terlalu-banyak', 429);

  const masa = new Date(now).toISOString();
  const id = crypto.randomUUID();
  try {
    const fileId = await storan.simpan(c, {
      sesi: { id: rekod.sesi_id, nama: rekod.sesi_nama }, nama: `${jenis}_${rekodId}_${bil.semua + 1}.${SAMBUNGAN[mime]}`, mime, bait,
    });
    const masuk = await repo.tambahGambar(jenis, { id, rekod_id: rekodId, drive_file_id: fileId, mime, saiz: bait.length, dimuat_oleh: pengguna.id, masa },
      auditBaru(c, pengguna, 'GAMBAR_TAMBAH', { jenis: 'gambar', id, detail: { rekod: rekodId, saiz: bait.length } }));
    if (!masuk) {
      await storan.padam(c, fileId).catch(() => {});
      return ralat('gambar-penuh', 409);
    }
    await repo.tetapkanTetapan({ drive_terakhir_ok: masa });
    return json({ id }, 201);
  } catch (e) { return ralatDrive(e); }
}

export async function driveApi(c) {
  const { req, url, repo, now } = c;
  const p = url.pathname;
  const kaedah = req.method;
  let m;

  if (p === '/auth/drive/mula' || p === '/auth/drive/callback') {
    if (kaedah !== 'GET') return kaedahSalah();
    const a = await perlu(c, ADMIN);
    if (a.res) return a.res;
    if (p.endsWith('callback')) return callback(c, a.pengguna);
    if (!c.env.GOOGLE_CLIENT_SECRET) return alih(c, 'tiada-rahsia');
    const state = tokenBaru();
    await repo.simpanState(await hashToken(state), a.pengguna.id, new Date(now + 5 * 60000).toISOString(), new Date(now).toISOString());
    return new Response(null, { status: 302, headers: { location: urlKebenaran(c, state), 'cache-control': 'no-store' } });
  }

  if (p === '/api/drive/status' && kaedah === 'GET') {
    const a = await perlu(c, ADMIN);
    return a.res || json(await statusDrive(c));
  }
  if (p === '/api/drive/putus') {
    const a = await perlu(c, ADMIN);
    if (a.res) return a.res;
    if (kaedah !== 'POST') return kaedahSalah();
    const enc = await repo.nilaiTetapan('drive_refresh_token_enc');
    if (enc && c.env.GOOGLE_CLIENT_SECRET) {
      try { await batalkanToken(c, await nyahsulit(enc, c.env.GOOGLE_CLIENT_SECRET)); } catch { /* token tidak boleh dibaca */ }
    }
    await repo.padamTetapan(['drive_refresh_token_enc'], auditBaru(c, a.pengguna, 'DRIVE_PUTUS', { jenis: 'tetapan' }));
    return json({ ok: true });
  }

  if (p === '/api/gambar') {
    const a = await perlu(c, BOLEH_MUAT);
    if (a.res) return a.res;
    return kaedah === 'POST' ? muatNaik(c, a.pengguna) : kaedahSalah();
  }
  if ((m = p.match(/^\/api\/gambar\/([^/]+)$/))) {
    const a = await perlu(c, kaedah === 'GET' ? null : [ROLE.ADMIN, ROLE.KEYIN_PADAM]);
    if (a.res) return a.res;
    if (!['GET', 'DELETE'].includes(kaedah)) return kaedahSalah();
    const g = sahUuid(m[1]) ? await repo.gambarDariId(m[1]) : null;
    if (!g) return tidakDijumpai();
    if (kaedah === 'DELETE') {
      if (g.sesi_status === 'TUTUP') return ralat('sesi-ditutup', 409);
      await repo.padamGambar(g.id, new Date(now).toISOString(), auditBaru(c, a.pengguna, 'GAMBAR_PADAM', { jenis: 'gambar', id: g.id }));
      return json({ ok: true });
    }
    try {
      const res = await storan.baca(c, g.drive_file_id);
      return new Response(res.body, { headers: {
        'content-type': g.mime, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff',
        'content-disposition': 'inline', 'content-security-policy': "default-src 'none'",
      } });
    } catch (e) { return ralatDrive(e); }
  }
  return null;
}
