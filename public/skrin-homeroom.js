// S-08 Ringkasan Homeroom: jumlah merit dan demerit setiap homeroom.
import { h, kosongkan } from './ui.js';
import { api } from './api.js';
import { kotakRalat, tamatSesi } from './bantu.js';
import { penapisTempoh, butangKeluar } from './tempoh.js';

export async function paparHomeroom(el) {
  kosongkan(el).append(h('p', { kelas: 'memuat', teks: 'Memuatkan...' }));
  let sesi;
  try { ({ senarai: sesi } = await api('/api/sesi')); }
  catch (e) { if (!tamatSesi(e)) kosongkan(el).append(kotakRalat(e, () => paparHomeroom(el))); return; }
  const hasil = h('div'), huraian = h('p', { kelas: 'kecil' }), keluar = h('div');
  const penapis = penapisTempoh({ sesi, apabilaUbah: () => muat() });
  kosongkan(el).append(h('h1', { teks: 'Ringkasan Homeroom' }), penapis.el, huraian, keluar, hasil);

  let giliran = 0;
  async function muat() {
    const ini = ++giliran, p = penapis.params();
    huraian.textContent = penapis.huraian();
    kosongkan(keluar).append(butangKeluar('/api/export/homeroom?' + p));
    try {
      const d = await api('/api/ringkasan/homeroom?' + p);
      if (ini !== giliran) return;
      kosongkan(hasil);
      if (!d.senarai.length) { hasil.append(h('div', { kelas: 'kad kosong' }, h('p', { teks: 'Tiada homeroom bagi pilihan ini.' }))); return; }
      hasil.append(h('div', { kelas: 'kad jadual-bekas' }, h('table', {},
        h('thead', {}, h('tr', {}, ['Ting', 'Homeroom', 'Pelajar', 'Merit', 'Demerit'].map((t) => h('th', { teks: t })))),
        h('tbody', {}, d.senarai.map((x) => h('tr', {}, [x.tingkatan, x.nama, x.bil_pelajar, x.merit, x.demerit].map((v) => h('td', { teks: String(v) }))))))));
    } catch (e) { if (!tamatSesi(e) && ini === giliran) kosongkan(hasil).append(kotakRalat(e, muat)); }
  }
  await muat();
}
