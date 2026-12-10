// Skema pangkalan data D1 yang memasang dirinya sendiri (BSD seksyen 3 dan 6): tiada SQL perlu dijalankan oleh pengguna.
// Pada permintaan pertama selepas deploy, Worker menyemak versi skema (tetapan.skema_versi) dan menjalankan langkah
// yang belum dijalankan, setiap langkah dalam satu transaksi (db.batch).
//
// CARA MENAMBAH JADUAL ATAU LAJUR KEMUDIAN: jangan ubah langkah lama. Tambah SATU tatasusunan baharu di hujung LANGKAH.
// Setiap langkah dijalankan sekali sahaja pada pangkalan data yang sudah wujud mahupun yang baharu.
//
// Had platform: pelan percuma Workers membenarkan 50 pertanyaan D1 setiap permintaan. Maka pastikanSkema() menjalankan
// paling banyak BAJET_PERNYATAAN pernyataan setiap permintaan dan memulangkan false jika masih ada langkah tertinggal;
// Worker menjawab 503 (Cuba lagi) dan permintaan seterusnya menyambung. Pada deploy pertama ini bermakna satu muat semula.
// Konvensyen: nama dalam Bahasa Melayu; tarikh `tarikh` = YYYY-MM-DD (waktu Malaysia); cap masa `*_pada` = ISO 8601 UTC.

import { sqlSeed } from './seed.js';

const SEKARANG = `(strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))`;

export const BAJET_PERNYATAAN = 40;

// Trigger yang mengekalkan jumlah_rekod, dan isian awal daripada rekod sedia ada (dalam transaksi yang sama).
function triggerJumlah(jenis) {
  const t = 'rekod_' + jenis;
  const tambah = `INSERT INTO jumlah_rekod (sesi_id, jenis, bil, mata) VALUES (NEW.sesi_id, '${jenis}', 1, NEW.jumlah_mata)
    ON CONFLICT(sesi_id, jenis) DO UPDATE SET bil = bil + 1, mata = mata + excluded.mata;`;
  const tolak = `UPDATE jumlah_rekod SET bil = bil - 1, mata = mata - OLD.jumlah_mata WHERE sesi_id = OLD.sesi_id AND jenis = '${jenis}';`;
  const ubah = 'AFTER UPDATE OF sesi_id, jumlah_mata, dipadam_pada ON ' + t;
  return [
    `CREATE TRIGGER IF NOT EXISTS tg_${jenis}_masuk AFTER INSERT ON ${t} WHEN NEW.dipadam_pada IS NULL BEGIN ${tambah} END`,
    `CREATE TRIGGER IF NOT EXISTS tg_${jenis}_ubah_tolak ${ubah} WHEN OLD.dipadam_pada IS NULL BEGIN ${tolak} END`,
    `CREATE TRIGGER IF NOT EXISTS tg_${jenis}_ubah_tambah ${ubah} WHEN NEW.dipadam_pada IS NULL BEGIN ${tambah} END`,
    `CREATE TRIGGER IF NOT EXISTS tg_${jenis}_buang AFTER DELETE ON ${t} WHEN OLD.dipadam_pada IS NULL BEGIN ${tolak} END`,
    `INSERT OR REPLACE INTO jumlah_rekod (sesi_id, jenis, bil, mata)
      SELECT sesi_id, '${jenis}', COUNT(*), COALESCE(SUM(jumlah_mata), 0) FROM ${t} WHERE dipadam_pada IS NULL GROUP BY sesi_id`,
  ];
}

export const LANGKAH = [
  // ---- versi 1: jadual induk dan pengguna ----
  [
    `CREATE TABLE IF NOT EXISTS tetapan (
      kunci TEXT PRIMARY KEY, nilai TEXT, dikemas_pada TEXT NOT NULL DEFAULT ${SEKARANG} )`,
    `CREATE TABLE IF NOT EXISTS sesi_akademik (
      id INTEGER PRIMARY KEY AUTOINCREMENT, nama TEXT NOT NULL UNIQUE CHECK (length(nama) BETWEEN 1 AND 30),
      tarikh_mula TEXT, tarikh_tamat TEXT,
      status TEXT NOT NULL DEFAULT 'RANCANG' CHECK (status IN ('RANCANG', 'AKTIF', 'TUTUP')),
      dicipta_pada TEXT NOT NULL DEFAULT ${SEKARANG} )`,
    // role: ADMIN (R-01), KEYIN_PADAM (R-02), KEYIN (R-03), PEMERHATI (R-04)
    `CREATE TABLE IF NOT EXISTS pengguna (
      id INTEGER PRIMARY KEY AUTOINCREMENT, emel TEXT NOT NULL UNIQUE CHECK (length(emel) <= 120),
      nama TEXT NOT NULL CHECK (length(nama) BETWEEN 1 AND 80),
      role TEXT NOT NULL DEFAULT 'PEMERHATI' CHECK (role IN ('ADMIN', 'KEYIN_PADAM', 'KEYIN', 'PEMERHATI')),
      aktif INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1)), hari_sesi INTEGER,
      dicipta_pada TEXT NOT NULL DEFAULT ${SEKARANG}, dicipta_oleh INTEGER REFERENCES pengguna(id), log_masuk_terakhir TEXT )`,
    // token_hash = SHA-256 token kuki; token sebenar tidak disimpan
    `CREATE TABLE IF NOT EXISTS sesi_login (
      token_hash TEXT PRIMARY KEY, pengguna_id INTEGER NOT NULL REFERENCES pengguna(id),
      dicipta_pada TEXT NOT NULL DEFAULT ${SEKARANG}, tamat_pada TEXT NOT NULL )`,
    // Tiada medan IC, alamat, telefon atau maklumat ibu bapa (sengaja).
    `CREATE TABLE IF NOT EXISTS pelajar (
      id INTEGER PRIMARY KEY AUTOINCREMENT, no_maktab TEXT NOT NULL UNIQUE CHECK (length(no_maktab) BETWEEN 3 AND 20),
      nama TEXT NOT NULL CHECK (length(nama) BETWEEN 1 AND 120),
      status TEXT NOT NULL DEFAULT 'AKTIF' CHECK (status IN ('AKTIF', 'KELUAR', 'TAMAT')),
      tarikh_keluar TEXT, sebab_keluar TEXT CHECK (sebab_keluar IS NULL OR length(sebab_keluar) <= 200),
      dicipta_pada TEXT NOT NULL DEFAULT ${SEKARANG}, dikemas_pada TEXT NOT NULL DEFAULT ${SEKARANG} )`,
    `CREATE TABLE IF NOT EXISTS homeroom (
      id INTEGER PRIMARY KEY AUTOINCREMENT, sesi_id INTEGER NOT NULL REFERENCES sesi_akademik(id),
      tingkatan INTEGER NOT NULL CHECK (tingkatan BETWEEN 1 AND 5), nama TEXT NOT NULL CHECK (length(nama) BETWEEN 1 AND 60),
      aktif INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1)), UNIQUE (sesi_id, tingkatan, nama) )`,
    // Homeroom dan kelas ialah dua medan bebas (Ting 4 sampel: homeroom merentas kelas).
    `CREATE TABLE IF NOT EXISTS penempatan (
      id INTEGER PRIMARY KEY AUTOINCREMENT, pelajar_id INTEGER NOT NULL REFERENCES pelajar(id),
      sesi_id INTEGER NOT NULL REFERENCES sesi_akademik(id), tingkatan INTEGER NOT NULL CHECK (tingkatan BETWEEN 1 AND 5),
      homeroom_id INTEGER REFERENCES homeroom(id), kelas TEXT CHECK (kelas IS NULL OR length(kelas) <= 20),
      dicipta_pada TEXT NOT NULL DEFAULT ${SEKARANG}, dikemas_pada TEXT NOT NULL DEFAULT ${SEKARANG}, UNIQUE (pelajar_id, sesi_id) )`,
    `CREATE TABLE IF NOT EXISTS jenis_kesalahan (
      id INTEGER PRIMARY KEY AUTOINCREMENT, kod TEXT NOT NULL UNIQUE, nama TEXT NOT NULL CHECK (length(nama) BETWEEN 1 AND 120),
      kategori TEXT NOT NULL CHECK (kategori IN ('RINGAN', 'SEDERHANA', 'BERAT', 'AMAT BERAT')),
      mata INTEGER NOT NULL CHECK (mata BETWEEN 1 AND 500), wajib_catatan INTEGER NOT NULL DEFAULT 0 CHECK (wajib_catatan IN (0, 1)),
      aktif INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1)), susunan INTEGER NOT NULL DEFAULT 0 )`,
    `CREATE TABLE IF NOT EXISTS jenis_merit (
      id INTEGER PRIMARY KEY AUTOINCREMENT, nama TEXT NOT NULL UNIQUE, mata INTEGER NOT NULL CHECK (mata BETWEEN 1 AND 500),
      aktif INTEGER NOT NULL DEFAULT 1 CHECK (aktif IN (0, 1)), susunan INTEGER NOT NULL DEFAULT 0 )`,
  ],
  // ---- versi 2: rekod, gambar, audit, kaunter ----
  [
    // id TEXT (UUID dijana aplikasi) supaya satu rekod dan item-itemnya boleh disimpan dalam satu batch atomik
    `CREATE TABLE IF NOT EXISTS rekod_demerit (
      id TEXT PRIMARY KEY, pelajar_id INTEGER NOT NULL REFERENCES pelajar(id), sesi_id INTEGER NOT NULL REFERENCES sesi_akademik(id),
      tingkatan INTEGER NOT NULL, homeroom_id INTEGER REFERENCES homeroom(id), kelas TEXT, tarikh TEXT NOT NULL,
      catatan TEXT CHECK (catatan IS NULL OR length(catatan) <= 500), pelapor_nama TEXT NOT NULL CHECK (length(pelapor_nama) BETWEEN 1 AND 80),
      dikeyin_oleh INTEGER NOT NULL REFERENCES pengguna(id), jumlah_mata INTEGER NOT NULL,
      dicipta_pada TEXT NOT NULL DEFAULT ${SEKARANG}, dikemas_pada TEXT NOT NULL DEFAULT ${SEKARANG},
      dikemas_oleh INTEGER REFERENCES pengguna(id), dipadam_pada TEXT, dipadam_oleh INTEGER REFERENCES pengguna(id) )`,
    `CREATE TABLE IF NOT EXISTS rekod_demerit_item (
      id INTEGER PRIMARY KEY AUTOINCREMENT, rekod_id TEXT NOT NULL REFERENCES rekod_demerit(id),
      jenis_kesalahan_id INTEGER NOT NULL REFERENCES jenis_kesalahan(id), nama_snap TEXT NOT NULL, kategori_snap TEXT NOT NULL,
      mata_snap INTEGER NOT NULL, UNIQUE (rekod_id, jenis_kesalahan_id) )`,
    `CREATE TABLE IF NOT EXISTS rekod_merit (
      id TEXT PRIMARY KEY, pelajar_id INTEGER NOT NULL REFERENCES pelajar(id), sesi_id INTEGER NOT NULL REFERENCES sesi_akademik(id),
      tingkatan INTEGER NOT NULL, homeroom_id INTEGER REFERENCES homeroom(id), kelas TEXT, tarikh TEXT NOT NULL,
      aktiviti TEXT NOT NULL CHECK (length(aktiviti) BETWEEN 1 AND 200), jenis_merit_id INTEGER NOT NULL REFERENCES jenis_merit(id),
      tahap_snap TEXT NOT NULL, jumlah_mata INTEGER NOT NULL, catatan TEXT CHECK (catatan IS NULL OR length(catatan) <= 500),
      pelapor_nama TEXT NOT NULL CHECK (length(pelapor_nama) BETWEEN 1 AND 80), dikeyin_oleh INTEGER NOT NULL REFERENCES pengguna(id),
      dicipta_pada TEXT NOT NULL DEFAULT ${SEKARANG}, dikemas_pada TEXT NOT NULL DEFAULT ${SEKARANG},
      dikemas_oleh INTEGER REFERENCES pengguna(id), dipadam_pada TEXT, dipadam_oleh INTEGER REFERENCES pengguna(id) )`,
    // Tepat satu daripada demerit_id atau merit_id ada nilai. Hanya drive_file_id disimpan (pautan Drive tidak didedahkan).
    `CREATE TABLE IF NOT EXISTS gambar (
      id TEXT PRIMARY KEY, demerit_id TEXT REFERENCES rekod_demerit(id), merit_id TEXT REFERENCES rekod_merit(id),
      drive_file_id TEXT NOT NULL UNIQUE, mime TEXT NOT NULL CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp')),
      saiz INTEGER NOT NULL CHECK (saiz <= 1572864), dimuat_oleh INTEGER NOT NULL REFERENCES pengguna(id),
      dicipta_pada TEXT NOT NULL DEFAULT ${SEKARANG}, dipadam_pada TEXT,
      CHECK ((demerit_id IS NULL) <> (merit_id IS NULL)) )`,
    `CREATE TABLE IF NOT EXISTS log_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT, masa TEXT NOT NULL DEFAULT ${SEKARANG}, pengguna_id INTEGER REFERENCES pengguna(id),
      pengguna_emel TEXT, tindakan TEXT NOT NULL, sasaran_jenis TEXT, sasaran_id TEXT,
      butiran TEXT CHECK (butiran IS NULL OR length(butiran) <= 1000) )`,
    // had percubaan /auth/* dan upload gambar: tetingkap = baldi 10 minit
    `CREATE TABLE IF NOT EXISTS kaunter_had (
      kunci TEXT NOT NULL, tetingkap INTEGER NOT NULL, bilangan INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (kunci, tetingkap) )`,
    // state sambungan Drive (Fasa 4): mencegah CSRF
    `CREATE TABLE IF NOT EXISTS oauth_state (
      state_hash TEXT PRIMARY KEY, pengguna_id INTEGER NOT NULL REFERENCES pengguna(id), tamat_pada TEXT NOT NULL )`,
  ],
  // ---- versi 3: index ----
  [
    // hanya satu sesi akademik AKTIF pada satu masa
    `CREATE UNIQUE INDEX IF NOT EXISTS ux_sesi_aktif ON sesi_akademik(status) WHERE status = 'AKTIF'`,
    `CREATE INDEX IF NOT EXISTS ix_sesi_login_pengguna ON sesi_login(pengguna_id)`,
    `CREATE INDEX IF NOT EXISTS ix_sesi_login_tamat ON sesi_login(tamat_pada)`,
    `CREATE INDEX IF NOT EXISTS ix_homeroom_sesi_ting ON homeroom(sesi_id, tingkatan)`,
    `CREATE INDEX IF NOT EXISTS ix_penempatan_sesi_ting ON penempatan(sesi_id, tingkatan)`,
    `CREATE INDEX IF NOT EXISTS ix_penempatan_sesi_homeroom ON penempatan(sesi_id, homeroom_id)`,
    `CREATE INDEX IF NOT EXISTS ix_demerit_sesi_tarikh ON rekod_demerit(sesi_id, tarikh)`,
    `CREATE INDEX IF NOT EXISTS ix_demerit_pelajar_sesi ON rekod_demerit(pelajar_id, sesi_id)`,
    `CREATE INDEX IF NOT EXISTS ix_demerit_homeroom_tarikh ON rekod_demerit(homeroom_id, tarikh)`,
    `CREATE INDEX IF NOT EXISTS ix_demerit_ting_tarikh ON rekod_demerit(tingkatan, tarikh)`,
    `CREATE INDEX IF NOT EXISTS ix_demerit_dipadam ON rekod_demerit(dipadam_pada)`,
    `CREATE INDEX IF NOT EXISTS ix_demerit_item_jenis ON rekod_demerit_item(jenis_kesalahan_id)`,
    `CREATE INDEX IF NOT EXISTS ix_merit_sesi_tarikh ON rekod_merit(sesi_id, tarikh)`,
    `CREATE INDEX IF NOT EXISTS ix_merit_pelajar_sesi ON rekod_merit(pelajar_id, sesi_id)`,
    `CREATE INDEX IF NOT EXISTS ix_merit_homeroom_tarikh ON rekod_merit(homeroom_id, tarikh)`,
    `CREATE INDEX IF NOT EXISTS ix_merit_ting_tarikh ON rekod_merit(tingkatan, tarikh)`,
    `CREATE INDEX IF NOT EXISTS ix_gambar_demerit ON gambar(demerit_id)`,
    `CREATE INDEX IF NOT EXISTS ix_gambar_merit ON gambar(merit_id)`,
    `CREATE INDEX IF NOT EXISTS ix_audit_masa ON log_audit(masa)`,
    `CREATE INDEX IF NOT EXISTS ix_audit_pengguna_masa ON log_audit(pengguna_id, masa)`,
    `CREATE INDEX IF NOT EXISTS ix_audit_tindakan_masa ON log_audit(tindakan, masa)`,
  ],
  // ---- versi 4: seed idempoten (INSERT OR IGNORE pada kunci unik; selamat dijalankan berulang) ----
  sqlSeed(),
  // ---- versi 5: jimat kuota baris dibaca D1 pada halaman Utama ----
  [
    // senarai terkini membaca 25 baris sahaja, bukan menyusun semua rekod
    `CREATE INDEX IF NOT EXISTS ix_demerit_senarai ON rekod_demerit(sesi_id, tarikh DESC, dicipta_pada DESC) WHERE dipadam_pada IS NULL`,
    `CREATE INDEX IF NOT EXISTS ix_merit_senarai ON rekod_merit(sesi_id, tarikh DESC, dicipta_pada DESC) WHERE dipadam_pada IS NULL`,
    // bilangan dan mata rekod (tidak dipadam) setiap sesi, dikemas kini automatik oleh trigger
    `CREATE TABLE IF NOT EXISTS jumlah_rekod (
      sesi_id INTEGER NOT NULL, jenis TEXT NOT NULL CHECK (jenis IN ('demerit', 'merit')),
      bil INTEGER NOT NULL DEFAULT 0, mata INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (sesi_id, jenis) )`,
    ...['demerit', 'merit'].flatMap(triggerJumlah),
  ],
];

let sedia = false; // sekali bagi setiap isolate Worker

async function versiSemasa(db) {
  try { return Number((await db.prepare(`SELECT nilai FROM tetapan WHERE kunci = 'skema_versi'`).first())?.nilai) || 0; } catch { return 0; } // jadual belum wujud
}

const NAIK_VERSI = `INSERT INTO tetapan (kunci, nilai) VALUES ('skema_versi', ?) ON CONFLICT(kunci) DO UPDATE SET nilai = excluded.nilai, dikemas_pada = ${SEKARANG}`;

// Memulangkan true bila skema lengkap, false bila masih ada langkah tertinggal (panggil lagi pada permintaan seterusnya).
export async function pastikanSkema(db, bajet = BAJET_PERNYATAAN) {
  if (sedia) return true;
  if (!db) return true;
  let v = await versiSemasa(db);
  let guna = 0;
  while (v < LANGKAH.length) {
    const kos = LANGKAH[v].length + 1;
    if (guna > 0 && guna + kos > bajet) return false;
    try {
      await db.batch([...LANGKAH[v].map((s) => db.prepare(s)), db.prepare(NAIK_VERSI).bind(String(v + 1))]);
      v++; guna += kos;
    } catch (e) {
      // Dua permintaan serentak mungkin menjalankan langkah yang sama: jika versi sudah naik, teruskan; jika tidak, laporkan.
      const kini = await versiSemasa(db);
      if (kini <= v) throw e;
      v = kini;
    }
  }
  sedia = true;
  return true;
}
export const _setSemula = () => { sedia = false; }; // untuk ujian
