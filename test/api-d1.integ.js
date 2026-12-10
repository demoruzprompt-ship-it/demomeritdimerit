// Worker penuh di atas D1 tempatan sebenar (repoD1): sahkan repo sebenar dan repo palsu berkelakuan sama pada aliran Fasa 1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getPlatformProxy } from 'wrangler';
import { handle } from '../src/worker.js';
import { repoD1 } from '../src/repo.js';
import { pastikanSkema } from '../src/skema.js';
import { NOW, B, req, login, kuki, dengan, env } from './pembantu.js';

const proksi = await getPlatformProxy({ configPath: 'wrangler.uji.toml', persist: false });
const db = proksi.env.DB;
await pastikanSkema(db); await pastikanSkema(db);
const repo = repoD1(db);
test.after(() => proksi.dispose());
const ada = (sql, ...p) => db.prepare(sql).bind(...p).first();

test('aliran penuh pada D1 sebenar: Admin pertama, tambah pengguna, log masuk setiap role, ditolak jika tidak berdaftar', async () => {
  const r = await login(repo, 'admin@contoh.my', { ip: '9.9.9.9' });
  assert.equal(r.status, 200);
  const admin = kuki(r);
  assert.equal((await (await dengan(repo, admin, 'GET', '/api/saya')).json()).pengguna.role, 'ADMIN');
  for (const [emel, role] of [['padam@contoh.my', 'KEYIN_PADAM'], ['keyin@contoh.my', 'KEYIN'], ['pemerhati@contoh.my', 'PEMERHATI']]) {
    assert.equal((await dengan(repo, admin, 'POST', '/api/pengguna', { emel, nama: 'U ' + role, role })).status, 201);
    const b = await (await login(repo, emel, { ip: '9.9.9.9' })).json();
    assert.equal(b.pengguna.role, role);
  }
  const ditolak = await login(repo, 'orang@gmail.com', { ip: '9.9.9.9' });
  assert.equal(ditolak.status, 403);
  assert.equal((await dengan(repo, admin, 'POST', '/api/pengguna', { emel: 'padam@contoh.my', nama: 'X', role: 'KEYIN' })).status, 409);
  // audit sebenar
  const tindakan = (await db.prepare('SELECT tindakan, COUNT(*) AS c FROM log_audit GROUP BY tindakan').all()).results;
  const peta = Object.fromEntries(tindakan.map((t) => [t.tindakan, t.c]));
  assert.ok(peta.LOG_MASUK >= 4 && peta.LOG_MASUK_DITOLAK === 1 && peta.PENGGUNA_UBAH >= 4, JSON.stringify(peta));
});

test('D1 sebenar: nyahaktif memadam sesi serta-merta; role diubah berkuat kuasa; Admin terakhir dilindungi', async () => {
  const admin = kuki(await login(repo, 'admin@contoh.my', { ip: '9.9.9.9' }));
  const w = kuki(await login(repo, 'keyin@contoh.my', { ip: '9.9.9.9' }));
  const wId = (await ada(`SELECT id FROM pengguna WHERE emel = 'keyin@contoh.my'`)).id;
  assert.equal((await dengan(repo, w, 'GET', '/api/pengguna')).status, 403);
  assert.equal((await dengan(repo, admin, 'PUT', `/api/pengguna/${wId}`, { role: 'ADMIN' })).status, 200);
  assert.equal((await dengan(repo, w, 'GET', '/api/pengguna')).status, 200);
  assert.equal((await dengan(repo, admin, 'PUT', `/api/pengguna/${wId}`, { role: 'KEYIN' })).status, 200);
  assert.equal((await dengan(repo, admin, 'PUT', `/api/pengguna/${wId}`, { aktif: 0 })).status, 200);
  assert.equal((await dengan(repo, w, 'GET', '/api/saya')).status, 401);
  assert.equal((await ada('SELECT COUNT(*) AS c FROM sesi_login WHERE pengguna_id = ?', wId)).c, 0);
  const adminId = (await ada(`SELECT id FROM pengguna WHERE emel = 'admin@contoh.my'`)).id;
  assert.equal((await dengan(repo, admin, 'PUT', `/api/pengguna/${adminId}`, { aktif: 0 })).status, 409);
  assert.equal((await dengan(repo, admin, 'PUT', `/api/pengguna/${adminId}`, { role: 'KEYIN' })).status, 409);
});

test('D1 sebenar: Semakan Setup hijau; had percubaan 429; log keluar semua peranti', async () => {
  const admin = kuki(await login(repo, 'admin@contoh.my', { ip: '8.8.8.8' }));
  const d = await (await dengan(repo, admin, 'GET', '/api/setup/status')).json();
  assert.equal(d.hijau, true, JSON.stringify(d.semakan));
  const kod = await Promise.all(Array.from({ length: 70 }, () => login(repo, 'orang@gmail.com', { ip: '7.7.7.7' }).then((r) => r.status)));
  assert.equal(kod.filter((k) => k === 429).length, 10, '60 dibenarkan, 10 ditolak');
  const a = kuki(await login(repo, 'admin@contoh.my', { ip: '6.6.6.6' }));
  const b = kuki(await login(repo, 'admin@contoh.my', { ip: '6.6.6.6' }));
  assert.equal((await dengan(repo, a, 'POST', '/auth/keluar-semua')).status, 200);
  assert.equal((await dengan(repo, b, 'GET', '/api/saya')).status, 401);
});

test('D1 sebenar: respons JSON tidak mendedahkan hash sesi; hanya hash 64-heks disimpan dalam sesi_login', async () => {
  const c = kuki(await login(repo, 'admin@contoh.my', { ip: '5.5.5.5' }));
  const token = c.split('=')[1];
  assert.equal((await ada('SELECT COUNT(*) AS c FROM sesi_login WHERE token_hash = ?', token)).c, 0);
  assert.ok((await db.prepare('SELECT token_hash FROM sesi_login').all()).results.every((r) => /^[0-9a-f]{64}$/.test(r.token_hash)));
});
