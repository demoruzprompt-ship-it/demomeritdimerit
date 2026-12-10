// Ujian Fasa 1: auth penuh (Origin/CSRF, had percubaan, audit, log keluar semua), perlu() dan matriks role pada API.
import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../src/worker.js';
import { HAD_AUTH } from '../src/lib/had.js';
import { repoPalsu } from './repo-palsu.js';
import { NOW, B, env, req, login, kuki, dengan, masukSebagai, googlePalsu, JSON_ASAL } from './pembantu.js';

const ROLES = ['ADMIN', 'KEYIN_PADAM', 'KEYIN', 'PEMERHATI'];

test('CSRF: POST /auth/google tanpa Origin atau dengan Origin asing ditolak; SITE_URL dibenarkan', async () => {
  const repo = repoPalsu();
  const hantar = (headers, e = env) => handle(req('/auth/google', { method: 'POST', headers, body: '{"credential":"baik:admin@contoh.my"}' }), e, { repo, fetch: googlePalsu, now: NOW });
  assert.equal((await hantar({ 'content-type': 'application/json' })).status, 403);
  assert.equal((await hantar({ 'content-type': 'application/json', origin: 'https://jahat.test' })).status, 403);
  assert.equal((await hantar({ 'content-type': 'application/json', origin: B + '.jahat.test' })).status, 403);
  assert.equal(repo._sesi.size, 0);
  assert.equal((await hantar({ 'content-type': 'application/json', origin: 'https://sistem.sekolah.my' }, { ...env, SITE_URL: 'https://sistem.sekolah.my/' })).status, 200);
});

test('CSRF: permintaan tulis API dengan kuki sah tetapi Origin tiada atau asing ditolak, tiada perubahan data', async () => {
  const repo = repoPalsu();
  const c = await masukSebagai(repo, 'ADMIN');
  const badan = JSON.stringify({ emel: 'x@contoh.my', nama: 'X', role: 'KEYIN' });
  for (const origin of [undefined, 'https://jahat.test', 'null']) {
    const r = await handle(req('/api/pengguna', { method: 'POST', headers: { cookie: c, 'content-type': 'application/json', ...(origin ? { origin } : {}) }, body: badan }), env, { repo, now: NOW });
    assert.equal(r.status, 403, String(origin));
    assert.equal((await r.json()).ralat, 'asal-tidak-dibenarkan');
  }
  assert.equal(repo._pengguna.length, 1);
  // /auth/keluar dan /auth/keluar-semua juga
  assert.equal((await handle(req('/auth/keluar', { method: 'POST', headers: { cookie: c, origin: 'https://jahat.test' } }), env, { repo, now: NOW })).status, 403);
  assert.equal((await handle(req('/auth/keluar-semua', { method: 'POST', headers: { cookie: c, origin: 'https://jahat.test' } }), env, { repo, now: NOW })).status, 403);
  assert.equal(repo._sesi.size, 1, 'sesi masih ada');
  // GET tidak memerlukan Origin
  assert.equal((await dengan(repo, c, 'GET', '/api/saya')).status, 200);
});

test('had percubaan: lebih HAD_AUTH dalam 10 minit ditolak (429); IP lain dan tetingkap baharu tidak terjejas', async () => {
  const repo = repoPalsu();
  for (let i = 0; i < HAD_AUTH; i++) assert.notEqual((await login(repo, 'orang@gmail.com', { ip: '1.1.1.1' })).status, 429);
  const r = await login(repo, 'admin@contoh.my', { ip: '1.1.1.1' });
  assert.equal(r.status, 429);
  assert.equal((await r.json()).ralat, 'terlalu-banyak');
  assert.equal(r.headers.get('retry-after'), '600');
  assert.equal(repo._sesi.size, 0, 'tiada sesi dicipta semasa disekat');
  assert.equal((await login(repo, 'admin@contoh.my', { ip: '2.2.2.2' })).status, 200, 'IP lain tidak terjejas');
  assert.equal((await login(repo, 'admin@contoh.my', { ip: '1.1.1.1', now: NOW + 11 * 60 * 1000 })).status, 200, 'tetingkap baharu');
  // IP tidak disimpan mentah dalam kunci kaunter
  assert.ok([...repo._kaunter.keys()].every((k) => !k.includes('1.1.1.1')));
});

test('audit log masuk: LOG_MASUK, LOG_MASUK_DITOLAK (tidak berdaftar dan dinyahaktifkan), admin pertama', async () => {
  const repo = repoPalsu();
  await login(repo, 'admin@contoh.my');
  const tindakan = () => repo._audit.map((a) => a.tindakan);
  assert.deepEqual(tindakan(), ['PENGGUNA_UBAH', 'LOG_MASUK']);
  assert.equal(JSON.parse(repo._audit[0].butiran).jenis, 'admin-pertama');
  assert.equal(repo._audit[1].pengguna_emel, 'admin@contoh.my');
  assert.equal(repo._audit[1].masa, new Date(NOW).toISOString());
  await login(repo, 'orang@gmail.com');
  const d1 = repo._audit.at(-1);
  assert.deepEqual([d1.tindakan, d1.pengguna_id, d1.pengguna_emel, JSON.parse(d1.butiran).sebab], ['LOG_MASUK_DITOLAK', null, 'orang@gmail.com', 'tidak-berdaftar']);
  await repo.ciptaPengguna({ emel: 'w@contoh.my', nama: 'W', role: 'KEYIN' }, 't');
  repo._pengguna.at(-1).aktif = 0;
  await login(repo, 'w@contoh.my');
  const d2 = repo._audit.at(-1);
  assert.deepEqual([d2.tindakan, JSON.parse(d2.butiran).sebab, d2.pengguna_id], ['LOG_MASUK_DITOLAK', 'dinyahaktifkan', repo._pengguna.at(-1).id]);
  // tiada token atau kredensial dalam audit
  assert.ok(!JSON.stringify(repo._audit).includes('baik:'));
  assert.ok(repo._audit.every((a) => (a.butiran ?? '').length <= 1000));
});

test('token palsu (kuki rekaan atau token pengguna lain diubah) ditolak 401', async () => {
  const repo = repoPalsu();
  const c = await masukSebagai(repo, 'KEYIN');
  for (const palsu of ['md_sesi=abc', 'md_sesi=' + c.split('=')[1].slice(0, -2) + 'xx', 'md_sesi=', 'lain=1']) {
    assert.equal((await dengan(repo, palsu, 'GET', '/api/saya')).status, 401, palsu);
  }
});

test('log keluar semua peranti memadam semua sesi pengguna itu sahaja', async () => {
  const repo = repoPalsu();
  const c1 = await masukSebagai(repo, 'KEYIN');
  const c2 = kuki(await login(repo, 'keyin@contoh.my')); // peranti kedua
  const lain = await masukSebagai(repo, 'PEMERHATI');
  assert.equal(repo._sesi.size, 3);
  assert.notEqual(c1, c2);
  const r = await dengan(repo, c1, 'POST', '/auth/keluar-semua');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await dengan(repo, c1, 'GET', '/api/saya')).status, 401);
  assert.equal((await dengan(repo, c2, 'GET', '/api/saya')).status, 401, 'peranti kedua turut keluar');
  assert.equal((await dengan(repo, lain, 'GET', '/api/saya')).status, 200, 'pengguna lain kekal');
  assert.equal(repo._audit.at(-1).tindakan, 'PENGGUNA_UBAH');
  assert.equal((await handle(req('/auth/keluar-semua', { method: 'POST', headers: { origin: B } }), env, { repo, now: NOW })).status, 401);
});

test('log keluar biasa hanya memadam sesi peranti itu', async () => {
  const repo = repoPalsu();
  const c1 = await masukSebagai(repo, 'KEYIN');
  const c2 = kuki(await login(repo, 'keyin@contoh.my'));
  await dengan(repo, c1, 'POST', '/auth/keluar');
  assert.equal((await dengan(repo, c1, 'GET', '/api/saya')).status, 401);
  assert.equal((await dengan(repo, c2, 'GET', '/api/saya')).status, 200);
});

test('pengguna dinyahaktifkan semasa sedang log masuk: request seterusnya 401 dan sesi dipadam', async () => {
  const repo = repoPalsu();
  const admin = await masukSebagai(repo, 'ADMIN');
  const w = await masukSebagai(repo, 'KEYIN');
  assert.equal((await dengan(repo, w, 'GET', '/api/saya')).status, 200);
  const wId = (await repo.penggunaDariEmel('keyin@contoh.my')).id;
  assert.equal((await dengan(repo, admin, 'PUT', '/api/pengguna/' + wId, { aktif: 0 })).status, 200);
  assert.equal((await dengan(repo, w, 'GET', '/api/saya')).status, 401);
  assert.equal([...repo._sesi.values()].filter((s) => s.pengguna_id === wId).length, 0);
  assert.equal((await login(repo, 'keyin@contoh.my')).status, 403, 'tidak boleh masuk semula');
});

test('sesi pengguna tidak aktif yang masih tertinggal (contoh aktif ditukar terus dalam DB) ditolak dan dipadam', async () => {
  const repo = repoPalsu();
  const w = await masukSebagai(repo, 'KEYIN');
  repo._pengguna[0].aktif = 0; // tanpa melalui API (tiada pemadaman sesi)
  assert.equal(repo._sesi.size, 1);
  assert.equal((await dengan(repo, w, 'GET', '/api/saya')).status, 401);
  assert.equal(repo._sesi.size, 0);
});

test('role dibaca daripada pangkalan data pada setiap request: perubahan role berkuat kuasa serta-merta', async () => {
  const repo = repoPalsu();
  const admin = await masukSebagai(repo, 'ADMIN');
  const w = await masukSebagai(repo, 'KEYIN');
  const wId = (await repo.penggunaDariEmel('keyin@contoh.my')).id;
  assert.equal((await dengan(repo, w, 'GET', '/api/pengguna')).status, 403);
  await dengan(repo, admin, 'PUT', '/api/pengguna/' + wId, { role: 'ADMIN' });
  assert.equal((await dengan(repo, w, 'GET', '/api/pengguna')).status, 200, 'dinaikkan: akses terus');
  assert.equal((await (await dengan(repo, w, 'GET', '/api/saya')).json()).pengguna.role, 'ADMIN');
  await dengan(repo, admin, 'PUT', '/api/pengguna/' + wId, { role: 'PEMERHATI' });
  assert.equal((await dengan(repo, w, 'GET', '/api/pengguna')).status, 403, 'diturunkan: ditolak terus');
});

// ---- matriks role pada API (BSD seksyen 4, laluan yang wujud pada Fasa 1) ----
const LALUAN = [
  // [kaedah, laluan, badan, role dibenarkan]
  ['GET', '/api/saya', undefined, ROLES],
  ['GET', '/api/pengguna', undefined, ['ADMIN']],
  ['POST', '/api/pengguna', { emel: 'baru@contoh.my', nama: 'Baru', role: 'KEYIN' }, ['ADMIN']],
  ['PUT', '/api/pengguna/1', { nama: 'Nama Baru' }, ['ADMIN']],
  ['POST', '/api/pengguna/1/log-keluar', undefined, ['ADMIN']],
  ['GET', '/api/setup/status', undefined, ['ADMIN']],
];

test('matriks role: setiap laluan hanya terbuka kepada role yang dibenarkan; tanpa kuki 401', async () => {
  for (const [kaedah, laluan, badan, dibenarkan] of LALUAN) {
    // tanpa kuki
    const tanpa = await handle(req(laluan, { method: kaedah, headers: badan ? JSON_ASAL : { origin: B }, body: badan ? JSON.stringify(badan) : undefined }), env, { repo: repoPalsu(), now: NOW });
    assert.equal(tanpa.status, 401, `${kaedah} ${laluan} tanpa kuki`);
    for (const role of ROLES) {
      const repo = repoPalsu();
      const admin = await masukSebagai(repo, 'ADMIN');
      const c = role === 'ADMIN' ? admin : await masukSebagai(repo, role);
      await repo.ciptaPengguna({ emel: 'sasaran@contoh.my', nama: 'Sasaran', role: 'KEYIN' }, 't'); // id 1 sentiasa admin; sasaran wujud
      const sebelum = JSON.stringify(repo._pengguna);
      const r = await dengan(repo, c, kaedah, laluan, badan);
      if (dibenarkan.includes(role)) assert.ok(r.status < 400, `${role} ${kaedah} ${laluan} patut berjaya, dapat ${r.status}`);
      else {
        assert.equal(r.status, 403, `${role} ${kaedah} ${laluan} patut 403`);
        assert.equal(JSON.stringify(repo._pengguna), sebelum, `${role} ${kaedah} ${laluan}: data tidak boleh berubah`);
        assert.equal(repo._audit.filter((a) => a.tindakan === 'PENGGUNA_UBAH' && a.pengguna_id !== null && a.pengguna_id !== repo._pengguna[0].id).length, 0);
      }
    }
  }
});

test('respons 403 dan 401 tidak mendedahkan data; mesej ralat umum', async () => {
  const repo = repoPalsu();
  const c = await masukSebagai(repo, 'KEYIN');
  const r = await dengan(repo, c, 'GET', '/api/pengguna');
  assert.deepEqual(await r.json(), { ralat: 'tiada-kebenaran' });
});

test('/api/saya tidak mendedahkan token, hash atau medan dalaman', async () => {
  const repo = repoPalsu();
  const c = await masukSebagai(repo, 'KEYIN');
  const teks = await (await dengan(repo, c, 'GET', '/api/saya')).text();
  assert.deepEqual(Object.keys(JSON.parse(teks).pengguna).sort(), ['emel', 'nama', 'role']);
  assert.ok(!teks.includes(c.split('=')[1]));
});
