// Fasa 2: sesi, homeroom, pelajar dan import, dengan SQL sebenar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dbBaharu } from './d1-sqlite.js';
import { dengan, masukSebagai } from './pembantu.js';

async function sedia({ sesi = true } = {}) {
  const { db, repo } = await dbBaharu();
  const admin = await masukSebagai(repo, 'ADMIN');
  const panggil = async (k, kaedah, path, badan) => {
    const r = await dengan(repo, k, kaedah, path, badan);
    return { s: r.status, d: await r.json() };
  };
  let sesiId = null;
  if (sesi) {
    sesiId = (await panggil(admin, 'POST', '/api/sesi', { nama: '2027' })).d.sesi.id;
    await panggil(admin, 'POST', `/api/sesi/${sesiId}/aktifkan`);
  }
  return { db, repo, admin, panggil, sesiId };
}
const baris = (no, lebih = {}) => ({ tingkatan: '2', no_maktab: no, nama: 'Pelajar ' + no, homeroom: 'CG SATU', kelas: '1', ...lebih });

test('sesi: cipta, pendua ditolak, tarikh disemak, hanya satu sesi aktif', async () => {
  const { admin, panggil } = await sedia({ sesi: false });
  const a = await panggil(admin, 'POST', '/api/sesi', { nama: '2027', tarikh_mula: '2027-01-04' });
  assert.equal(a.s, 201);
  assert.equal(a.d.sesi.status, 'RANCANG');
  assert.equal((await panggil(admin, 'POST', '/api/sesi', { nama: '2027' })).s, 409);
  assert.equal((await panggil(admin, 'POST', '/api/sesi', { nama: 'X', tarikh_mula: '2027-02-30' })).s, 400);
  assert.equal((await panggil(admin, 'POST', '/api/sesi', { nama: 'X', tarikh_mula: '2027-05-01', tarikh_tamat: '2027-01-01' })).d.ralat, 'tarikh-tamat-awal');
  assert.equal((await panggil(admin, 'POST', `/api/sesi/${a.d.sesi.id}/aktifkan`)).d.sesi.status, 'AKTIF');
  const b = await panggil(admin, 'POST', '/api/sesi', { nama: '2028' });
  assert.equal((await panggil(admin, 'POST', `/api/sesi/${b.d.sesi.id}/aktifkan`)).d.ralat, 'sudah-ada-sesi-aktif');
});

test('role: selain Admin hanya boleh membaca rujukan dan roster; tanpa sesi 401', async () => {
  const { repo, panggil, admin } = await sedia();
  for (const role of ['KEYIN_PADAM', 'KEYIN', 'PEMERHATI']) {
    const k = await masukSebagai(repo, role);
    for (const path of ['/api/sesi', '/api/homeroom', '/api/pelajar/roster']) assert.equal((await panggil(k, 'GET', path)).s, 200, role + path);
    for (const [m, path] of [['GET', '/api/pelajar'], ['POST', '/api/pelajar'], ['POST', '/api/sesi'], ['POST', '/api/sesi/1/aktifkan'], ['POST', '/api/homeroom'], ['PUT', '/api/homeroom/1'], ['PUT', '/api/pelajar/1'], ['POST', '/api/pelajar/1/keluar'], ['POST', '/api/import/jalan'], ['POST', '/api/import/pratonton']]) {
      assert.equal((await panggil(k, m, path, m === 'GET' ? undefined : {})).s, 403, `${role} ${m} ${path}`);
    }
  }
  assert.equal((await panggil('md_sesi=palsu', 'GET', '/api/pelajar/roster')).s, 401);
  assert.ok(admin);
});

test('pelajar: tambah, tingkatan homeroom disemak, edit, keluar hilang dari roster, aktifkan semula', async () => {
  const { admin, panggil } = await sedia();
  const h2 = (await panggil(admin, 'POST', '/api/homeroom', { tingkatan: 2, nama: 'CG SATU' })).d.homeroom;
  assert.equal((await panggil(admin, 'POST', '/api/homeroom', { tingkatan: 2, nama: 'CG SATU' })).s, 409);
  assert.equal((await panggil(admin, 'POST', '/api/pelajar', { no_maktab: 'ab100', nama: 'Ali', tingkatan: 3, homeroom_id: h2.id })).d.ralat, 'homeroom-tingkatan-beza');
  const a = await panggil(admin, 'POST', '/api/pelajar', { no_maktab: ' ab100 ', nama: 'Ali   Bin Abu', tingkatan: 2, homeroom_id: h2.id, kelas: '3' });
  assert.equal(a.s, 201);
  assert.deepEqual([a.d.pelajar.no_maktab, a.d.pelajar.nama, a.d.pelajar.homeroom, a.d.pelajar.kelas], ['AB100', 'Ali Bin Abu', 'CG SATU', '3']);
  assert.equal((await panggil(admin, 'POST', '/api/pelajar', { no_maktab: 'AB100', nama: 'Lain', tingkatan: 2 })).s, 409);
  const id = a.d.pelajar.id;
  const e = await panggil(admin, 'PUT', `/api/pelajar/${id}`, { nama: 'Ali B', tingkatan: 3, homeroom_id: null, kelas: '' });
  assert.deepEqual([e.d.pelajar.nama, e.d.pelajar.tingkatan, e.d.pelajar.homeroom_id, e.d.pelajar.kelas], ['Ali B', 3, null, null]);
  assert.equal((await panggil(admin, 'POST', `/api/pelajar/${id}/keluar`, { tarikh: '2099-01-01' })).d.ralat, 'tarikh-masa-depan');
  assert.equal((await panggil(admin, 'POST', `/api/pelajar/${id}/keluar`, { tarikh: '2026-12-01', sebab: 'Pindah' })).d.pelajar.status, 'KELUAR');
  assert.equal((await panggil(admin, 'GET', '/api/pelajar/roster')).d.senarai.length, 0);
  assert.equal((await panggil(admin, 'GET', '/api/pelajar?status=KELUAR')).d.jumlah, 1);
  assert.equal((await panggil(admin, 'PUT', `/api/pelajar/${id}`, { status: 'AKTIF' })).d.pelajar.tarikh_keluar, null);
  assert.equal((await panggil(admin, 'GET', '/api/pelajar/roster')).d.senarai.length, 1);
});

test('carian pelajar: % dan _ dianggap teks biasa', async () => {
  const { admin, panggil } = await sedia();
  await panggil(admin, 'POST', '/api/import/jalan', { baris: [baris('A001'), baris('A002', { nama: 'Seratus 100%' })] });
  assert.equal((await panggil(admin, 'GET', '/api/pelajar?q=%25')).d.jumlah, 1);
  assert.equal((await panggil(admin, 'GET', '/api/pelajar?q=_')).d.jumlah, 0);
  assert.equal((await panggil(admin, 'GET', '/api/pelajar?q=a00')).d.jumlah, 2);
});

test('import: padanan No Maktab, homeroom dicipta sekali, ulang tanpa pendua, KELUAR dilangkau, ralat bernombor baris', async () => {
  const { admin, panggil, db } = await sedia();
  const fail = [baris('A001'), baris('a002'), baris('A003', { homeroom: 'CG DUA' }), baris('A001', { nama: 'Pendua' }), baris('A004', { tingkatan: '9' })];
  const pra = (await panggil(admin, 'POST', '/api/import/pratonton', { baris: fail })).d;
  assert.deepEqual([pra.baharu, pra.dikemas, pra.pendua.length, pra.ralat_baris], [3, 0, 1, [{ baris: 5, ralat: 'tingkatan-tidak-sah' }]]);
  assert.equal((await db.prepare('SELECT COUNT(*) AS c FROM pelajar').first()).c, 0, 'pratonton tidak menulis');
  const r1 = (await panggil(admin, 'POST', '/api/import/jalan', { baris: fail })).d;
  assert.deepEqual([r1.baharu, r1.dikemas], [3, 0]);
  const hr = (await panggil(admin, 'GET', '/api/homeroom')).d.senarai;
  assert.deepEqual(hr.map((h) => [h.nama, h.bil_pelajar]), [['CG DUA', 1], ['CG SATU', 2]]);
  const roster = (await panggil(admin, 'GET', '/api/pelajar/roster')).d.senarai;
  const a3 = roster.find((x) => x.no_maktab === 'A003');
  await panggil(admin, 'POST', `/api/pelajar/${a3.id}/keluar`, { tarikh: '2026-12-01' });
  const r2 = (await panggil(admin, 'POST', '/api/import/jalan', { baris: [baris('A001', { nama: 'Nama Baharu', kelas: '5' }), baris('A002'), baris('A003', { nama: 'Tidak patut' })] })).d;
  assert.deepEqual([r2.baharu, r2.dikemas, r2.dilangkau.map((x) => x.sebab)], [0, 2, ['KELUAR']]);
  assert.equal((await db.prepare('SELECT COUNT(*) AS c FROM pelajar').first()).c, 3);
  assert.equal((await db.prepare('SELECT COUNT(*) AS c FROM penempatan').first()).c, 3);
  assert.equal((await db.prepare('SELECT COUNT(*) AS c FROM homeroom').first()).c, 2);
  assert.equal((await db.prepare(`SELECT nama FROM pelajar WHERE no_maktab = 'A001'`).first()).nama, 'Nama Baharu');
  assert.notEqual((await db.prepare(`SELECT nama FROM pelajar WHERE no_maktab = 'A003'`).first()).nama, 'Tidak patut');
});

test('import: tanpa sesi aktif ditolak; lebih 100 baris ditolak; satu kelompok jauh di bawah 50 pertanyaan', async () => {
  const tanpa = await sedia({ sesi: false });
  assert.equal((await tanpa.panggil(tanpa.admin, 'POST', '/api/import/jalan', { baris: [baris('A001')] })).d.ralat, 'tiada-sesi-aktif');
  const { admin, panggil, db } = await sedia();
  const seratus = Array.from({ length: 101 }, (_, i) => baris('B' + String(i).padStart(3, '0')));
  assert.equal((await panggil(admin, 'POST', '/api/import/jalan', { baris: seratus })).s, 413);
  db.bilPertanyaan = 0;
  assert.equal((await panggil(admin, 'POST', '/api/import/jalan', { baris: seratus.slice(0, 100) })).d.baharu, 100);
  assert.ok(db.bilPertanyaan < 15, 'pertanyaan: ' + db.bilPertanyaan);
});

// Fail sampel mengandungi data pelajar sebenar dan sengaja tidak ada dalam Git: ujian dilangkau jika tiada.
const SAMPEL = new URL('../docs/import-sample-pelajar.csv', import.meta.url);
test('import fail sampel: 465 pelajar, 14 homeroom setiap tingkatan, import kali kedua semua dikemas kini', { skip: !existsSync(SAMPEL) }, async () => {
  const { huraiImport } = await import('../public/hurai.js');
  const { baris: semua, ralat } = huraiImport(readFileSync(SAMPEL, 'utf8'));
  assert.equal(ralat, undefined);
  assert.equal(semua.length, 465);
  const { admin, panggil, db } = await sedia();
  for (const pusingan of [1, 2]) {
    let baharu = 0, dikemas = 0;
    for (let i = 0; i < semua.length; i += 100) {
      const r = (await panggil(admin, 'POST', '/api/import/jalan', { baris: semua.slice(i, i + 100) })).d;
      baharu += r.baharu; dikemas += r.dikemas;
      assert.equal(r.ralat_baris.length, 0);
    }
    assert.deepEqual([baharu, dikemas], pusingan === 1 ? [465, 0] : [0, 465]);
  }
  const ting = (await db.prepare('SELECT tingkatan, COUNT(*) AS c FROM penempatan GROUP BY tingkatan ORDER BY tingkatan').all()).results.map((x) => [x.tingkatan, x.c]);
  assert.deepEqual(ting, [[2, 170], [3, 155], [4, 140]]);
  const hr = (await db.prepare('SELECT tingkatan, COUNT(*) AS c FROM homeroom GROUP BY tingkatan ORDER BY tingkatan').all()).results.map((x) => x.c);
  assert.deepEqual(hr, [14, 14, 14]);
});
