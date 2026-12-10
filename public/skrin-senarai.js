// S-12 Tetapan Senarai: jenis kesalahan dan tahap merit. Perubahan mata tidak mengubah rekod lama.
import { h, kosongkan, ikon, toast } from './ui.js';
import { api } from './api.js';
import { medan, pilih, modalBorang, kotakRalat, tamatSesi } from './bantu.js';

const KATEGORI = ['RINGAN', 'SEDERHANA', 'BERAT', 'AMAT BERAT'].map((k) => [k, k]);

export async function paparTetapanSenarai(el) {
  const kes = h('div'), merit = h('div');
  const kepala = (tajuk, tambah) => h('div', { kelas: 'baris atas-skrin' }, h('h2', { teks: tajuk }),
    h('button', { kelas: 'btn kecil', type: 'button', onclick: tambah }, ikon('tambah'), 'Tambah'));
  kosongkan(el).append(h('h1', { teks: 'Tetapan Senarai' }),
    h('p', { kelas: 'kecil', teks: 'Perubahan mata hanya terpakai pada rekod baharu. Jenis yang dinyahaktif tidak boleh dipilih lagi.' }),
    kepala('Jenis kesalahan', () => borangKesalahan(null)), kes,
    kepala('Tahap merit', () => borangMerit(null)), merit);

  const kad = (tajuk, huraian, aktif, edit) => h('div', { kelas: 'kad baris antara rapat' },
    h('div', { kelas: 'lentur' }, h('h3', { teks: tajuk }), h('p', { kelas: 'kecil', teks: huraian })),
    h('div', { kelas: 'baris' }, aktif ? null : h('span', { kelas: 'lencana menunggu', teks: 'Tidak aktif' }),
      h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: edit }, 'Edit')));

  async function muat() {
    try {
      const [a, b] = await Promise.all([api('/api/jenis-kesalahan'), api('/api/jenis-merit')]);
      kosongkan(kes).append(...a.senarai.map((k) => kad(`${k.kod} ${k.nama}`, `${k.kategori} · ${k.mata} mata${k.wajib_catatan ? ' · catatan wajib' : ''}`, k.aktif, () => borangKesalahan(k))));
      kosongkan(merit).append(...b.senarai.map((m) => kad(m.nama, `${m.mata} mata`, m.aktif, () => borangMerit(m))));
    } catch (e) { if (!tamatSesi(e)) kosongkan(kes).append(kotakRalat(e, muat)); }
  }
  const tanda = (label, nilai) => {
    const x = h('input', { type: 'checkbox', checked: Boolean(nilai) });
    return [x, h('label', { kelas: 'pilihan' }, x, h('span', { teks: label }))];
  };
  async function hantar(asas, x, body) {
    await api(x ? `${asas}/${x.id}` : asas, { method: x ? 'PUT' : 'POST', body });
    toast('Disimpan');
    muat();
  }
  function borangKesalahan(x) {
    const nama = h('input', { type: 'text', maxlength: 120, value: x?.nama || '' });
    const kategori = pilih(KATEGORI, x?.kategori || 'RINGAN');
    const mata = h('input', { type: 'number', min: 1, max: 500, value: x?.mata ?? '' });
    const [wajib, wajibEl] = tanda('Catatan wajib diisi', x?.wajib_catatan);
    const [aktif, aktifEl] = tanda('Aktif', x ? x.aktif : true);
    modalBorang({ tajuk: x ? `Edit ${x.kod}` : 'Tambah kesalahan',
      isi: h('div', {}, medan('Nama', nama, { wajib: true }), medan('Kategori', kategori), medan('Mata', mata, { wajib: true }), wajibEl, x ? aktifEl : null),
      simpan: () => hantar('/api/jenis-kesalahan', x, { nama: nama.value, kategori: kategori.value, mata: Number(mata.value), wajib_catatan: wajib.checked ? 1 : 0, aktif: aktif.checked ? 1 : 0 }) });
  }
  function borangMerit(x) {
    const nama = h('input', { type: 'text', maxlength: 40, value: x?.nama || '' });
    const mata = h('input', { type: 'number', min: 1, max: 500, value: x?.mata ?? '' });
    const [aktif, aktifEl] = tanda('Aktif', x ? x.aktif : true);
    modalBorang({ tajuk: x ? 'Edit tahap merit' : 'Tambah tahap merit',
      isi: h('div', {}, medan('Nama', nama, { wajib: true }), medan('Mata', mata, { wajib: true }), x ? aktifEl : null),
      simpan: () => hantar('/api/jenis-merit', x, { nama: nama.value, mata: Number(mata.value), aktif: aktif.checked ? 1 : 0 }) });
  }
  await muat();
}
