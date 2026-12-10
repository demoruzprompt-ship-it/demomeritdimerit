// Peta skrin dan menu mengikut role (AFD seksyen 2 dan 5). Hanya UX: server tetap menolak walaupun menu disembunyikan.
// `fasa` = fasa IPD yang membina skrin itu; skrin yang belum dibina memaparkan halaman "Akan datang".
export const SEMUA = ['ADMIN', 'KEYIN_PADAM', 'KEYIN', 'PEMERHATI'];
const KEYIN = ['ADMIN', 'KEYIN_PADAM', 'KEYIN'];
const ADMIN = ['ADMIN'];

export const SKRIN = [
  { id: 'utama', s: 'S-02', label: 'Utama', ikon: 'utama', role: SEMUA, fasa: 3, kumpulan: 'utama', huraian: 'Kad ringkasan, senarai rekod demerit dan merit terkini dengan penapis.' },
  { id: 'rekod-demerit', s: 'S-03', label: 'Rekod Demerit', ikon: 'rekod', role: KEYIN, fasa: 3, kumpulan: 'utama', tambah: true, huraian: 'Borang rekod demerit: cari pelajar, pilih kesalahan, mata dikira automatik.' },
  { id: 'rekod-merit', s: 'S-04', label: 'Rekod Merit', ikon: 'rekod', role: KEYIN, fasa: 3, kumpulan: 'utama', tambah: true, huraian: 'Borang rekod merit: cari pelajar, aktiviti dan tahap.' },
  { id: 'pelajar', s: 'S-06', label: 'Profil Pelajar', ikon: 'pelajar', role: SEMUA, fasa: 5, kumpulan: 'utama', huraian: 'Jumlah merit, demerit, baki bersih dan sejarah rekod seorang pelajar.' },
  { id: 'analisis', s: 'S-07', label: 'Analisis', ikon: 'analisis', role: SEMUA, fasa: 5, kumpulan: 'utama', huraian: 'Kesalahan terbanyak mengikut minggu, bulan atau tingkatan.' },
  { id: 'homeroom', s: 'S-08', label: 'Ringkasan Homeroom', ikon: 'homeroom', role: SEMUA, fasa: 5, kumpulan: 'utama', huraian: 'Jumlah merit dan demerit bagi setiap homeroom.' },
  { id: 'urus-pelajar', s: 'S-09', label: 'Urus Pelajar', ikon: 'pelajar', role: ADMIN, fasa: 2, kumpulan: 'admin', huraian: 'Cari, tambah, edit pelajar, tukar homeroom dan kelas, tandakan keluar.' },
  { id: 'import', s: 'S-10', label: 'Import Pelajar', ikon: 'import', role: ADMIN, fasa: 2, kumpulan: 'admin', huraian: 'Tampal dari Excel atau muat naik CSV, pratonton dan laporan hasil.' },
  { id: 'sesi', s: 'S-11', label: 'Urus Sesi', ikon: 'sesi', role: ADMIN, fasa: 2, kumpulan: 'admin', huraian: 'Cipta sesi akademik, naik tingkatan dan tutup sesi lama.' },
  { id: 'tetapan-senarai', s: 'S-12', label: 'Tetapan Senarai', ikon: 'senarai', role: ADMIN, fasa: 3, kumpulan: 'admin', huraian: 'Urus jenis kesalahan dan tahap merit.' },
  { id: 'pengguna', s: 'S-13', label: 'Urus Pengguna', ikon: 'pengguna', role: ADMIN, fasa: 1, kumpulan: 'admin', huraian: '' },
  { id: 'drive', s: 'S-14', label: 'Drive dan Backup', ikon: 'drive', role: ADMIN, fasa: 0, kumpulan: 'admin', huraian: '' },
  { id: 'audit', s: 'S-15', label: 'Audit Log', ikon: 'audit', role: ADMIN, fasa: 6, kumpulan: 'admin', huraian: 'Log tindakan dan rekod dipadam dengan butang Pulih.' },
  { id: 'panduan', s: 'S-16', label: 'Panduan', ikon: 'panduan', role: ['ADMIN', 'KEYIN_PADAM'], fasa: 6, kumpulan: 'utama', huraian: 'Tutorial ringkas langkah demi langkah.' },
];

// Skrin yang sudah dibina (selebihnya memaparkan "Akan datang"). S-15 setakat ini hanya Rekod Dipadam.
export const SIAP = ['utama', 'rekod-demerit', 'rekod-merit', 'urus-pelajar', 'import', 'sesi', 'tetapan-senarai', 'pengguna', 'drive', 'audit'];

export const boleh = (skrin, role) => skrin.role.includes(role);
export const menuUntuk = (role) => SKRIN.filter((s) => boleh(s, role));
export const cariSkrin = (id) => SKRIN.find((s) => s.id === id) || null;
// Bar tab bawah (mobile): Utama, Analisis, Pelajar, Menu (AFD seksyen 5).
export const BAR_BAWAH = ['utama', 'analisis', 'pelajar'];
