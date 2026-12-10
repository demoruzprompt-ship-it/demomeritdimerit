// Fasa 3: rekod merit dan demerit, senarai rujukan, matriks role, dengan SQL sebenar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dbBaharu } from './d1-sqlite.js';
import { LANGKAH } from '../src/skema.js';
import { dengan, masukSebagai } from './pembantu.js';

async function sedia() {
  const { db, repo } = await dbBaharu();
  const k = {};
  for (const r of ['ADMIN', 'KEYIN_PADAM', 'KEYIN', 'PEMERHATI']) k[r] = await masukSebagai(repo, r);
  const panggil = async (siapa, kaedah, path, badan) => {
    const r = await dengan(repo, k[siapa] ?? siapa, kaedah, path, badan);
    return { s: r.status, d: await r.json() };
  };
  const sesi = (await panggil('ADMIN', 'POST', '/api/sesi', { nama: '2027' })).d.sesi;
  await panggil('ADMIN', 'POST', `/api/sesi/${sesi.id}/aktifkan`);
  await panggil('ADMIN', 'POST', '/api/import/jalan', { baris: [
    { tingkatan: 2, no_maktab: 'A001', nama: 'Ali', homeroom: 'CG SATU', kelas: '1' },
    { tingkatan: 3, no_maktab: 'A002', nama: 'Abu', homeroom: 'CG DUA', kelas: '2' }] });
  const roster = (await panggil('ADMIN', 'GET', '/api/pelajar/roster')).d.senarai;
  const [ali, abu] = ['A001', 'A002'].map((n) => roster.find((x) => x.no_maktab === n));
  const kes = (await panggil('ADMIN', 'GET', '/api/jenis-kesalahan')).d.senarai;
  const id = (kod) => kes.find((x) => x.kod === kod).id;
  const merit = (await panggil('ADMIN', 'GET', '/api/jenis-merit')).d.senarai;
  const demerit = (lebih = {}) => ({ pelajar_id: ali.id, tarikh: '2026-12-09', kesalahan: [id('K01')], ...lebih });
  const rekodMerit = (lebih = {}) => ({ pelajar_id: ali.id, tarikh: '2026-12-09', aktiviti: 'Gotong-royong', jenis_merit_id: merit[0].id, ...lebih });
  return { db, repo, panggil, ali, abu, id, kes, merit, demerit, rekodMerit };
}

test('demerit berbilang kesalahan: jumlah dan nama dikira server, nilai palsu diabaikan', async () => {
  const { panggil, id, kes, demerit } = await sedia();
  const kod = ['K01', 'K14', 'K04'];
  const jangka = kod.reduce((s, x) => s + kes.find((k) => k.kod === x).mata, 0);
  const r = await panggil('KEYIN', 'POST', '/api/demerit', demerit({ kesalahan: kod.map(id), catatan: 'JDM surau', jumlah_mata: 1, dikeyin_oleh: 999 }));
  assert.equal(r.s, 201);
  assert.equal(r.d.jumlah_mata, jangka);
  const b = (await panggil('PEMERHATI', 'GET', '/api/demerit/' + r.d.id)).d;
  assert.equal(b.item.length, 3);
  assert.equal(b.rekod.pelapor_nama, 'Pengguna KEYIN');
  assert.deepEqual([b.rekod.tingkatan, b.rekod.homeroom, b.rekod.kelas], [2, 'CG SATU', '1']);
});

test('validasi: tarikh esok, catatan wajib, tanpa kesalahan, kesalahan pendua, pelajar keluar', async () => {
  const { panggil, id, kes, demerit, rekodMerit, ali } = await sedia();
  const cuba = async (lebih) => (await panggil('KEYIN', 'POST', '/api/demerit', demerit(lebih))).d.ralat;
  assert.equal(await cuba({ tarikh: '2026-12-10' }), 'tarikh-masa-depan');
  assert.equal(await cuba({ kesalahan: [kes.find((k) => k.wajib_catatan).id] }), 'catatan-wajib');
  assert.equal(await cuba({ kesalahan: [] }), 'kesalahan-tidak-sah');
  assert.equal(await cuba({ kesalahan: [id('K01'), id('K01')] }), 'kesalahan-tidak-sah');
  assert.equal(await cuba({ kesalahan: [9999] }), 'kesalahan-tidak-sah');
  assert.equal(await cuba({ pelajar_id: 9999 }), 'pelajar-tidak-aktif');
  assert.equal((await panggil('KEYIN', 'POST', '/api/merit', rekodMerit({ aktiviti: ' ' }))).d.ralat, 'aktiviti-tidak-sah');
  assert.equal((await panggil('KEYIN', 'POST', '/api/merit', rekodMerit({ jenis_merit_id: 99 }))).d.ralat, 'tahap-tidak-sah');
  await panggil('ADMIN', 'POST', `/api/pelajar/${ali.id}/keluar`, { tarikh: '2026-12-01' });
  assert.equal(await cuba({}), 'pelajar-tidak-aktif');
});

test('matriks role: R-04 tidak boleh cipta; R-03 tidak boleh edit atau padam; hanya Admin pulih', async () => {
  const { panggil, demerit, rekodMerit } = await sedia();
  for (const [jenis, badan] of [['demerit', demerit()], ['merit', rekodMerit()]]) {
    assert.equal((await panggil('PEMERHATI', 'POST', `/api/${jenis}`, badan)).s, 403);
    const { id } = (await panggil('KEYIN', 'POST', `/api/${jenis}`, badan)).d;
    for (const siapa of ['KEYIN', 'PEMERHATI']) {
      assert.equal((await panggil(siapa, 'PUT', `/api/${jenis}/${id}`, badan)).s, 403);
      assert.equal((await panggil(siapa, 'DELETE', `/api/${jenis}/${id}`)).s, 403);
    }
    assert.equal((await panggil('KEYIN_PADAM', 'DELETE', `/api/${jenis}/${id}`)).s, 200);
    assert.equal((await panggil('ADMIN', 'GET', `/api/${jenis}/${id}`)).s, 404);
    assert.equal((await panggil('KEYIN_PADAM', 'POST', `/api/${jenis}/${id}/pulih`)).s, 403);
    assert.equal((await panggil('KEYIN_PADAM', 'GET', '/api/dipadam')).s, 403);
    assert.equal((await panggil('ADMIN', 'GET', '/api/dipadam')).d.senarai.some((x) => x.id === id), true);
    assert.equal((await panggil('ADMIN', 'POST', `/api/${jenis}/${id}/pulih`)).s, 200);
    assert.equal((await panggil('PEMERHATI', 'GET', `/api/${jenis}/${id}`)).s, 200);
  }
  assert.equal((await panggil('md_sesi=x', 'GET', '/api/demerit')).s, 401);
  for (const siapa of ['KEYIN_PADAM', 'KEYIN', 'PEMERHATI']) {
    assert.equal((await panggil(siapa, 'POST', '/api/jenis-kesalahan', { nama: 'X', kategori: 'RINGAN', mata: 1 })).s, 403);
    assert.equal((await panggil(siapa, 'PUT', '/api/jenis-merit/1', { mata: 1 })).s, 403);
  }
});

test('ubah mata tidak mengubah rekod lama, termasuk selepas edit; jenis dinyahaktif ditolak untuk rekod baharu', async () => {
  const { panggil, id, kes, demerit, abu } = await sedia();
  const mata = (kod) => kes.find((k) => k.kod === kod).mata;
  const r = (await panggil('KEYIN', 'POST', '/api/demerit', demerit())).d;
  assert.equal((await panggil('ADMIN', 'PUT', '/api/jenis-kesalahan/' + id('K01'), { mata: 99 })).d.jenis.mata, 99);
  assert.equal((await panggil('ADMIN', 'GET', '/api/demerit/' + r.id)).d.rekod.jumlah_mata, mata('K01'));
  const e = (await panggil('KEYIN_PADAM', 'PUT', '/api/demerit/' + r.id, demerit({ kesalahan: [id('K01'), id('K05')], catatan: 'edit' }))).d;
  assert.equal(e.jumlah_mata, mata('K01') + mata('K05'), 'item lama kekal dengan mata asal');
  assert.equal((await panggil('KEYIN', 'POST', '/api/demerit', demerit())).d.jumlah_mata, 99);
  await panggil('ADMIN', 'PUT', '/api/jenis-kesalahan/' + id('K01'), { aktif: 0 });
  assert.equal((await panggil('KEYIN', 'POST', '/api/demerit', demerit())).d.ralat, 'kesalahan-tidak-sah');
  assert.equal((await panggil('KEYIN_PADAM', 'PUT', '/api/demerit/' + r.id, demerit())).s, 200, 'rekod lama masih boleh diedit');
  const pindah = await panggil('KEYIN_PADAM', 'PUT', '/api/demerit/' + r.id, demerit({ pelajar_id: abu.id }));
  assert.equal(pindah.s, 200);
  assert.equal((await panggil('ADMIN', 'GET', '/api/demerit/' + r.id)).d.rekod.homeroom, 'CG DUA');
  const baru = await panggil('ADMIN', 'POST', '/api/jenis-kesalahan', { nama: 'Baharu', kategori: 'RINGAN', mata: 10 });
  assert.equal(baru.d.jenis.kod, 'K28');
  assert.equal((await panggil('ADMIN', 'POST', '/api/jenis-merit', { nama: 'ringan', mata: 5 })).s, 409);
});

test('senarai, penapis dan ringkasan: rekod dipadam tidak dikira', async () => {
  const { panggil, kes, merit, demerit, rekodMerit, abu } = await sedia();
  const m1 = kes.find((k) => k.kod === 'K01').mata;
  await panggil('KEYIN', 'POST', '/api/demerit', demerit({ tarikh: '2026-11-01' }));
  const b = (await panggil('KEYIN', 'POST', '/api/demerit', demerit({ pelajar_id: abu.id }))).d;
  await panggil('KEYIN', 'POST', '/api/merit', rekodMerit());
  const s = async (q) => (await panggil('PEMERHATI', 'GET', '/api/demerit' + q)).d.jumlah;
  assert.equal(await s(''), 2);
  assert.equal(await s('?tingkatan=3'), 1);
  assert.equal(await s('?q=abu'), 1);
  assert.equal(await s('?dari=2026-12-01'), 1);
  assert.equal(await s('?hingga=2026-11-30'), 1);
  let r = (await panggil('PEMERHATI', 'GET', '/api/ringkasan/utama')).d;
  assert.deepEqual([r.demerit.bil, r.demerit.mata, r.demerit.bil_minggu, r.merit.mata], [2, 2 * m1, 1, merit[0].mata]);
  await panggil('ADMIN', 'DELETE', '/api/demerit/' + b.id);
  r = (await panggil('PEMERHATI', 'GET', '/api/ringkasan/utama')).d;
  assert.deepEqual([r.demerit.bil, r.demerit.mata, await s('')], [1, m1, 1]);
});

test('sesi ditutup: rekod hanya boleh dibaca; setiap tindakan diaudit tanpa nama pelajar', async () => {
  const { panggil, db, demerit } = await sedia();
  const { id } = (await panggil('KEYIN', 'POST', '/api/demerit', demerit())).d;
  await panggil('KEYIN_PADAM', 'PUT', '/api/demerit/' + id, demerit());
  await panggil('KEYIN_PADAM', 'DELETE', '/api/demerit/' + id);
  await panggil('ADMIN', 'POST', `/api/demerit/${id}/pulih`);
  const a = (await db.prepare(`SELECT tindakan, butiran FROM log_audit WHERE sasaran_id = ? ORDER BY id`).bind(id).all()).results;
  assert.deepEqual(a.map((x) => x.tindakan), ['REKOD_CIPTA', 'REKOD_EDIT', 'REKOD_PADAM', 'REKOD_PULIH']);
  assert.ok(!a.some((x) => (x.butiran || '').includes('Ali')));
  await db.prepare(`UPDATE sesi_akademik SET status = 'TUTUP'`).run();
  assert.equal((await panggil('ADMIN', 'DELETE', '/api/demerit/' + id)).d.ralat, 'sesi-ditutup');
  assert.equal((await panggil('ADMIN', 'GET', '/api/demerit/' + id)).s, 200);
});

// jumlah_rekod mesti sentiasa sama dengan kiraan sebenar daripada jadual rekod.
async function semakJumlah(db, bila) {
  for (const jenis of ['demerit', 'merit']) {
    const sebenar = await db.prepare(`SELECT COUNT(*) AS bil, COALESCE(SUM(jumlah_mata), 0) AS mata FROM rekod_${jenis} WHERE dipadam_pada IS NULL`).first();
    const simpan = (await db.prepare('SELECT COALESCE(SUM(bil), 0) AS bil, COALESCE(SUM(mata), 0) AS mata FROM jumlah_rekod WHERE jenis = ?').bind(jenis).first());
    assert.deepEqual(simpan, sebenar, `${jenis} selepas ${bila}`);
  }
}

test('jumlah tersimpan kekal tepat selepas cipta, edit, padam dan pulih', async () => {
  const { db, panggil, id, merit, demerit, rekodMerit } = await sedia();
  const a = (await panggil('KEYIN', 'POST', '/api/demerit', demerit())).d.id;
  const b = (await panggil('KEYIN', 'POST', '/api/merit', rekodMerit())).d.id;
  await panggil('KEYIN', 'POST', '/api/demerit', demerit());
  await semakJumlah(db, 'cipta');
  await panggil('ADMIN', 'PUT', '/api/demerit/' + a, demerit({ kesalahan: [id('K01'), id('K05')] }));
  await panggil('ADMIN', 'PUT', '/api/merit/' + b, rekodMerit({ jenis_merit_id: merit[1].id }));
  await semakJumlah(db, 'edit');
  await panggil('ADMIN', 'DELETE', '/api/demerit/' + a);
  await panggil('ADMIN', 'DELETE', '/api/merit/' + b);
  await semakJumlah(db, 'padam');
  assert.equal((await panggil('ADMIN', 'GET', '/api/merit')).d.jumlah, 0);
  await panggil('ADMIN', 'POST', `/api/demerit/${a}/pulih`);
  await semakJumlah(db, 'pulih');
  assert.equal((await panggil('ADMIN', 'GET', '/api/demerit')).d.jumlah, 2);
});

test('naik taraf pangkalan data sedia ada: jumlah diisi daripada rekod lama', async () => {
  const { db, panggil, demerit, rekodMerit } = await sedia();
  const a = (await panggil('KEYIN', 'POST', '/api/demerit', demerit())).d.id;
  await panggil('KEYIN', 'POST', '/api/demerit', demerit());
  await panggil('KEYIN', 'POST', '/api/merit', rekodMerit());
  await panggil('ADMIN', 'DELETE', '/api/demerit/' + a);
  // Kembalikan keadaan versi 4 (tanpa trigger dan jumlah), kemudian jalankan langkah versi 5.
  for (const j of ['demerit', 'merit']) for (const t of ['masuk', 'ubah_tolak', 'ubah_tambah', 'buang']) await db.prepare(`DROP TRIGGER tg_${j}_${t}`).run();
  await db.prepare('DROP TABLE jumlah_rekod').run();
  await db.batch(LANGKAH[4].map((s) => db.prepare(s)));
  await semakJumlah(db, 'naik taraf');
});
