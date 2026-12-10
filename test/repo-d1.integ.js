// Ujian integrasi SQL terhadap D1 tempatan (SQLite workerd) melalui wrangler getPlatformProxy.
// Jalankan: npm run test:d1. Tiada rangkaian luar; pangkalan data sementara, tidak disimpan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getPlatformProxy } from 'wrangler';
import { repoD1 } from '../src/repo.js';
import { pastikanSkema, LANGKAH, _setSemula } from '../src/skema.js';
import { SEED_KESALAHAN, SEED_MERIT } from '../src/seed.js';

const proksi = await getPlatformProxy({ configPath: 'wrangler.uji.toml', persist: false });
const db = proksi.env.DB;
test.after(() => proksi.dispose());

const ada = (sql, ...p) => db.prepare(sql).bind(...p).first();
const jalan = (sql, ...p) => db.prepare(sql).bind(...p).run();
const tolak = async (sql, ...p) => { await assert.rejects(jalan(sql, ...p)); };
const versi = async () => Number((await ada(`SELECT nilai FROM tetapan WHERE kunci = 'skema_versi'`)).nilai);

test('skema memasang dirinya berperingkat: sah dengan bajet kecil, lengkap selepas beberapa panggilan', async () => {
  _setSemula();
  let panggilan = 0;
  while (!(await pastikanSkema(db, 40))) { panggilan++; assert.ok(panggilan < 5, 'terlalu banyak peringkat'); }
  assert.ok(panggilan >= 1, 'bajet 40 memerlukan lebih satu permintaan pada pangkalan data kosong');
  assert.equal(await versi(), LANGKAH.length);
});

test('skema: panggilan berulang dan serentak selamat; semua 17 jadual wujud', async () => {
  _setSemula();
  await Promise.all([pastikanSkema(db), pastikanSkema(db)]);
  assert.equal(await versi(), LANGKAH.length);
  const jadual = (await db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'`).all()).results.map((r) => r.name).sort();
  assert.deepEqual(jadual, ['gambar', 'homeroom', 'jenis_kesalahan', 'jenis_merit', 'jumlah_rekod', 'kaunter_had', 'log_audit', 'oauth_state', 'pelajar',
    'penempatan', 'pengguna', 'rekod_demerit', 'rekod_demerit_item', 'rekod_merit', 'sesi_akademik', 'sesi_login', 'tetapan']);
});

test('skema dijalankan dua kali dari awal: semua langkah idempoten, tiada pendua seed', async () => {
  const sebelum = (await ada('SELECT COUNT(*) AS c FROM jenis_kesalahan')).c;
  for (let pusingan = 0; pusingan < 2; pusingan++) for (const langkah of LANGKAH) await db.batch(langkah.map((s) => db.prepare(s)));
  assert.equal((await ada('SELECT COUNT(*) AS c FROM jenis_kesalahan')).c, sebelum);
  assert.equal((await ada('SELECT COUNT(*) AS c FROM jenis_merit')).c, SEED_MERIT.length);
});

test('seed: 27 kesalahan, 2 merit, tetapan lalai; nilai tepat mengikut BSD', async () => {
  const kes = (await db.prepare('SELECT kod, nama, kategori, mata, wajib_catatan, aktif, susunan FROM jenis_kesalahan ORDER BY kod').all()).results;
  assert.equal(kes.length, 27);
  assert.deepEqual(kes.map(({ kod, nama, kategori, mata, wajib_catatan }) => ({ kod, nama, kategori, mata, wajib_catatan })),
    SEED_KESALAHAN.map(({ kod, nama, kategori, mata, wajib_catatan }) => ({ kod, nama, kategori, mata, wajib_catatan })));
  assert.ok(kes.every((k) => k.aktif === 1));
  assert.deepEqual((await db.prepare('SELECT nama, mata FROM jenis_merit ORDER BY susunan').all()).results, [{ nama: 'RINGAN', mata: 20 }, { nama: 'SEDERHANA', mata: 40 }]);
  assert.equal((await ada(`SELECT nilai FROM tetapan WHERE kunci = 'hari_sesi_lalai'`)).nilai, '7');
  assert.equal((await ada(`SELECT nilai FROM tetapan WHERE kunci = 'tempoh_simpan_bulan'`)).nilai, '12');
  assert.match((await ada(`SELECT nilai FROM tetapan WHERE kunci = 'nama_sistem'`)).nilai, /MRSM Parit/);
});

test('seed idempoten tidak menimpa suntingan Admin', async () => {
  await jalan(`UPDATE jenis_kesalahan SET mata = 25, aktif = 0 WHERE kod = 'K01'`);
  await jalan(`UPDATE jenis_merit SET mata = 30 WHERE nama = 'RINGAN'`);
  await db.batch(LANGKAH.at(-1).map((s) => db.prepare(s)));
  assert.deepEqual(await ada(`SELECT mata, aktif FROM jenis_kesalahan WHERE kod = 'K01'`), { mata: 25, aktif: 0 });
  assert.equal((await ada(`SELECT mata FROM jenis_merit WHERE nama = 'RINGAN'`)).mata, 30);
  await jalan(`UPDATE jenis_kesalahan SET mata = 20, aktif = 1 WHERE kod = 'K01'`);
  await jalan(`UPDATE jenis_merit SET mata = 20 WHERE nama = 'RINGAN'`);
});

test('kekangan: hanya satu sesi AKTIF, nama sesi unik, status sah', async () => {
  await jalan(`INSERT INTO sesi_akademik (nama, status) VALUES ('2027', 'AKTIF')`);
  await tolak(`INSERT INTO sesi_akademik (nama, status) VALUES ('2028', 'AKTIF')`);
  await jalan(`INSERT INTO sesi_akademik (nama, status) VALUES ('2028', 'RANCANG')`);
  await jalan(`INSERT INTO sesi_akademik (nama, status) VALUES ('2026', 'TUTUP')`);
  await jalan(`INSERT INTO sesi_akademik (nama, status) VALUES ('2025', 'TUTUP')`); // banyak TUTUP dibenarkan
  await tolak(`INSERT INTO sesi_akademik (nama) VALUES ('2027')`);
  await tolak(`INSERT INTO sesi_akademik (nama, status) VALUES ('X', 'LAIN')`);
});

test('kekangan pengguna: emel unik, role sah, aktif 0 atau 1', async () => {
  await jalan(`INSERT INTO pengguna (emel, nama, role) VALUES ('a@x.my', 'A', 'ADMIN')`);
  await tolak(`INSERT INTO pengguna (emel, nama, role) VALUES ('a@x.my', 'B', 'KEYIN')`);
  await tolak(`INSERT INTO pengguna (emel, nama, role) VALUES ('b@x.my', 'B', 'SUPERADMIN')`);
  await tolak(`INSERT INTO pengguna (emel, nama, role, aktif) VALUES ('c@x.my', 'C', 'KEYIN', 2)`);
  assert.equal((await ada(`SELECT role, aktif FROM pengguna WHERE emel = 'a@x.my'`)).aktif, 1);
  assert.equal((await ada(`INSERT INTO pengguna (emel, nama) VALUES ('d@x.my', 'D') RETURNING role`)).role, 'PEMERHATI', 'role lalai ialah PEMERHATI');
});

test('kekangan data: pelajar, homeroom, penempatan unik; gambar tepat satu rujukan', async () => {
  await jalan(`INSERT INTO pelajar (no_maktab, nama) VALUES ('AR000001', 'Ali')`);
  await tolak(`INSERT INTO pelajar (no_maktab, nama) VALUES ('AR000001', 'Duplikat')`);
  await tolak(`INSERT INTO pelajar (no_maktab, nama, status) VALUES ('AR1', 'X', 'LAIN')`);
  const sesi = (await ada(`SELECT id FROM sesi_akademik WHERE nama = '2027'`)).id;
  const pel = (await ada(`SELECT id FROM pelajar WHERE no_maktab = 'AR000001'`)).id;
  await jalan(`INSERT INTO homeroom (sesi_id, tingkatan, nama) VALUES (?, 4, 'CG ARIF')`, sesi);
  await tolak(`INSERT INTO homeroom (sesi_id, tingkatan, nama) VALUES (?, 4, 'CG ARIF')`, sesi);
  await tolak(`INSERT INTO homeroom (sesi_id, tingkatan, nama) VALUES (?, 6, 'CG X')`, sesi);
  await jalan(`INSERT INTO penempatan (pelajar_id, sesi_id, tingkatan, kelas) VALUES (?, ?, 4, '3')`, pel, sesi);
  await tolak(`INSERT INTO penempatan (pelajar_id, sesi_id, tingkatan) VALUES (?, ?, 4)`, pel, sesi);
  const pg = (await ada(`SELECT id FROM pengguna WHERE emel = 'a@x.my'`)).id;
  await jalan(`INSERT INTO rekod_merit (id, pelajar_id, sesi_id, tingkatan, tarikh, aktiviti, jenis_merit_id, tahap_snap, jumlah_mata, pelapor_nama, dikeyin_oleh)
    VALUES ('m1', ?, ?, 4, '2027-01-05', 'Gotong-royong', 1, 'RINGAN', 20, 'A', ?)`, pel, sesi, pg);
  await jalan(`INSERT INTO gambar (id, merit_id, drive_file_id, mime, saiz, dimuat_oleh) VALUES ('g1', 'm1', 'f1', 'image/jpeg', 1000, ?)`, pg);
  await tolak(`INSERT INTO gambar (id, drive_file_id, mime, saiz, dimuat_oleh) VALUES ('g2', 'f2', 'image/jpeg', 1000, ?)`, pg); // tiada rujukan
  await tolak(`INSERT INTO gambar (id, merit_id, demerit_id, drive_file_id, mime, saiz, dimuat_oleh) VALUES ('g3', 'm1', 'd1', 'f3', 'image/jpeg', 1000, ?)`, pg); // dua rujukan
  await tolak(`INSERT INTO gambar (id, merit_id, drive_file_id, mime, saiz, dimuat_oleh) VALUES ('g4', 'm1', 'f4', 'image/gif', 1000, ?)`, pg);
  await tolak(`INSERT INTO gambar (id, merit_id, drive_file_id, mime, saiz, dimuat_oleh) VALUES ('g5', 'm1', 'f5', 'image/jpeg', 1572865, ?)`, pg);
  await tolak(`INSERT INTO gambar (id, merit_id, drive_file_id, mime, saiz, dimuat_oleh) VALUES ('g6', 'm1', 'f1', 'image/jpeg', 100, ?)`, pg); // drive_file_id unik
});

test('indeks BSD wujud dan digunakan oleh pertanyaan utama (bukan imbasan penuh)', async () => {
  const idx = (await db.prepare(`SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'ix_%' OR name = 'ux_sesi_aktif'`).all()).results.map((r) => r.name);
  assert.ok(idx.length >= 20, 'indeks: ' + idx.length);
  const pelan = async (sql) => (await db.prepare('EXPLAIN QUERY PLAN ' + sql).all()).results.map((r) => r.detail).join(' | ');
  assert.match(await pelan(`SELECT * FROM rekod_demerit WHERE sesi_id = 1 AND tarikh BETWEEN 'a' AND 'b'`), /ix_demerit_sesi_tarikh/);
  assert.match(await pelan(`SELECT * FROM rekod_merit WHERE pelajar_id = 1 AND sesi_id = 1`), /ix_merit_pelajar_sesi/);
  assert.match(await pelan(`SELECT * FROM sesi_login WHERE pengguna_id = 1`), /ix_sesi_login_pengguna/);
});

// ---- repoD1 ----
const repo = repoD1(db);

test('repo: ciptaPengguna dan penggunaDariEmel; emel pendua melontar ralat', async () => {
  const p = await repo.ciptaPengguna({ emel: 'warden@x.my', nama: 'Warden', role: 'KEYIN', hari_sesi: 3 }, '2026-12-09T00:00:00.000Z');
  assert.deepEqual([p.emel, p.nama, p.role, p.aktif, p.hari_sesi, p.dicipta_pada], ['warden@x.my', 'Warden', 'KEYIN', 1, 3, '2026-12-09T00:00:00.000Z']);
  assert.equal((await repo.penggunaDariEmel('warden@x.my')).id, p.id);
  assert.equal(await repo.penggunaDariEmel('tiada@x.my'), null);
  await assert.rejects(repo.ciptaPengguna({ emel: 'warden@x.my', nama: 'Lain', role: 'KEYIN' }, 't'));
});

test('repo: sesi aktif sebelum tamat, tiada selepas tamat atau dipadam; log masuk terakhir dikemas kini', async () => {
  const p = await repo.penggunaDariEmel('warden@x.my');
  await repo.mulaSesi({ hash: 'h1', pengguna_id: p.id, dicipta: '2026-12-09T00:00:00.000Z', tamat: '2026-12-16T00:00:00.000Z' });
  assert.equal((await repo.sesiDanPengguna('h1', '2026-12-10T00:00:00.000Z')).emel, 'warden@x.my');
  assert.equal((await repo.penggunaDariEmel('warden@x.my')).log_masuk_terakhir, '2026-12-09T00:00:00.000Z');
  assert.equal(await repo.sesiDanPengguna('h1', '2026-12-17T00:00:00.000Z'), null);
  assert.equal(await repo.sesiDanPengguna('tiada', '2026-12-10T00:00:00.000Z'), null);
  await repo.padamSesi('h1');
  assert.equal(await repo.sesiDanPengguna('h1', '2026-12-10T00:00:00.000Z'), null);
});

test('repo: nilaiTetapan dan statusSetup', async () => {
  assert.equal(await repo.nilaiTetapan('hari_sesi_lalai'), '7');
  assert.equal(await repo.nilaiTetapan('tiada_kunci'), null);
  const s = await repo.statusSetup();
  assert.equal(s.skema_versi, LANGKAH.length);
  assert.equal(s.bil_kesalahan, 27);
  assert.equal(s.bil_merit, 2);
  assert.ok(s.bil_admin_aktif >= 1);
  assert.match(s.nama_sistem, /MRSM Parit/);
});

// ---- Fasa 1: pengguna, audit, kaunter ----
const audit = (tindakan, masa = '2026-12-09T01:00:00.000Z', id = null) => ({ masa, pengguna_id: id, pengguna_emel: 'a@x.my', tindakan, sasaran_jenis: 'pengguna', sasaran_id: null, butiran: '{"x":1}' });

test('repo: ciptaPengguna dengan audit dalam satu batch; sasaran_id audit = ID pengguna baharu', async () => {
  const a = await repo.penggunaDariEmel('a@x.my');
  const p = await repo.ciptaPengguna({ emel: 'baru@x.my', nama: 'Baru', role: 'PEMERHATI', dicipta_oleh: a.id }, 't', audit('PENGGUNA_UBAH', '2026-12-09T01:00:00.000Z', a.id));
  const baris = await ada(`SELECT * FROM log_audit WHERE tindakan = 'PENGGUNA_UBAH' AND sasaran_id = ?`, String(p.id));
  assert.equal(baris.pengguna_id, a.id);
  assert.equal(baris.butiran, '{"x":1}');
  assert.equal(p.dicipta_oleh, a.id);
  // emel pendua: batch gagal sepenuhnya, tiada baris audit tertinggal
  const sebelum = (await ada('SELECT COUNT(*) AS c FROM log_audit')).c;
  await assert.rejects(repo.ciptaPengguna({ emel: 'baru@x.my', nama: 'Lain', role: 'KEYIN' }, 't', audit('PENGGUNA_UBAH')));
  assert.equal((await ada('SELECT COUNT(*) AS c FROM log_audit')).c, sebelum, 'batch atomik');
});

test('repo: kemaskiniPengguna hanya lajur dibenarkan; aktif=0 memadam semua sesi; audit dalam batch', async () => {
  const p = await repo.penggunaDariEmel('baru@x.my');
  await repo.mulaSesi({ hash: 'sa', pengguna_id: p.id, dicipta: 't', tamat: '2099-01-01T00:00:00.000Z' });
  await repo.mulaSesi({ hash: 'sb', pengguna_id: p.id, dicipta: 't', tamat: '2099-01-01T00:00:00.000Z' });
  const u = await repo.kemaskiniPengguna(p.id, { nama: 'Nama Baru', role: 'KEYIN', emel: 'rampas@x.my', id: 999, dicipta_oleh: 5 }, audit('PENGGUNA_UBAH'));
  assert.deepEqual([u.nama, u.role, u.emel, u.id], ['Nama Baru', 'KEYIN', 'baru@x.my', p.id]);
  assert.ok(await repo.sesiDanPengguna('sa', '2026-12-09T00:00:00.000Z'), 'sesi kekal bila bukan nyahaktif');
  const n = await repo.kemaskiniPengguna(p.id, { aktif: 0 }, audit('PENGGUNA_UBAH'));
  assert.equal(n.aktif, 0);
  assert.equal((await ada('SELECT COUNT(*) AS c FROM sesi_login WHERE pengguna_id = ?', p.id)).c, 0);
  await assert.rejects(repo.kemaskiniPengguna(p.id, { role: 'RAJA' })); // CHECK pada DB
  assert.equal((await repo.penggunaDariId(p.id)).role, 'KEYIN');
  await repo.kemaskiniPengguna(p.id, { aktif: 1 });
});

test('repo: padamSemuaSesi, senaraiPengguna (sesi_aktif), bilAdminAktif', async () => {
  const p = await repo.penggunaDariEmel('baru@x.my');
  await repo.mulaSesi({ hash: 'sc', pengguna_id: p.id, dicipta: 't', tamat: '2099-01-01T00:00:00.000Z' });
  await repo.mulaSesi({ hash: 'sd', pengguna_id: p.id, dicipta: 't', tamat: '2000-01-01T00:00:00.000Z' }); // sudah tamat
  const baris = (await repo.senaraiPengguna('2026-12-09T00:00:00.000Z')).find((x) => x.emel === 'baru@x.my');
  assert.equal(baris.sesi_aktif, 1, 'sesi tamat tidak dikira');
  assert.ok(!('token_hash' in baris));
  const adaAdmin = await repo.bilAdminAktif();
  assert.ok(adaAdmin >= 1);
  await repo.padamSemuaSesi(p.id, audit('PENGGUNA_UBAH'));
  assert.equal((await ada('SELECT COUNT(*) AS c FROM sesi_login WHERE pengguna_id = ?', p.id)).c, 0);
  assert.equal((await repo.senaraiPengguna('2026-12-09T00:00:00.000Z')).find((x) => x.emel === 'baru@x.my').sesi_aktif, 0);
});

test('repo: tambahKaunter atomik (RETURNING), kunci dan tetingkap berasingan; catatAudit', async () => {
  assert.deepEqual([await repo.tambahKaunter('auth:abc', 100), await repo.tambahKaunter('auth:abc', 100), await repo.tambahKaunter('auth:abc', 100)], [1, 2, 3]);
  assert.equal(await repo.tambahKaunter('auth:abc', 101), 1);
  assert.equal(await repo.tambahKaunter('auth:xyz', 100), 1);
  const siri = await Promise.all(Array.from({ length: 10 }, () => repo.tambahKaunter('auth:serentak', 7)));
  assert.deepEqual([...siri].sort((x, y) => x - y), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  await repo.catatAudit({ masa: '2026-12-09T01:00:00.000Z', pengguna_id: null, pengguna_emel: 'luar@x.my', tindakan: 'LOG_MASUK_DITOLAK', sasaran_jenis: null, sasaran_id: null, butiran: '{"sebab":"tidak-berdaftar"}' });
  assert.equal((await ada(`SELECT pengguna_emel FROM log_audit WHERE tindakan = 'LOG_MASUK_DITOLAK'`)).pengguna_emel, 'luar@x.my');
  await assert.rejects(repo.catatAudit({ ...audit('X'), butiran: 'x'.repeat(1001) })); // CHECK 1,000 aksara
});
