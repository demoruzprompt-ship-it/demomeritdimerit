// Data seed (BSD seksyen 6). Sumber tunggal supaya skema dan ujian merujuk senarai yang sama.
// Kategori diterbitkan daripada mata: 20 RINGAN, 30 SEDERHANA, 50 BERAT, 100 AMAT BERAT.
// wajib_catatan = 1 untuk entri generik (JDM dan Lain-lain).

export const KATEGORI_DARI_MATA = { 20: 'RINGAN', 30: 'SEDERHANA', 50: 'BERAT', 100: 'AMAT BERAT' };

// [nama, mata, wajib_catatan]. Kod K01..K27 mengikut urutan senarai (disusun mengikut abjad seperti sheet LIST DEMERIT).
const KESALAHAN = [
  ['BERADA DI KAWASAN LARANGAN', 20, 0],
  ['JDM KESALAHAN AMAT BERAT', 100, 1],
  ['JDM KESALAHAN BERAT', 50, 1],
  ['JDM KESALAHAN SEDERHANA', 30, 1],
  ['KUKU PANJANG / WARNA / INAI / KUKU PALSU', 20, 0],
  ['LEWAT CLEAR ASRAMA', 20, 0],
  ['LEWAT KE KELAS / PREP', 20, 0],
  ['LEWAT KE SURAU', 20, 0],
  ['MEMAKAI AKSESORI (GELANG/CINCIN/RANTAI/DLL)', 20, 0],
  ['MEMAKAI ALAT SOLEK', 20, 0],
  ['MEMAKAI SELUAR FIT', 20, 0],
  ['MEMAKAI TUDUNG COTTON', 20, 0],
  ['MEMAKAI TUDUNG PENDEK', 20, 0],
  ['MEMBAWA BARANG LARANGAN', 50, 0],
  ['MEMBAWA SMARTPHONE', 50, 0],
  ['OUTING TANPA KEBENARAN', 50, 0],
  ['PENYALAHGUNAAN PERANTI', 50, 0],
  ['PONTENG AKTIVITI', 20, 0],
  ['RAMBUT PANJANG / TIDAK MENGIKUT STANDARD', 20, 0],
  ['TEMPAT TIDAK BERSIH / KOTOR', 20, 0],
  ['TIADA TAG LOCKER YANG LENGKAP', 20, 0],
  ['TIDAK MEMAKAI STOKIN', 20, 0],
  ['TIDAK MEMAKAI TUDUNG KELUAR DARI BILIK', 20, 0],
  ['TIDAK MEMATUHI ETIKA PEMAKAIAN', 20, 0],
  ['LAIN-LAIN KESALAHAN : RINGAN', 20, 1],
  ['LAIN-LAIN KESALAHAN : SEDERHANA', 30, 1],
  ['LAIN-LAIN KESALAHAN : BERAT', 50, 1],
];

export const SEED_KESALAHAN = KESALAHAN.map(([nama, mata, wajib], i) => ({
  kod: 'K' + String(i + 1).padStart(2, '0'),
  nama,
  kategori: KATEGORI_DARI_MATA[mata],
  mata,
  wajib_catatan: wajib,
  susunan: i + 1,
}));

export const SEED_MERIT = [
  { nama: 'RINGAN', mata: 20, susunan: 1 },
  { nama: 'SEDERHANA', mata: 40, susunan: 2 },
];

export const NAMA_SISTEM = 'Student Merit Demerit Management System (Unit Asrama MRSM Parit)';

// Tetapan lalai. skema_versi diurus oleh skema.js.
export const SEED_TETAPAN = {
  nama_sistem: NAMA_SISTEM,
  hari_sesi_lalai: '7',
  tempoh_simpan_bulan: '12',
};

// Literal SQL: nilai ini pemalar dalam kod (bukan input pengguna), dan D1 menghadkan 100 parameter setiap pertanyaan.
const q = (v) => (typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);

export function sqlSeed() {
  return [
    `INSERT OR IGNORE INTO jenis_kesalahan (kod, nama, kategori, mata, wajib_catatan, aktif, susunan) VALUES ` +
      SEED_KESALAHAN.map((k) => `(${q(k.kod)}, ${q(k.nama)}, ${q(k.kategori)}, ${k.mata}, ${k.wajib_catatan}, 1, ${k.susunan})`).join(', '),
    `INSERT OR IGNORE INTO jenis_merit (nama, mata, aktif, susunan) VALUES ` +
      SEED_MERIT.map((m) => `(${q(m.nama)}, ${m.mata}, 1, ${m.susunan})`).join(', '),
    `INSERT OR IGNORE INTO tetapan (kunci, nilai) VALUES ` +
      Object.entries(SEED_TETAPAN).map(([k, v]) => `(${q(k)}, ${q(v)})`).join(', '),
  ];
}
