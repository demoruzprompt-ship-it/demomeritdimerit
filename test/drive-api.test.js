// Fasa 4: sambungan Drive (OAuth), token disulitkan, upload dan proksi gambar. Google digantikan dengan versi palsu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../src/worker.js';
import { sulitkan, nyahsulit } from '../src/lib/sulit.js';
import { dbBaharu } from './d1-sqlite.js';
import { drivePalsu } from './drive-palsu.js';
import { env, B, NOW, req, dengan, masukSebagai } from './pembantu.js';

const E = { ...env, GOOGLE_CLIENT_SECRET: 'rahsia-ujian' };
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 13, 10, 45, 45, 9]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7]);

async function sedia() {
  const { db, repo } = await dbBaharu();
  const g = drivePalsu();
  const k = {};
  for (const r of ['ADMIN', 'KEYIN_PADAM', 'KEYIN', 'PEMERHATI']) k[r] = await masukSebagai(repo, r);
  k.KEYIN2 = await masukSebagai(repo, 'KEYIN', 'keyin2@contoh.my');
  const hantar = (siapa, kaedah, path, { badan, headers = {}, e = E, now = NOW } = {}) => handle(
    req(path, { method: kaedah, headers: { cookie: k[siapa] ?? siapa, ...(kaedah === 'GET' ? {} : { origin: B }), ...headers }, body: badan }),
    e, { repo, now, fetch: g.fetch });
  const json = async (siapa, kaedah, path, badan) => (await dengan(repo, k[siapa], kaedah, path, badan, { e: E })).json();
  const sesi = (await json('ADMIN', 'POST', '/api/sesi', { nama: '2027' })).sesi;
  await json('ADMIN', 'POST', `/api/sesi/${sesi.id}/aktifkan`);
  await json('ADMIN', 'POST', '/api/import/jalan', { baris: [{ tingkatan: 2, no_maktab: 'A001', nama: 'Ali' }] });
  const pelajar = (await json('ADMIN', 'GET', '/api/pelajar/roster')).senarai[0];
  const kes = (await json('ADMIN', 'GET', '/api/jenis-kesalahan')).senarai[0];
  const rekod = (await json('KEYIN', 'POST', '/api/demerit', { pelajar_id: pelajar.id, tarikh: '2026-12-09', kesalahan: [kes.id] })).id;

  const mula = async (opsyen) => {
    const r = await hantar('ADMIN', 'GET', '/auth/drive/mula', opsyen);
    return new URL(r.headers.get('location'), B);
  };
  const sambung = async () => {
    const state = (await mula()).searchParams.get('state');
    return (await hantar('ADMIN', 'GET', `/auth/drive/callback?code=kod&state=${state}`)).headers.get('location');
  };
  const naik = async (siapa, bait = JPEG, id = rekod, jenis = 'demerit') => {
    const r = await hantar(siapa, 'POST', `/api/gambar?jenis=${jenis}&rekod=${id}`, { badan: bait, headers: { 'content-type': 'image/jpeg' } });
    return { s: r.status, d: await r.json() };
  };
  return { db, repo, g, hantar, json, rekod, mula, sambung, naik };
}

test('sulit: boleh dinyahsulit dengan rahsia sama sahaja', async () => {
  const s = await sulitkan('token-123', 'a');
  assert.ok(!s.includes('token-123'));
  assert.equal(await nyahsulit(s, 'a'), 'token-123');
  await assert.rejects(nyahsulit(s, 'b'));
});

test('mula: hanya Admin; alih ke Google dengan skop drive.file, offline dan redirect_uri yang betul', async () => {
  const { hantar, mula } = await sedia();
  for (const siapa of ['KEYIN_PADAM', 'KEYIN', 'PEMERHATI']) {
    assert.equal((await hantar(siapa, 'GET', '/auth/drive/mula')).status, 403);
    assert.equal((await hantar(siapa, 'GET', '/api/drive/status')).status, 403);
    assert.equal((await hantar(siapa, 'POST', '/api/drive/putus')).status, 403);
  }
  assert.equal((await hantar('md_sesi=x', 'GET', '/auth/drive/mula')).status, 401);
  const u = await mula();
  assert.equal(u.host, 'accounts.google.com');
  assert.equal(u.searchParams.get('redirect_uri'), B + '/auth/drive/callback');
  assert.equal(u.searchParams.get('access_type'), 'offline');
  assert.match(u.searchParams.get('scope'), /auth\/drive\.file/);
  assert.equal((await mula({ e: env })).searchParams.get('drive'), 'tiada-rahsia');
});

test('callback: token disimpan tersulit, folder dicipta, state sekali guna dan tamat selepas 5 minit', async () => {
  const { hantar, mula, db, g } = await sedia();
  const state = (await mula()).searchParams.get('state');
  const lewat = await hantar('ADMIN', 'GET', `/auth/drive/callback?code=kod&state=${state}`, { now: NOW + 6 * 60000 });
  assert.match(lewat.headers.get('location'), /drive=state/);
  const r = await hantar('ADMIN', 'GET', `/auth/drive/callback?code=kod&state=${state}`);
  assert.equal(r.headers.get('location'), '/?drive=ok#/drive');
  assert.match((await hantar('ADMIN', 'GET', `/auth/drive/callback?code=kod&state=${state}`)).headers.get('location'), /drive=state/);
  const t = Object.fromEntries((await db.prepare('SELECT kunci, nilai FROM tetapan').all()).results.map((x) => [x.kunci, x.nilai]));
  assert.ok(!JSON.stringify(t).includes('refresh-rahsia'), 'refresh token tidak disimpan dalam teks biasa');
  assert.equal(await nyahsulit(t.drive_refresh_token_enc, E.GOOGLE_CLIENT_SECRET), 'refresh-rahsia');
  assert.deepEqual([...g.fail.values()].map((f) => f.name), ['MeritDemeritMRSMParit', 'Backup']);
  const s = await (await hantar('ADMIN', 'GET', '/api/drive/status')).json();
  assert.deepEqual([s.bersambung, s.emel], [true, 'drive@contoh.my']);
  const audit = (await db.prepare('SELECT tindakan, butiran FROM log_audit').all()).results;
  assert.ok(audit.some((a) => a.tindakan === 'DRIVE_SAMBUNG'));
  assert.ok(!audit.some((a) => /refresh-rahsia|rahsia-ujian/.test(a.butiran || '')));
});

test('callback: Client Secret salah, skop tidak diberi, dan pengguna batal dilaporkan', async () => {
  const { hantar, mula, g } = await sedia();
  const cuba = async (q) => {
    const state = (await mula()).searchParams.get('state');
    return (await hantar('ADMIN', 'GET', `/auth/drive/callback?state=${state}&${q}`)).headers.get('location');
  };
  assert.match(await cuba('error=access_denied'), /drive=batal/);
  g.secretSah = 'lain';
  assert.match(await cuba('code=k'), /drive=rahsia-salah/);
  g.secretSah = 'rahsia-ujian';
  g.skop = 'openid email';
  assert.match(await cuba('code=k'), /drive=tiada-skop/);
});

test('sambung semula akaun sama menggunakan folder sedia ada', async () => {
  const { sambung, g } = await sedia();
  await sambung();
  await sambung();
  assert.equal(g.fail.size, 2);
});

test('upload: disimpan di Gambar-<sesi>, dipapar melalui proksi dengan Cache-Control private', async () => {
  const { sambung, naik, hantar, json, rekod, g } = await sedia();
  await sambung();
  const a = await naik('KEYIN');
  assert.equal(a.s, 201);
  const sub = [...g.fail.entries()].find(([, f]) => f.name === 'Gambar-2027');
  const file = [...g.fail.values()].find((f) => f.name === `demerit_${rekod}_1.jpg`);
  assert.deepEqual(file.parents, [sub[0]]);
  const b = await json('PEMERHATI', 'GET', '/api/demerit/' + rekod);
  assert.equal(b.gambar.length, 1);
  assert.ok(!JSON.stringify(b).includes('drive_file_id'));
  assert.equal(b.boleh_gambar, false);
  const r = await hantar('PEMERHATI', 'GET', '/api/gambar/' + a.d.id);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/jpeg');
  assert.match(r.headers.get('cache-control'), /^private/);
  assert.deepEqual(new Uint8Array(await r.arrayBuffer()), JPEG);
  assert.equal((await hantar('md_sesi=x', 'GET', '/api/gambar/' + a.d.id)).status, 401);
});

test('upload: role, rekod sendiri, jenis fail, saiz, had 3 gambar dan Origin', async () => {
  const { sambung, naik, hantar, rekod } = await sedia();
  await sambung();
  assert.equal((await naik('PEMERHATI')).s, 403);
  assert.equal((await naik('KEYIN2')).s, 403, 'Key-in tidak boleh upload pada rekod orang lain');
  assert.equal((await naik('KEYIN', new TextEncoder().encode('<svg onload=alert(1)>'))).d.ralat, 'gambar-tidak-sah');
  const besar = new Uint8Array(1572865); besar.set(JPEG);
  assert.equal((await naik('KEYIN', besar)).d.ralat, 'gambar-terlalu-besar');
  const asing = await hantar('KEYIN', 'POST', `/api/gambar?jenis=demerit&rekod=${rekod}`, { badan: JPEG, headers: { origin: 'https://jahat.test' } });
  assert.equal(asing.status, 403);
  assert.equal((await naik('KEYIN', PNG)).s, 201);
  assert.equal((await naik('KEYIN_PADAM')).s, 201);
  assert.equal((await naik('ADMIN')).s, 201);
  assert.equal((await naik('ADMIN')).d.ralat, 'gambar-penuh');
});

test('padam gambar: soft delete oleh Admin atau Key-in dan Padam; rekod dipadam menyembunyikan gambarnya', async () => {
  const { sambung, naik, hantar, json, rekod, g } = await sedia();
  await sambung();
  const a = (await naik('KEYIN')).d.id;
  const b = (await naik('KEYIN')).d.id;
  const bilFail = g.fail.size;
  assert.equal((await hantar('KEYIN', 'DELETE', '/api/gambar/' + a)).status, 403);
  assert.equal((await hantar('KEYIN_PADAM', 'DELETE', '/api/gambar/' + a)).status, 200);
  assert.equal((await hantar('ADMIN', 'GET', '/api/gambar/' + a)).status, 404);
  assert.equal(g.fail.size, bilFail, 'fail Drive kekal');
  await json('ADMIN', 'DELETE', '/api/demerit/' + rekod);
  assert.equal((await hantar('ADMIN', 'GET', '/api/gambar/' + b)).status, 404);
});

test('Drive belum disambung, token ditarik balik, dan putus sambungan memberi mesej jelas; rekod kekal', async () => {
  const { sambung, naik, hantar, json, rekod, g } = await sedia();
  assert.equal((await naik('KEYIN')).d.ralat, 'drive-tidak-bersambung');
  await sambung();
  g.tolakRefresh = true;
  assert.equal((await naik('KEYIN')).d.ralat, 'drive-sambung-semula');
  g.tolakRefresh = false;
  assert.equal((await hantar('ADMIN', 'POST', '/api/drive/putus')).status, 200);
  assert.equal((await naik('KEYIN')).d.ralat, 'drive-tidak-bersambung');
  assert.equal((await json('ADMIN', 'GET', '/api/demerit/' + rekod)).gambar.length, 0);
});

test('sub-folder sesi yang dipadam dari Drive dicipta semula', async () => {
  const { sambung, naik, g } = await sedia();
  await sambung();
  await naik('KEYIN');
  const sub = [...g.fail.entries()].find(([, f]) => f.name === 'Gambar-2027')[0];
  g.fail.delete(sub);
  assert.equal((await naik('KEYIN')).s, 201);
});

test('had 30 upload setiap 10 minit setiap pengguna', async () => {
  const { sambung, naik, hantar } = await sedia();
  await sambung();
  const id = (await naik('ADMIN')).d.id;
  let ralat = null;
  let terakhir = id;
  for (let i = 0; i < 31 && !ralat; i++) {
    await hantar('ADMIN', 'DELETE', '/api/gambar/' + terakhir);
    const r = await naik('ADMIN');
    if (r.s !== 201) ralat = r; else terakhir = r.d.id;
  }
  assert.equal(ralat.s, 429);
});

// Runtime Workers melontar "Illegal invocation" jika fetch global dipanggil sebagai kaedah objek (cth. c.fetch()).
test('fetch dipanggil tanpa `this`, seperti yang diwajibkan runtime Workers', async () => {
  const { repo, g, mula, hantar } = await sedia();
  const state = (await mula()).searchParams.get('state');
  const ketat = function (url, init) {
    if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
    return g.fetch(url, init);
  };
  const k = await masukSebagai(repo, 'ADMIN');
  const r = await handle(req(`/auth/drive/callback?code=kod&state=${state}`, { headers: { cookie: k } }), E, { repo, now: NOW, fetch: ketat });
  assert.equal(r.headers.get('location'), '/?drive=ok#/drive');
  assert.ok(hantar);
});
