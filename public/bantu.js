// Pembantu skrin: medan borang, pilihan, mesej ralat API.
import { h } from './ui.js';
import { RalatApi } from './api.js';

const MESEJ = {
  rangkaian: 'Tiada sambungan. Cuba lagi.',
  'tiada-kebenaran': 'Anda tiada kebenaran untuk tindakan ini.',
  'tidak-dijumpai': 'Rekod tidak dijumpai.',
  'nama-tidak-sah': 'Nama wajib diisi dan tidak terlalu panjang.',
  'nama-sesi-tidak-sah': 'Nama sesi wajib (maksimum 30 aksara).',
  'tarikh-tidak-sah': 'Tarikh tidak sah.',
  'tarikh-masa-depan': 'Tarikh tidak boleh pada masa depan.',
  'tarikh-tamat-awal': 'Tarikh tamat lebih awal daripada tarikh mula.',
  'sesi-wujud': 'Sesi dengan nama ini sudah wujud.',
  'sudah-ada-sesi-aktif': 'Sudah ada sesi aktif. Muat semula halaman dan cuba lagi.',
  'sesi-bukan-rancang': 'Naik tingkatan hanya untuk sesi yang masih dirancang.',
  'emel-tidak-sah': 'Emel tidak sah.',
  'tempoh-tidak-sah': 'Tempoh simpan mesti 1 hingga 120 bulan.',
  'belum-layak-dipadam': 'Pelajar ini belum melebihi tempoh simpan.',
  'fail-terlalu-besar': 'Fail backup terlalu besar.',
  'tiada-sesi-aktif': 'Belum ada sesi aktif. Cipta dan aktifkan sesi di Urus Sesi.',
  'no-maktab-tidak-sah': 'No Maktab mesti 3 hingga 20 aksara.',
  'no-maktab-wujud': 'No Maktab ini sudah didaftarkan.',
  'tingkatan-tidak-sah': 'Pilih tingkatan 1 hingga 5.',
  'homeroom-wujud': 'Homeroom ini sudah wujud.',
  'homeroom-tidak-sah': 'Homeroom tidak sah.',
  'homeroom-tingkatan-beza': 'Homeroom itu bukan untuk tingkatan yang dipilih.',
  'kelas-tidak-sah': 'Kelas maksimum 20 aksara.',
  'sebab-tidak-sah': 'Sebab maksimum 200 aksara.',
  'pelajar-tidak-aktif': 'Pelajar ini tidak aktif atau tiada penempatan dalam sesi semasa.',
  'kesalahan-tidak-sah': 'Pilih 1 hingga 10 kesalahan yang masih aktif.',
  'catatan-wajib': 'Catatan wajib diisi untuk kesalahan yang dipilih.',
  'catatan-tidak-sah': 'Catatan maksimum 500 aksara.',
  'aktiviti-tidak-sah': 'Aktiviti wajib diisi (maksimum 200 aksara).',
  'tahap-tidak-sah': 'Pilih tahap merit.',
  'pelapor-tidak-sah': 'Nama pelapor wajib (maksimum 80 aksara).',
  'sesi-ditutup': 'Sesi ini sudah ditutup. Rekodnya hanya boleh dibaca.',
  'mata-tidak-sah': 'Mata mesti nombor bulat 1 hingga 500.',
  'kategori-tidak-sah': 'Pilih kategori.',
  'jenis-wujud': 'Nama ini sudah wujud.',
  'drive-tidak-bersambung': 'Gambar tidak dapat disimpan buat masa ini, hubungi Admin.',
  'drive-sambung-semula': 'Sambungan Drive sudah tamat. Admin perlu sambung semula Google Drive.',
  'drive-gagal': 'Google Drive tidak menjawab. Cuba lagi.',
  'gambar-penuh': 'Maksimum 3 gambar setiap rekod.',
  'gambar-tidak-sah': 'Fail ini bukan gambar JPEG, PNG atau WebP.',
  'gambar-terlalu-besar': 'Gambar terlalu besar (maksimum 1.5 MB).',
  'terlalu-banyak': 'Terlalu banyak percubaan. Tunggu 10 minit.',
};
export const mesejRalat = (e) => MESEJ[e instanceof RalatApi ? e.kod : ''] || 'Tindakan tidak berjaya. Sila cuba lagi.';
export const tamatSesi = (e) => e instanceof RalatApi && e.status === 401; // api() sudah memaparkan skrin log masuk

let kira = 0;
export function medan(label, input, { wajib = false, nota = null } = {}) {
  if (!input.id) input.id = 'm' + ++kira;
  return h('div', { kelas: 'medan' }, h('label', { for: input.id, kelas: wajib ? 'wajib' : null, teks: label }), input,
    nota ? h('p', { kelas: 'kecil', teks: nota }) : null);
}
// pilihan: [[nilai, label], ...]
export function pilih(pilihan, nilai = '', props = {}) {
  const s = h('select', props, pilihan.map(([v, l]) => h('option', { value: v }, l)));
  s.value = String(nilai ?? '');
  return s;
}
export const TINGKATAN = [1, 2, 3, 4, 5].map((t) => [String(t), 'Tingkatan ' + t]);
export const tarikhPapar = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');
export const hariIniMY = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);

export function kotakRalat(e, cubaLagi) {
  return h('div', { kelas: 'mesej ralat', role: 'alert' }, h('p', { teks: mesejRalat(e) }),
    cubaLagi ? h('button', { kelas: 'btn sekunder', type: 'button', onclick: cubaLagi }, 'Muat semula') : null);
}

// Modal borang. `isi` = elemen borang; `simpan` dipanggil semasa hantar dan boleh melontar ralat API.
export function modalBorang({ tajuk, isi, tindakan = 'Simpan', simpan }) {
  const ralat = h('p', { kelas: 'ralat-medan', role: 'alert' });
  const btn = h('button', { kelas: 'btn', type: 'submit' }, tindakan);
  const tutup = () => lapis.remove();
  const borang = h('form', { kelas: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': tajuk, novalidate: true,
    onsubmit: async (ev) => {
      ev.preventDefault(); ralat.textContent = ''; btn.disabled = true;
      try { await simpan(); tutup(); } catch (e) { if (tamatSesi(e)) tutup(); else ralat.textContent = mesejRalat(e); }
      btn.disabled = false;
    } },
    h('h2', { teks: tajuk }), isi, ralat,
    h('div', { kelas: 'baris hujung' }, h('button', { kelas: 'btn sekunder', type: 'button', onclick: tutup }, 'Batal'), btn));
  const lapis = h('div', { kelas: 'lapis' }, borang);
  document.body.append(lapis);
  borang.querySelector('input, select, textarea')?.focus();
}
