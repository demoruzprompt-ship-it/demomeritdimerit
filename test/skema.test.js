import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGKAH, pastikanSkema, _setSemula, BAJET_PERNYATAAN } from '../src/skema.js';
import { SEED_KESALAHAN, SEED_MERIT, SEED_TETAPAN, sqlSeed } from '../src/seed.js';

const semuaSql = LANGKAH.flat();

test('skema mengandungi 16 jadual BSD seksyen 3 dan jumlah_rekod', () => {
  const jadual = semuaSql.map((s) => s.match(/CREATE TABLE IF NOT EXISTS (\w+)/)?.[1]).filter(Boolean).sort();
  assert.deepEqual(jadual, ['gambar', 'homeroom', 'jenis_kesalahan', 'jenis_merit', 'jumlah_rekod', 'kaunter_had', 'log_audit', 'oauth_state', 'pelajar',
    'penempatan', 'pengguna', 'rekod_demerit', 'rekod_demerit_item', 'rekod_merit', 'sesi_akademik', 'sesi_login', 'tetapan']);
});

test('skema: indeks unik separa untuk satu sesi AKTIF, CHECK gambar dan tiada medan peribadi pada pelajar', () => {
  const s = semuaSql.join('\n');
  assert.match(s, /CREATE UNIQUE INDEX IF NOT EXISTS ux_sesi_aktif ON sesi_akademik\(status\) WHERE status = 'AKTIF'/);
  assert.match(s, /CHECK \(\(demerit_id IS NULL\) <> \(merit_id IS NULL\)\)/);
  const pelajar = semuaSql.find((x) => x.includes('CREATE TABLE IF NOT EXISTS pelajar'));
  for (const terlarang of ['ic', 'alamat', 'telefon', 'ibu_bapa', 'kesihatan']) assert.ok(!new RegExp(`\\b${terlarang}\\w*\\s+(TEXT|INTEGER)`, 'i').test(pelajar), terlarang);
});

test('skema: setiap langkah semua IF NOT EXISTS atau INSERT OR IGNORE (selamat diulang)', () => {
  for (const s of semuaSql) assert.match(s, /^(CREATE (UNIQUE )?(TABLE|INDEX|TRIGGER) IF NOT EXISTS|INSERT OR IGNORE INTO|INSERT OR REPLACE INTO jumlah_rekod)/, s.slice(0, 60));
});

test('skema: D1 menghadkan 100 parameter dan 50 pertanyaan: tiada langkah melebihi bajet', () => {
  for (const l of LANGKAH) assert.ok(l.length + 1 <= BAJET_PERNYATAAN, 'langkah terlalu besar: ' + l.length);
  assert.ok(sqlSeed().every((s) => !s.includes('?')), 'seed guna literal, bukan parameter');
});

test('seed: 27 jenis kesalahan sama dengan jadual BSD seksyen 6', () => {
  assert.equal(SEED_KESALAHAN.length, 27);
  const bsd = readFileSync(new URL('../docs/05-BSD.md', import.meta.url), 'utf8');
  const baris = [...bsd.matchAll(/^\| (K\d\d) \| (.+?) \| (RINGAN|SEDERHANA|BERAT|AMAT BERAT) \| (\d+) \| ([01]) \|$/gm)]
    .map((m) => ({ kod: m[1], nama: m[2], kategori: m[3], mata: Number(m[4]), wajib_catatan: Number(m[5]) }));
  assert.equal(baris.length, 27);
  assert.deepEqual(SEED_KESALAHAN.map(({ kod, nama, kategori, mata, wajib_catatan }) => ({ kod, nama, kategori, mata, wajib_catatan })), baris);
  assert.equal(new Set(SEED_KESALAHAN.map((k) => k.kod)).size, 27);
  assert.deepEqual(SEED_KESALAHAN.filter((k) => k.wajib_catatan).map((k) => k.kod), ['K02', 'K03', 'K04', 'K25', 'K26', 'K27']);
});

test('seed: merit RINGAN 20 dan SEDERHANA 40; tetapan lalai', () => {
  assert.deepEqual(SEED_MERIT.map((m) => [m.nama, m.mata]), [['RINGAN', 20], ['SEDERHANA', 40]]);
  assert.equal(SEED_TETAPAN.hari_sesi_lalai, '7');
  assert.equal(SEED_TETAPAN.tempoh_simpan_bulan, '12');
  assert.equal(SEED_TETAPAN.nama_sistem, 'Student Merit Demerit Management System (Unit Asrama MRSM Parit)');
});

// ---- pastikanSkema dengan db palsu: bajet dan sambung semula ----
function dbPalsu() {
  const d = { versi: 0, statement: 0, panggilan: [] };
  d.prepare = (sql) => ({ sql, args: [], bind(...a) { this.args = a; return this; },
    first: async () => (sql.includes("kunci = 'skema_versi'") ? (d.versi ? { nilai: String(d.versi) } : null) : null) });
  d.batch = async (senarai) => { d.panggilan.push(senarai.length); d.statement += senarai.length; const n = senarai.at(-1).args[0]; d.versi = Number(n); };
  return d;
}

test('pastikanSkema: tidak melebihi bajet setiap permintaan, selesai dalam beberapa permintaan, kemudian tiada kerja', async () => {
  _setSemula();
  const d = dbPalsu();
  const jalan1 = await pastikanSkema(d, 40);
  assert.equal(jalan1, false, 'deploy pertama: belum lengkap, perlu permintaan seterusnya');
  assert.ok(d.statement <= 40 + 1, `pernyataan permintaan pertama ${d.statement}`);
  const sebelum = d.statement;
  const jalan2 = await pastikanSkema(d, 40);
  assert.equal(jalan2, true);
  assert.equal(d.versi, LANGKAH.length);
  assert.ok(d.statement - sebelum <= 40);
  const jumlah = d.statement;
  assert.equal(await pastikanSkema(d, 40), true);
  assert.equal(d.statement, jumlah, 'selepas lengkap, tiada pernyataan baharu');
});

test('pastikanSkema: pangkalan data yang sudah sedia tidak menjalankan apa-apa langkah', async () => {
  _setSemula();
  const d = dbPalsu(); d.versi = LANGKAH.length;
  assert.equal(await pastikanSkema(d), true);
  assert.equal(d.statement, 0);
});
