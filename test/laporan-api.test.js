// Fasa 5 dan 6: profil, analisis, homeroom, export, audit, naik tingkatan, tetapan, backup dan padam kekal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dbBaharu } from './d1-sqlite.js';
import { drivePalsu } from './drive-palsu.js';
import { handle } from '../src/worker.js';
import { csv } from '../public/csv.js';
import { dengan, masukSebagai, req, env, NOW, B } from './pembantu.js';

const E = { ...env, GOOGLE_CLIENT_SECRET: 'rahsia-ujian' };
const ROLE = ['ADMIN', 'KEYIN_PADAM', 'KEYIN', 'PEMERHATI'];

async function sedia() {
  const { db, repo } = await dbBaharu();
  const g = drivePalsu();
  const k = {};
  for (const r of ROLE) k[r] = await masukSebagai(repo, r);
  const mentah = (siapa, kaedah, path, badan) => handle(req(path, { method: kaedah,
    headers: { ...(siapa ? { cookie: k[siapa] } : {}), ...(kaedah === 'GET' ? {} : { origin: B }), ...(badan !== undefined && !(badan instanceof Uint8Array) ? { 'content-type': 'application/json' } : {}) },
    body: badan === undefined ? undefined : badan instanceof Uint8Array ? badan : JSON.stringify(badan) }), E, { repo, now: NOW, fetch: g.fetch });
  const panggil = async (siapa, kaedah, path, badan) => { const r = await mentah(siapa, kaedah, path, badan); return { s: r.status, d: await r.json() }; };
  const sesi = (await panggil('ADMIN', 'POST', '/api/sesi', { nama: '2026' })).d.sesi;
  await panggil('ADMIN', 'POST', `/api/sesi/${sesi.id}/aktifkan`);
  await panggil('ADMIN', 'POST', '/api/import/jalan', { baris: [
    { tingkatan: 2, no_maktab: 'A001', nama: 'Ali', homeroom: 'CG SATU', kelas: '1' },
    { tingkatan: 2, no_maktab: 'A002', nama: 'Abu', homeroom: 'CG SATU', kelas: '2' },
    { tingkatan: 3, no_maktab: 'A003', nama: 'Aina', homeroom: 'CG DUA', kelas: '1' },
    { tingkatan: 5, no_maktab: 'A005', nama: 'Amir', homeroom: 'CG LIMA', kelas: '1' }] });
  const roster = (await panggil('ADMIN', 'GET', '/api/pelajar/roster')).d.senarai;
  const kes = (await panggil('ADMIN', 'GET', '/api/jenis-kesalahan')).d.senarai;
  const merit = (await panggil('ADMIN', 'GET', '/api/jenis-merit')).d.senarai;
  const murid = (no) => roster.find((x) => x.no_maktab === no);
  const sambungDrive = async () => {
    const r = await mentah('ADMIN', 'GET', '/auth/drive/mula');
    const state = new URL(r.headers.get('location')).searchParams.get('state');
    assert.equal((await mentah('ADMIN', 'GET', `/auth/drive/callback?code=kod&state=${state}`)).headers.get('location'), '/?drive=ok#/drive');
  };
  return { db, repo, g, k, mentah, panggil, sesi, murid, kes, merit, sambungDrive };
}

// IPD 5.4: 50 rekod, kiraan sistem mesti sama dengan kiraan manual (dikira berasingan di sini).
test('analisis, homeroom dan profil sama dengan kiraan manual pada 50 rekod', async () => {
  const { panggil, murid, kes, merit } = await sedia();
  const pelajar = ['A001', 'A002', 'A003', 'A005'].map(murid);
  const pilihan = kes.filter((x) => !x.wajib_catatan).slice(0, 5);
  const tarikh = ['2026-11-02', '2026-11-30', '2026-12-01', '2026-12-06', '2026-12-07', '2026-12-09'];
  const rekod = [];
  for (let i = 0; i < 50; i++) {
    const p = pelajar[(i * 7) % 4];
    const t = tarikh[(i * 5) % tarikh.length];
    if (i % 5 === 0) {
      const m = merit[i % merit.length];
      assert.equal((await panggil('KEYIN', 'POST', '/api/merit', { pelajar_id: p.id, tarikh: t, aktiviti: 'X', jenis_merit_id: m.id })).s, 201);
      rekod.push({ jenis: 'merit', p, t, mata: m.mata });
    } else {
      const item = i % 3 === 0 ? [pilihan[i % 5], pilihan[(i + 2) % 5]] : [pilihan[i % 4]];
      assert.equal((await panggil('KEYIN', 'POST', '/api/demerit', { pelajar_id: p.id, tarikh: t, kesalahan: item.map((x) => x.id) })).s, 201);
      rekod.push({ jenis: 'demerit', p, t, item, mata: item.reduce((s, x) => s + x.mata, 0) });
    }
  }
  const dalam = (r, dari, hingga, ting) => r.t >= dari && r.t <= hingga && (!ting || r.p.tingkatan === ting);
  for (const [dari, hingga, ting] of [['2026-12-07', '2026-12-13', null], ['2026-11-01', '2026-11-30', null], ['2026-12-01', '2026-12-31', 2]]) {
    const d = (await panggil('PEMERHATI', 'GET', `/api/analisis/kesalahan?dari=${dari}&hingga=${hingga}${ting ? '&tingkatan=' + ting : ''}`)).d;
    const jangka = {};
    for (const r of rekod.filter((x) => x.jenis === 'demerit' && dalam(x, dari, hingga, ting))) {
      for (const x of r.item) {
        const j = (jangka[x.id] ??= { bilangan: 0, jumlah_mata: 0, orang: new Set() });
        j.bilangan++; j.jumlah_mata += x.mata; j.orang.add(r.p.id);
      }
    }
    assert.equal(d.senarai.length, Object.keys(jangka).length);
    for (const x of d.senarai) assert.deepEqual([x.bilangan, x.jumlah_mata, x.bil_pelajar], [jangka[x.id].bilangan, jangka[x.id].jumlah_mata, jangka[x.id].orang.size], x.nama);
    assert.deepEqual(d.senarai.map((x) => x.bilangan), d.senarai.map((x) => x.bilangan).sort((a, b) => b - a), 'disusun terbanyak dahulu');
    // klik baris: rekod berkaitan
    const baris = d.senarai[0];
    const r = (await panggil('KEYIN', 'GET', `/api/analisis/rekod?kesalahan=${baris.id}&dari=${dari}&hingga=${hingga}${ting ? '&tingkatan=' + ting : ''}`)).d;
    assert.equal(r.senarai.length, baris.bilangan);

    const h = (await panggil('KEYIN', 'GET', `/api/ringkasan/homeroom?dari=${dari}&hingga=${hingga}${ting ? '&tingkatan=' + ting : ''}`)).d.senarai;
    for (const x of h) {
      const jumlah = (jenis) => rekod.filter((r2) => r2.jenis === jenis && r2.p.homeroom === x.nama && dalam(r2, dari, hingga, ting)).reduce((s, r2) => s + r2.mata, 0);
      assert.deepEqual([x.demerit, x.merit], [jumlah('demerit'), jumlah('merit')], x.nama);
    }
    assert.equal(h.find((x) => x.nama === 'CG SATU').bil_pelajar, 2);
  }
  const ali = pelajar[0];
  const prof = (await panggil('PEMERHATI', 'GET', `/api/pelajar/${ali.id}/profil`)).d;
  const jumlah = (jenis) => rekod.filter((r) => r.jenis === jenis && r.p.id === ali.id).reduce((s, r) => s + r.mata, 0);
  assert.deepEqual([prof.demerit.mata, prof.merit.mata, prof.bersih], [jumlah('demerit'), jumlah('merit'), jumlah('merit') - jumlah('demerit')]);
  assert.equal(prof.sejarah.length, rekod.filter((r) => r.p.id === ali.id).length);
});

test('CSV: BOM, petikan dan perlindungan formula', () => {
  const s = csv([['a', 'A'], ['b', 'B']], [{ a: '=HYPERLINK("x")', b: -5 }, { a: '@cmd', b: 'satu, "dua"\ntiga' }, { a: '+1', b: null }]);
  assert.ok(s.startsWith('﻿A,B\r\n'));
  assert.ok(s.includes(`"'=HYPERLINK(""x"")",-5`));
  assert.ok(s.includes(`'@cmd,"satu, ""dua""\ntiga"`));
  assert.ok(s.includes(`'+1,\r\n`));
});

test('export: semua role boleh; catatan formula dinyahaktifkan; direkod dalam audit', async () => {
  const { panggil, mentah, murid, kes } = await sedia();
  await panggil('KEYIN', 'POST', '/api/demerit', { pelajar_id: murid('A001').id, tarikh: '2026-12-09', kesalahan: [kes[0].id], catatan: '=1+1' });
  for (const path of ['/api/export/rekod?jenis=demerit', '/api/export/rekod?jenis=merit', '/api/export/analisis', '/api/export/homeroom']) {
    const r = await mentah('PEMERHATI', 'GET', path);
    assert.equal(r.status, 200, path);
    assert.match(r.headers.get('content-disposition'), /attachment; filename=".+\.csv"/);
    const t = await r.text();
    if (path.endsWith('demerit')) assert.ok(t.includes("'=1+1") && t.includes('A001'));
  }
  const log = (await panggil('ADMIN', 'GET', '/api/audit?tindakan=EXPORT')).d;
  assert.equal(log.senarai.length, 4);
  assert.equal((await panggil('ADMIN', 'GET', '/api/audit?emel=keyin@contoh.my&tindakan=REKOD_CIPTA')).d.senarai.length, 1);
  assert.equal((await panggil('ADMIN', 'GET', '/api/audit?dari=2027-01-01')).d.senarai.length, 0);
  assert.ok((await panggil('ADMIN', 'GET', '/api/audit?dari=2026-12-09&hingga=2026-12-09')).d.senarai.length > 0);
});

test('matriks role dan akses tanpa log masuk bagi laluan baharu', async () => {
  const { mentah, murid, sesi } = await sedia();
  const id = murid('A001').id;
  const semua = ['/api/analisis/kesalahan', '/api/ringkasan/homeroom', `/api/pelajar/${id}/profil`, '/api/export/analisis'];
  const adminSahaja = [['GET', '/api/audit'], ['GET', '/api/tetapan'], ['PUT', '/api/tetapan'], ['GET', '/api/export/penuh'], ['GET', '/api/backup/jadual/pelajar'],
    ['POST', '/api/backup/drive?nama=pelajar.csv'], ['POST', '/api/backup/drive/selesai'], ['GET', '/api/kekal'], ['DELETE', `/api/pelajar/${id}/kekal`],
    ['POST', `/api/sesi/${sesi.id}/naik-tingkatan`], ['GET', `/api/sesi/${sesi.id}/tanpa-penempatan`]];
  for (const path of semua) {
    assert.equal((await mentah(null, 'GET', path)).status, 401, path);
    for (const r of ROLE) assert.equal((await mentah(r, 'GET', path)).status, 200, r + path);
  }
  for (const [kaedah, path] of adminSahaja) {
    assert.equal((await mentah(null, kaedah, path)).status, 401, path);
    for (const r of ROLE.slice(1)) assert.equal((await mentah(r, kaedah, path)).status, 403, `${r} ${kaedah} ${path}`);
  }
});

test('tahun baharu: naik tingkatan, import ke sesi dirancang, tukar sesi, sesi lama baca sahaja', async () => {
  const { panggil, murid, kes, sesi } = await sedia();
  const rekod = (await panggil('KEYIN', 'POST', '/api/demerit', { pelajar_id: murid('A001').id, tarikh: '2026-12-09', kesalahan: [kes[0].id] })).d.id;
  const baru = (await panggil('ADMIN', 'POST', '/api/sesi', { nama: '2027' })).d.sesi;
  assert.equal((await panggil('ADMIN', 'POST', `/api/sesi/${sesi.id}/naik-tingkatan`)).d.ralat, 'sesi-bukan-rancang');
  assert.deepEqual((await panggil('ADMIN', 'POST', `/api/sesi/${baru.id}/naik-tingkatan`)).d, { naik: 3, tamat: 1 });
  // ulang: tiada pendua, tiada lagi yang tamat
  assert.equal((await panggil('ADMIN', 'POST', `/api/sesi/${baru.id}/naik-tingkatan`)).s, 200);
  assert.equal((await panggil('ADMIN', 'GET', `/api/sesi/${baru.id}/tanpa-penempatan`)).d.senarai.length, 3);
  const imp = await panggil('ADMIN', 'POST', '/api/import/jalan', { sesi_id: baru.id, baris: [
    { tingkatan: 3, no_maktab: 'A001', nama: 'Ali', homeroom: 'CG BAHARU', kelas: '1' }, { tingkatan: 1, no_maktab: 'B001', nama: 'Bedah', homeroom: 'CG KECIL', kelas: '1' }] });
  assert.equal(imp.s, 200);
  assert.equal((await panggil('ADMIN', 'GET', `/api/sesi/${baru.id}/tanpa-penempatan`)).d.senarai.length, 2);
  assert.equal((await panggil('ADMIN', 'POST', `/api/sesi/${baru.id}/aktifkan`)).d.ralat, 'sudah-ada-sesi-aktif');
  assert.equal((await panggil('ADMIN', 'POST', `/api/sesi/${baru.id}/aktifkan`, { tutup_lama: true })).s, 200);
  const senarai = (await panggil('ADMIN', 'GET', '/api/sesi')).d.senarai;
  assert.deepEqual(senarai.map((s) => [s.nama, s.status]), [['2027', 'AKTIF'], ['2026', 'TUTUP']]);
  const roster = (await panggil('ADMIN', 'GET', '/api/pelajar/roster')).d.senarai;
  assert.deepEqual(roster.map((x) => [x.no_maktab, x.tingkatan]).sort(), [['A001', 3], ['A002', 3], ['A003', 4], ['B001', 1]]);
  // rekod lama boleh dilihat tetapi tidak boleh diubah
  assert.equal((await panggil('PEMERHATI', 'GET', '/api/demerit/' + rekod)).s, 200);
  assert.equal((await panggil('ADMIN', 'DELETE', '/api/demerit/' + rekod)).d.ralat, 'sesi-ditutup');
  assert.equal((await panggil('ADMIN', 'POST', '/api/import/jalan', { sesi_id: sesi.id, baris: [{ tingkatan: 1, no_maktab: 'C001', nama: 'C' }] })).d.ralat, 'sesi-ditutup');
  const id = roster.find((x) => x.no_maktab === 'A001').id;
  assert.equal((await panggil('ADMIN', 'GET', `/api/pelajar/${id}/profil`)).d.sejarah.length, 0);
  assert.equal((await panggil('ADMIN', 'GET', `/api/pelajar/${id}/profil?skop=semua`)).d.sejarah.length, 1);
  assert.equal((await panggil('ADMIN', 'GET', `/api/analisis/kesalahan?sesi=${sesi.id}&dari=2026-12-01&hingga=2026-12-31`)).d.senarai.length, 1);
});

test('backup: halaman jadual tanpa token Drive; fail masuk Backup/<tarikh>; hanya 12 disimpan', async () => {
  const { panggil, mentah, g, sambungDrive, repo } = await sedia();
  await sambungDrive();
  const t = (await panggil('ADMIN', 'GET', '/api/backup/jadual/tetapan')).d;
  assert.ok(t.baris.length > 0 && !t.baris.some((x) => x.kunci === 'drive_refresh_token_enc'));
  assert.equal((await panggil('ADMIN', 'GET', '/api/backup/jadual/pelajar')).d.baris.length, 4);
  assert.equal((await panggil('ADMIN', 'GET', '/api/backup/jadual/sesi_login')).s, 404);
  const induk = await repo.nilaiTetapan('drive_folder_backup');
  for (let i = 10; i < 23; i++) g.fail.set('lama' + i, { name: `2025-01-${i}`, parents: [induk], trashed: false });
  const isi = new TextEncoder().encode('a,b\r\n1,2\r\n');
  assert.equal((await mentah('ADMIN', 'POST', '/api/backup/drive?nama=pelajar.csv', isi)).status, 201);
  assert.equal((await mentah('ADMIN', 'POST', '/api/backup/drive?nama=pelajar.csv', isi)).status, 201);
  assert.equal((await mentah('ADMIN', 'POST', '/api/backup/drive?nama=../x.csv', isi)).status, 400);
  assert.equal((await panggil('ADMIN', 'POST', '/api/backup/drive/selesai')).s, 200);
  const folder = [...g.fail.values()].filter((f) => f.parents?.includes(induk));
  assert.equal(folder.length, 12);
  assert.ok(folder.some((f) => f.name === '2026-12-09'));
  assert.equal([...g.fail.values()].filter((f) => f.name === 'pelajar.csv').length, 1, 'diganti, bukan pendua');
  const semak = (await panggil('ADMIN', 'GET', '/api/setup/status')).d.semakan.find((x) => x.id === 'backup');
  assert.equal(semak.status, 'ok');
});

test('padam kekal: hanya yang melebihi tempoh, perlu taip PADAM, rekod dan fail Drive hilang, audit tanpa nama', async () => {
  const { panggil, mentah, g, murid, kes, sambungDrive, db } = await sedia();
  await sambungDrive();
  const ali = murid('A001'), abu = murid('A002');
  const rekod = (await panggil('KEYIN', 'POST', '/api/demerit', { pelajar_id: ali.id, tarikh: '2026-12-09', kesalahan: [kes[0].id] })).d.id;
  const gambar = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  assert.equal((await mentah('KEYIN', 'POST', `/api/gambar?jenis=demerit&rekod=${rekod}`, gambar)).status, 201);
  await panggil('ADMIN', 'POST', `/api/pelajar/${ali.id}/keluar`, { tarikh: '2025-01-15' });
  await panggil('ADMIN', 'POST', `/api/pelajar/${abu.id}/keluar`, { tarikh: '2026-11-01' });
  const calon = (await panggil('ADMIN', 'GET', '/api/kekal')).d;
  assert.deepEqual(calon.senarai.map((x) => [x.no_maktab, x.bil_rekod]), [['A001', 1]]);
  assert.equal((await panggil('ADMIN', 'DELETE', `/api/pelajar/${abu.id}/kekal`, { sahkan: 'PADAM' })).d.ralat, 'belum-layak-dipadam');
  assert.equal((await panggil('ADMIN', 'DELETE', `/api/pelajar/${murid('A003').id}/kekal`, { sahkan: 'PADAM' })).d.ralat, 'belum-layak-dipadam');
  assert.equal((await panggil('ADMIN', 'DELETE', `/api/pelajar/${ali.id}/kekal`, { sahkan: 'padam' })).d.ralat, 'pengesahan-salah');
  const failGambar = () => [...g.fail.values()].filter((f) => f.name.startsWith('demerit_')).length;
  assert.equal(failGambar(), 1);
  assert.deepEqual((await panggil('ADMIN', 'DELETE', `/api/pelajar/${ali.id}/kekal`, { sahkan: 'PADAM' })).d, { selesai: true, fail_dipadam: 1 });
  assert.equal(failGambar(), 0);
  for (const sql of ['SELECT COUNT(*) AS c FROM pelajar WHERE id = ?', 'SELECT COUNT(*) AS c FROM rekod_demerit WHERE pelajar_id = ?', 'SELECT COUNT(*) AS c FROM penempatan WHERE pelajar_id = ?']) {
    assert.equal((await db.prepare(sql).bind(ali.id).first()).c, 0, sql);
  }
  assert.equal((await db.prepare(`SELECT COALESCE(SUM(bil), 0) AS c FROM jumlah_rekod`).first()).c, 0);
  const a = await db.prepare(`SELECT * FROM log_audit WHERE tindakan = 'PADAM_KEKAL'`).first();
  assert.ok(!a.butiran.includes('Ali') && !a.butiran.includes('A001'));
});

test('tetapan: emel hubungan dipaparkan di /privasi (di-escape)', async () => {
  const { panggil, repo } = await sedia();
  assert.equal((await panggil('ADMIN', 'PUT', '/api/tetapan', { emel_hubungan: 'bukan-emel' })).s, 400);
  assert.equal((await panggil('ADMIN', 'PUT', '/api/tetapan', { tempoh_simpan_bulan: 0 })).s, 400);
  assert.equal((await panggil('ADMIN', 'PUT', '/api/tetapan', { emel_hubungan: 'unit@contoh.my', tempoh_simpan_bulan: 24 })).d.tempoh_simpan_bulan, 24);
  const ASSETS = { fetch: async () => new Response('<p>Untuk menyemak, hubungi Admin Unit Asrama MRSM Parit.</p>', { headers: { 'content-type': 'text/html' } }) };
  const r = await handle(req('/privasi'), { ...env, ASSETS }, { repo, now: NOW });
  assert.match(await r.text(), /mailto:unit@contoh\.my/);
});

test('pembersihan semasa log masuk: sesi tamat dan audit lebih 24 bulan dipadam', async () => {
  const { repo, db } = await sedia();
  await db.prepare(`INSERT INTO log_audit (masa, tindakan) VALUES ('2024-01-01T00:00:00Z', 'LAMA')`).run();
  await db.prepare(`INSERT INTO sesi_login (token_hash, pengguna_id, dicipta_pada, tamat_pada) VALUES ('x', 1, '2020-01-01', '2020-01-02')`).run();
  await masukSebagai(repo, 'ADMIN');
  assert.equal((await db.prepare(`SELECT COUNT(*) AS c FROM log_audit WHERE tindakan = 'LAMA'`).first()).c, 0);
  assert.equal((await db.prepare(`SELECT COUNT(*) AS c FROM sesi_login WHERE token_hash = 'x'`).first()).c, 0);
});
