// Ujian S-13 Urus Pengguna (API): tambah, ubah role, nyahaktif, log keluar, peraturan Admin terakhir, validasi dan audit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../src/worker.js';
import { repoPalsu } from './repo-palsu.js';
import { NOW, B, env, req, login, kuki, dengan, masukSebagai } from './pembantu.js';

const sedia = async () => { const repo = repoPalsu(); const admin = await masukSebagai(repo, 'ADMIN'); return { repo, admin }; };
const tambah = (repo, c, b) => dengan(repo, c, 'POST', '/api/pengguna', b);
const baik = { emel: 'warden@contoh.my', nama: 'Cikgu Warden', role: 'KEYIN' };

test('tambah pengguna bagi setiap empat role; huruf emel dinormalkan dan nama dibersihkan', async () => {
  const { repo, admin } = await sedia();
  for (const role of ['ADMIN', 'KEYIN_PADAM', 'KEYIN', 'PEMERHATI']) {
    const r = await tambah(repo, admin, { emel: `  ${role}.X@Contoh.MY `, nama: `  Nama   ${role} `, role });
    assert.equal(r.status, 201, role);
    const p = (await r.json()).pengguna;
    assert.deepEqual([p.emel, p.nama, p.role, p.aktif], [`${role}.x@contoh.my`.toLowerCase(), `Nama ${role}`, role, 1]);
  }
  assert.equal(repo._pengguna.length, 5);
  // pengguna baharu boleh log masuk dengan rolenya
  assert.equal((await (await login(repo, 'keyin.x@contoh.my')).json()).pengguna.role, 'KEYIN');
});

test('tambah pengguna: dicipta_oleh direkod, role lalai PEMERHATI, hari sesi khas dihormati', async () => {
  const { repo, admin } = await sedia();
  const adminId = repo._pengguna[0].id;
  const p = (await (await tambah(repo, admin, { emel: 'a@contoh.my', nama: 'A' })).json()).pengguna;
  assert.equal(p.role, 'PEMERHATI');
  assert.equal(repo._pengguna.at(-1).dicipta_oleh, adminId);
  await tambah(repo, admin, { emel: 'b@contoh.my', nama: 'B', role: 'KEYIN', hari_sesi: 2 });
  const l = await login(repo, 'b@contoh.my');
  assert.equal([...repo._sesi.values()].at(-1).tamat_pada, new Date(NOW + 2 * 864e5).toISOString());
  assert.match(l.headers.get('set-cookie'), new RegExp(`Max-Age=${2 * 86400}`));
});

test('tambah pengguna: validasi input (emel, nama, role, hari sesi) memberi 400 dan tiada data dicipta', async () => {
  const { repo, admin } = await sedia();
  const kes = [
    [{ ...baik, emel: 'bukan-emel' }, 'emel-tidak-sah'], [{ ...baik, emel: 'a@b' }, 'emel-tidak-sah'], [{ ...baik, emel: 'a b@c.my' }, 'emel-tidak-sah'],
    [{ ...baik, emel: 'a@c.my,b@c.my' }, 'emel-tidak-sah'], [{ ...baik, emel: 'x'.repeat(116) + '@c.my' }, 'emel-tidak-sah'], [{ ...baik, emel: 123 }, 'emel-tidak-sah'], [{ nama: 'A', role: 'KEYIN' }, 'emel-tidak-sah'],
    [{ ...baik, nama: '' }, 'nama-tidak-sah'], [{ ...baik, nama: '   ' }, 'nama-tidak-sah'], [{ ...baik, nama: 'x'.repeat(81) }, 'nama-tidak-sah'], [{ emel: 'a@c.my', role: 'KEYIN' }, 'nama-tidak-sah'],
    [{ ...baik, role: 'SUPERADMIN' }, 'role-tidak-sah'], [{ ...baik, role: 'admin' }, 'role-tidak-sah'],
    [{ ...baik, hari_sesi: 0 }, 'hari-sesi-tidak-sah'], [{ ...baik, hari_sesi: 366 }, 'hari-sesi-tidak-sah'], [{ ...baik, hari_sesi: 1.5 }, 'hari-sesi-tidak-sah'], [{ ...baik, hari_sesi: '7' }, 'hari-sesi-tidak-sah'],
  ];
  for (const [b, ralat] of kes) {
    const r = await tambah(repo, admin, b);
    assert.equal(r.status, 400, JSON.stringify(b).slice(0, 80));
    assert.equal((await r.json()).ralat, ralat, JSON.stringify(b).slice(0, 80));
  }
  assert.equal(repo._pengguna.length, 1);
  // bukan JSON, JSON rosak, bukan objek
  const mentah = (ct, badan) => handle(req('/api/pengguna', { method: 'POST', headers: { cookie: admin, origin: B, ...(ct ? { 'content-type': ct } : {}) }, body: badan }), env, { repo, now: NOW });
  assert.equal((await mentah('text/plain', 'x')).status, 415);
  assert.equal((await mentah('application/json', '{rosak')).status, 400);
  assert.equal((await mentah('application/json', '[1,2]')).status, 400);
  assert.equal((await mentah('application/json', 'null')).status, 400);
});

test('tambah pengguna: emel pendua 409 (termasuk yang sudah dinyahaktifkan dan Admin pertama)', async () => {
  const { repo, admin } = await sedia();
  assert.equal((await tambah(repo, admin, baik)).status, 201);
  assert.equal((await tambah(repo, admin, baik)).status, 409);
  assert.equal((await tambah(repo, admin, { ...baik, emel: 'WARDEN@contoh.my' })).status, 409);
  assert.equal((await tambah(repo, admin, { ...baik, emel: 'admin@contoh.my' })).status, 409);
  assert.equal(repo._pengguna.length, 2);
});

test('tambah dan ubah pengguna direkod dalam audit (PENGGUNA_UBAH) dengan sasaran dan pelaku betul', async () => {
  const { repo, admin } = await sedia();
  const adminId = repo._pengguna[0].id;
  const p = (await (await tambah(repo, admin, baik)).json()).pengguna;
  let a = repo._audit.at(-1);
  assert.deepEqual([a.tindakan, a.pengguna_id, a.pengguna_emel, a.sasaran_jenis, a.sasaran_id], ['PENGGUNA_UBAH', adminId, 'admin@contoh.my', 'pengguna', String(p.id)]);
  assert.deepEqual(JSON.parse(a.butiran), { jenis: 'cipta', emel: 'warden@contoh.my', role: 'KEYIN' });
  await dengan(repo, admin, 'PUT', '/api/pengguna/' + p.id, { role: 'KEYIN_PADAM', nama: 'Nama Baru' });
  a = repo._audit.at(-1);
  assert.deepEqual(JSON.parse(a.butiran), { jenis: 'ubah', emel: 'warden@contoh.my', dari: { role: 'KEYIN', nama: 'Cikgu Warden' }, ke: { role: 'KEYIN_PADAM', nama: 'Nama Baru' } });
  assert.equal(a.pengguna_id, adminId);
});

test('ubah pengguna: nama, role, aktif, hari sesi; emel tidak boleh diubah; medan tidak dikenali diabaikan', async () => {
  const { repo, admin } = await sedia();
  const p = (await (await tambah(repo, admin, baik)).json()).pengguna;
  const ubah = (b) => dengan(repo, admin, 'PUT', '/api/pengguna/' + p.id, b);
  assert.equal((await (await ubah({ nama: 'Nama Baru' })).json()).pengguna.nama, 'Nama Baru');
  assert.equal((await (await ubah({ role: 'PEMERHATI' })).json()).pengguna.role, 'PEMERHATI');
  assert.equal((await (await ubah({ hari_sesi: 14 })).json()).pengguna.hari_sesi, 14);
  assert.equal((await (await ubah({ hari_sesi: null })).json()).pengguna.hari_sesi, null);
  assert.equal((await (await ubah({ aktif: 0 })).json()).pengguna.aktif, 0);
  assert.equal((await (await ubah({ aktif: true })).json()).pengguna.aktif, 1);
  const r = await ubah({ nama: 'Lagi', emel: 'rampas@contoh.my', id: 999, dicipta_oleh: 7, log_masuk_terakhir: 'x' });
  const baru = (await r.json()).pengguna;
  assert.deepEqual([baru.emel, baru.id, repo._pengguna.at(-1).dicipta_oleh], ['warden@contoh.my', p.id, repo._pengguna[0].id]);
  for (const b of [{ role: 'RAJA' }, { nama: '' }, { aktif: 2 }, { aktif: 'ya' }, { hari_sesi: 0 }]) assert.equal((await ubah(b)).status, 400, JSON.stringify(b));
  assert.equal((await ubah({})).status, 400);
  assert.equal((await ubah({ emel: 'x@y.my' })).status, 400, 'hanya emel: tiada medan boleh ubah');
});

test('ubah pengguna: tiada beza = tiada audit; ID tidak sah atau tidak wujud = 404', async () => {
  const { repo, admin } = await sedia();
  const p = (await (await tambah(repo, admin, baik)).json()).pengguna;
  const bil = repo._audit.length;
  assert.equal((await dengan(repo, admin, 'PUT', '/api/pengguna/' + p.id, { role: 'KEYIN', nama: 'Cikgu Warden' })).status, 200);
  assert.equal(repo._audit.length, bil);
  for (const id of ['999', '0', '-1', 'abc', '1.5', '1;DROP', '99999999999']) {
    assert.equal((await dengan(repo, admin, 'PUT', '/api/pengguna/' + id, { nama: 'X' })).status, 404, id);
    assert.equal((await dengan(repo, admin, 'POST', `/api/pengguna/${id}/log-keluar`)).status, 404, id);
  }
});

test('Admin aktif terakhir tidak boleh dinyahaktifkan atau diturunkan; boleh jika ada Admin lain', async () => {
  const { repo, admin } = await sedia();
  const adminId = repo._pengguna[0].id;
  const ubah = (id, b, c = admin) => dengan(repo, c, 'PUT', '/api/pengguna/' + id, b);
  for (const b of [{ aktif: 0 }, { role: 'KEYIN' }, { role: 'PEMERHATI', aktif: 0 }]) {
    const r = await ubah(adminId, b);
    assert.equal(r.status, 409, JSON.stringify(b));
    assert.equal((await r.json()).ralat, 'admin-terakhir');
  }
  assert.deepEqual([repo._pengguna[0].role, repo._pengguna[0].aktif], ['ADMIN', 1]);
  assert.equal(repo._sesi.size, 1, 'sesi tidak dipadam apabila ditolak');
  // tukar nama Admin terakhir dibenarkan
  assert.equal((await ubah(adminId, { nama: 'Nama Lain' })).status, 200);
  // tambah Admin kedua: kini boleh turunkan Admin pertama (diri sendiri)
  const dua = (await (await tambah(repo, admin, { emel: 'dua@contoh.my', nama: 'Dua', role: 'ADMIN' })).json()).pengguna;
  assert.equal((await ubah(adminId, { role: 'KEYIN' })).status, 200);
  // Admin pertama kini bukan Admin: Admin kedua terakhir dan tidak boleh dinyahaktifkan
  const c2 = kuki(await login(repo, 'dua@contoh.my'));
  assert.equal((await ubah(dua.id, { aktif: 0 }, c2)).status, 409);
  // Admin yang dinyahaktifkan tidak dikira sebagai Admin aktif
  await ubah(adminId, { role: 'ADMIN' }, c2);
  await ubah(adminId, { aktif: 0 }, c2);
  assert.equal((await ubah(dua.id, { role: 'KEYIN' }, c2)).status, 409);
});

test('log keluar pengguna oleh Admin: semua sesi dipadam dan direkod', async () => {
  const { repo, admin } = await sedia();
  const w = await masukSebagai(repo, 'KEYIN');
  kuki(await login(repo, 'keyin@contoh.my'));
  const wId = (await repo.penggunaDariEmel('keyin@contoh.my')).id;
  assert.equal([...repo._sesi.values()].filter((s) => s.pengguna_id === wId).length, 2);
  const r = await dengan(repo, admin, 'POST', `/api/pengguna/${wId}/log-keluar`);
  assert.equal(r.status, 200);
  assert.equal([...repo._sesi.values()].filter((s) => s.pengguna_id === wId).length, 0);
  assert.equal((await dengan(repo, w, 'GET', '/api/saya')).status, 401);
  assert.equal((await dengan(repo, admin, 'GET', '/api/saya')).status, 200, 'Admin kekal masuk');
  assert.deepEqual(JSON.parse(repo._audit.at(-1).butiran), { jenis: 'log-keluar-semua' });
  assert.equal(repo._audit.at(-1).sasaran_id, String(wId));
});

test('senarai pengguna: medan selamat sahaja, bilangan sesi aktif, tiada token atau hash', async () => {
  const { repo, admin } = await sedia();
  await masukSebagai(repo, 'KEYIN');
  const teks = await (await dengan(repo, admin, 'GET', '/api/pengguna')).text();
  const d = JSON.parse(teks);
  assert.equal(d.senarai.length, 2);
  assert.deepEqual(Object.keys(d.senarai[0]).sort(), ['aktif', 'dicipta_pada', 'emel', 'hari_sesi', 'id', 'log_masuk_terakhir', 'nama', 'role', 'sesi_aktif']);
  assert.ok(d.senarai.every((p) => p.sesi_aktif === 1));
  for (const hash of repo._sesi.keys()) assert.ok(!teks.includes(hash));
});

test('kaedah tidak dibenarkan dan laluan tidak wujud', async () => {
  const { repo, admin } = await sedia();
  assert.equal((await dengan(repo, admin, 'DELETE', '/api/pengguna/1')).status, 405, 'pengguna tidak dipadam (nyahaktif sahaja)');
  assert.equal((await dengan(repo, admin, 'PUT', '/api/pengguna', {})).status, 405);
  assert.equal((await dengan(repo, admin, 'GET', '/api/pengguna/1/log-keluar')).status, 405);
  assert.equal((await dengan(repo, admin, 'GET', '/api/pengguna/1/lain')).status, 404);
  assert.equal(repo._pengguna.length, 1);
});
