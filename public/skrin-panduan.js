// S-16 Panduan (F-16): tutorial ringkas langkah demi langkah. Kandungan statik.
import { h, kosongkan } from './ui.js';

const TUTORIAL = [
  ['Tambah pelajar baharu', ['Buka Menu, tekan Urus Pelajar.', 'Tekan Tambah Pelajar.', 'Isi No Maktab, Nama, Tingkatan, Homeroom dan Kelas.', 'Tekan Simpan. Pelajar terus muncul dalam carian key-in.', 'Untuk ramai pelajar sekali gus, guna Import Pelajar.']],
  ['Tandakan pelajar keluar atau pindah', ['Buka Urus Pelajar dan cari nama pelajar.', 'Tekan Tanda Keluar.', 'Pilih tarikh keluar, tulis sebab ringkas, tekan Tanda Keluar.', 'Pelajar tidak lagi muncul dalam carian key-in. Rekod lamanya kekal.']],
  ['Ubah jenis kesalahan dan mata', ['Buka Menu, tekan Tetapan Senarai.', 'Cari kesalahan, tekan Edit, ubah nama atau mata, tekan Simpan.', 'Untuk berhenti guna satu jenis, nyahaktifkan (jangan cuba padam).', 'Rekod lama kekal dengan mata asal.']],
  ['Mula sesi baharu (setiap tahun)', ['Buka Drive dan Backup, tekan Backup ke Drive dahulu.', 'Buka Urus Sesi, tekan Sesi Baharu, contohnya 2028. Jangan aktifkan lagi.', 'Pada sesi baharu itu, tekan Naik tingkatan. Ting 1 hingga 4 naik satu tingkatan; Ting 5 ditanda Tamat.', 'Buka Import Pelajar, pilih sesi baharu, import fail yang ada pelajar Ting 1 serta homeroom dan kelas semua pelajar.', 'Kembali ke Urus Sesi, tekan Tanpa homeroom untuk semak yang tertinggal.', 'Tekan Aktifkan. Sesi lama menjadi baca sahaja.']],
  ['Tambah pengguna (warden atau guru)', ['Buka Menu, tekan Urus Pengguna.', 'Tekan tambah pengguna, isi emel Google dan nama.', 'Pilih peranan: Key-in (rekod sahaja), Key-in dan Padam (boleh betulkan), Pemerhati (lihat sahaja), Admin.', 'Beritahu dia buka alamat sistem dan log masuk dengan emel itu.']],
];
const AMALAN = ['Ambil gambar bukti yang perlu sahaja. Elakkan wajah pelajar lain dan perkara peribadi.', 'Buat Backup ke Drive sekurang-kurangnya sebulan sekali dan sebelum tukar sesi.', 'Staf yang berhenti: nyahaktifkan di Urus Pengguna.', 'Kongsi telefon: tekan Log keluar selepas guna.'];

export function paparPanduan(el) {
  kosongkan(el).append(h('h1', { teks: 'Panduan' }),
    TUTORIAL.map(([tajuk, langkah], i) => h('details', { kelas: 'kad', open: i === 0 }, h('summary', { teks: tajuk }), h('ol', { kelas: 'langkah' }, langkah.map((l) => h('li', { teks: l }))))),
    h('div', { kelas: 'kad' }, h('h2', { teks: 'Amalan baik' }), h('ul', { kelas: 'langkah' }, AMALAN.map((l) => h('li', { teks: l })))));
}
