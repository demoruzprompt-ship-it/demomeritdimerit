// Ujian Fasa 0: log masuk asas, bootstrap Admin, Semakan Setup, dan pemasangan skema pada permintaan pertama.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { handle } from '../src/worker.js';
import { repoPalsu } from './repo-palsu.js';
import { _setSemula, LANGKAH } from '../src/skema.js';

const NOW = Date.parse('2026-12-09T02:00:00Z');
const B = 'https://merit.test';
const env = { GOOGLE_CLIENT_ID: 'klien.apps.googleusercontent.com', ADMIN_EMELS: 'Admin@Contoh.my, kedua@contoh.my' };

// Google tokeninfo palsu: token "baik:<emel>" sah, lain-lain ditolak
const googlePalsu = async (url) => {
  const t = decodeURIComponent(new URL(url).searchParams.get('id_token') || '');
  if (!t.startsWith('baik:')) return new Response('{}', { status: 400 });
  return Response.json({ aud: env.GOOGLE_CLIENT_ID, iss: 'https://accounts.google.com', email: t.slice(5), email_verified: 'true',
    exp: String(Math.floor(NOW / 1000) + 3600), sub: 'sub-' + t.slice(5), name: 'Nama Google' });
};
const req = (path, init = {}) => new Request(B + path, init);
const login = (repo, emel, e = env) => handle(req('/auth/google', { method: 'POST', headers: { 'content-type': 'application/json', origin: B },
  body: JSON.stringify({ credential: 'baik:' + emel }) }), e, { repo, fetch: googlePalsu, now: NOW });
const kuki = (res) => res.headers.get('set-cookie').split(';')[0];
const dengan = (repo, c, path, init = {}, now = NOW) => handle(req(path, { ...init, headers: { cookie: c, ...(init.headers || {}) } }), env, { repo, now });

test('emel dalam ADMIN_EMELS dicipta sebagai ADMIN pada log masuk pertama (huruf besar kecil diabaikan)', async () => {
  const repo = repoPalsu();
  const r = await login(repo, 'admin@contoh.my');
  assert.equal(r.status, 200);
  const b = await r.json();
  assert.equal(b.pengguna.role, 'ADMIN');
  assert.equal(b.pengguna.emel, 'admin@contoh.my');
  assert.equal(repo._pengguna.length, 1);
  assert.equal((await login(repo, 'admin@contoh.my')).status, 200);
  assert.equal(repo._pengguna.length, 1, 'log masuk kedua tidak mencipta pendua');
});

test('kuki sesi HttpOnly Secure SameSite=Lax; hanya hash disimpan; tamat 7 hari', async () => {
  const repo = repoPalsu();
  const r = await login(repo, 'admin@contoh.my');
  const sc = r.headers.get('set-cookie');
  assert.match(sc, /^md_sesi=[\w-]{40,};/);
  for (const bendera of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', `Max-Age=${7 * 86400}`]) assert.ok(sc.includes(bendera), bendera);
  const token = kuki(r).split('=')[1];
  assert.equal(repo._sesi.has(token), false, 'token sebenar tidak disimpan');
  assert.equal([...repo._sesi.keys()][0].length, 64, 'SHA-256 hex disimpan');
  assert.equal([...repo._sesi.values()][0].tamat_pada, new Date(NOW + 7 * 864e5).toISOString());
});

test('emel tidak berdaftar ditolak (403) dan tiada sesi atau pengguna dicipta', async () => {
  const repo = repoPalsu();
  const r = await login(repo, 'orang@gmail.com');
  assert.equal(r.status, 403);
  assert.equal((await r.json()).ralat, 'tidak-berdaftar');
  assert.equal(r.headers.get('set-cookie'), null);
  assert.equal(repo._sesi.size, 0);
  assert.equal(repo._pengguna.length, 0);
});

test('pengguna dinyahaktifkan ditolak dengan mesej sama seperti emel tidak berdaftar', async () => {
  const repo = repoPalsu();
  const p = await repo.ciptaPengguna({ emel: 'warden@contoh.my', nama: 'Warden', role: 'KEYIN' }, 't');
  p.aktif = 0; repo._pengguna[0].aktif = 0;
  const r = await login(repo, 'warden@contoh.my');
  assert.equal(r.status, 403);
  assert.equal((await r.json()).ralat, 'tidak-berdaftar');
  assert.equal(repo._sesi.size, 0);
});

test('pengguna berdaftar boleh masuk dengan rolenya; nama diambil daripada pangkalan data', async () => {
  const repo = repoPalsu();
  await repo.ciptaPengguna({ emel: 'warden@contoh.my', nama: 'Cikgu Warden', role: 'KEYIN' }, 't');
  const b = await (await login(repo, 'warden@contoh.my')).json();
  assert.deepEqual(b.pengguna, { emel: 'warden@contoh.my', nama: 'Cikgu Warden', role: 'KEYIN' });
});

test('token Google tidak sah (401), bukan JSON (415), JSON rosak (400), Google gagal (502)', async () => {
  const repo = repoPalsu();
  const hantar = (body, ct = 'application/json', f = googlePalsu) => handle(req('/auth/google', { method: 'POST', headers: { 'content-type': ct, origin: B }, body }), env, { repo, fetch: f, now: NOW });
  assert.equal((await hantar('{"credential":"palsu"}')).status, 401);
  assert.equal((await hantar('credential=baik:admin@contoh.my', 'application/x-www-form-urlencoded')).status, 415);
  assert.equal((await hantar('{rosak')).status, 400);
  assert.equal((await hantar('{"credential":"baik:a@b.my"}', 'application/json', async () => { throw new Error('rangkaian'); })).status, 502);
  assert.equal(repo._sesi.size, 0);
});

test('token Google untuk Client ID lain ditolak', async () => {
  const f = async () => Response.json({ aud: 'lain.apps.googleusercontent.com', iss: 'accounts.google.com', email: 'admin@contoh.my', email_verified: true, exp: String(NOW / 1000 + 100), sub: 'x' });
  const r = await handle(req('/auth/google', { method: 'POST', headers: { 'content-type': 'application/json', origin: B }, body: '{"credential":"x"}' }), env, { repo: repoPalsu(), fetch: f, now: NOW });
  assert.equal(r.status, 401);
});

test('/api/saya: perlu sesi; log keluar memadam sesi di server', async () => {
  const repo = repoPalsu();
  assert.equal((await handle(req('/api/saya'), env, { repo, now: NOW })).status, 401);
  const c = kuki(await login(repo, 'admin@contoh.my'));
  assert.equal((await (await dengan(repo, c, '/api/saya')).json()).pengguna.emel, 'admin@contoh.my');
  const k = await dengan(repo, c, '/auth/keluar', { method: 'POST', headers: { origin: B } });
  assert.match(k.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal(repo._sesi.size, 0);
  assert.equal((await dengan(repo, c, '/api/saya')).status, 401);
});

test('sesi tamat selepas 7 hari', async () => {
  const repo = repoPalsu();
  const c = kuki(await login(repo, 'admin@contoh.my'));
  assert.equal((await dengan(repo, c, '/api/saya', {}, NOW + 6 * 864e5)).status, 200);
  assert.equal((await dengan(repo, c, '/api/saya', {}, NOW + 8 * 864e5)).status, 401);
});

test('Semakan Setup: hanya Admin; semua hijau selepas seed; amaran jika seed atau Admin tiada', async () => {
  const repo = repoPalsu();
  const c = kuki(await login(repo, 'admin@contoh.my'));
  const d = await (await dengan(repo, c, '/api/setup/status')).json();
  assert.equal(d.hijau, true);
  const status = Object.fromEntries(d.semakan.map((s) => [s.id, s.status]));
  assert.deepEqual(status, { skema: 'ok', kesalahan: 'ok', merit: 'ok', admin: 'ok', oauth: 'ok', drive: 'menunggu', backup: 'menunggu' });
  assert.match(d.semakan.find((s) => s.id === 'kesalahan').nota, /27/);
  // bukan Admin
  await repo.ciptaPengguna({ emel: 'w@contoh.my', nama: 'W', role: 'KEYIN' }, 't');
  const cw = kuki(await login(repo, 'w@contoh.my'));
  assert.equal((await dengan(repo, cw, '/api/setup/status')).status, 403);
  assert.equal((await handle(req('/api/setup/status'), env, { repo, now: NOW })).status, 401);
  // seed hilang
  repo._kesalahan = 3;
  const d2 = await (await dengan(repo, c, '/api/setup/status')).json();
  assert.equal(d2.hijau, false);
  assert.equal(d2.semakan.find((s) => s.id === 'kesalahan').status, 'ralat');
});

test('Semakan Setup: GOOGLE_CLIENT_ID kosong ditandakan ralat', async () => {
  const repo = repoPalsu();
  const c = kuki(await login(repo, 'admin@contoh.my'));
  const r = await handle(req('/api/setup/status', { headers: { cookie: c } }), { ...env, GOOGLE_CLIENT_ID: '' }, { repo, now: NOW });
  assert.equal((await r.json()).semakan.find((s) => s.id === 'oauth').status, 'ralat');
});

test('laluan /api dan /auth tidak dikenali: 401 tanpa sesi, 404 dengan sesi; /api/konfig awam', async () => {
  const repo = repoPalsu();
  for (const p of ['/api/tak-wujud', '/auth/tak-wujud', '/api/admin/apa']) assert.equal((await handle(req(p), env, { repo, now: NOW })).status, 401, p);
  const c = kuki(await login(repo, 'admin@contoh.my'));
  assert.equal((await dengan(repo, c, '/api/tak-wujud')).status, 404);
  const k = await handle(req('/api/konfig'), env, { repo, now: NOW });
  assert.deepEqual(await k.json(), { googleClientId: env.GOOGLE_CLIENT_ID });
});

test('GET /auth/google tidak diterima; semua respons JSON ada nosniff dan no-store', async () => {
  const r = await handle(req('/auth/google'), env, { repo: repoPalsu(), now: NOW });
  assert.equal(r.status, 401);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('cache-control'), 'no-store');
});

test('fail statik dihidang melalui ASSETS untuk laluan bukan API', async () => {
  const assets = { fetch: async (rq) => new Response('statik:' + new URL(rq.url).pathname) };
  const r = await handle(req('/'), { ...env, ASSETS: assets }, { repo: repoPalsu(), now: NOW });
  assert.equal(await r.text(), 'statik:/');
});

// ---- permintaan pertama selepas deploy: skema dipasang berperingkat, 503 sementara ----
function dbPalsu() {
  const d = { versi: 0 };
  d.prepare = (sql) => ({ sql, args: [], bind(...a) { this.args = a; return this; },
    first: async () => (sql.includes("kunci = 'skema_versi'") ? (d.versi ? { nilai: String(d.versi) } : null) : null) });
  d.batch = async (s) => { d.versi = Number(s.at(-1).args[0]); };
  return d;
}
test('deploy pertama: API menjawab 503 (cuba lagi) sekali, kemudian berfungsi; fail statik tidak disekat', async () => {
  _setSemula();
  const db = dbPalsu();
  const e = { ...env, DB: db, ASSETS: { fetch: async () => new Response('html') } };
  const r1 = await worker.fetch(req('/api/konfig'), e);
  assert.equal(r1.status, 503);
  assert.equal(r1.headers.get('retry-after'), '2');
  assert.equal((await r1.json()).ralat, 'sedang-disediakan');
  const r2 = await worker.fetch(req('/api/konfig'), e);
  assert.equal(r2.status, 200);
  assert.equal(db.versi, LANGKAH.length);
});
