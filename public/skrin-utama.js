// S-02 Utama: kad ringkasan, tab Demerit dan Merit, penapis, senarai rekod (kad di telefon, jadual di desktop).
import { h, kosongkan } from './ui.js';
import { api } from './api.js';
import { pilih, kotakRalat, tamatSesi, TINGKATAN, tarikhPapar } from './bantu.js';
import { butangKeluar } from './tempoh.js';

let tabAktif = 'demerit';

export async function paparUtama(el, { diri }) {
  const bolehRekod = diri.role !== 'PEMERHATI';
  kosongkan(el).append(h('p', { kelas: 'memuat', teks: 'Memuatkan...' }));
  let ringkas, homeroom;
  try { [ringkas, { senarai: homeroom }] = await Promise.all([api('/api/ringkasan/utama'), api('/api/homeroom?ringkas=1')]); }
  catch (e) { if (!tamatSesi(e)) kosongkan(el).append(kotakRalat(e, () => paparUtama(el, { diri }))); return; }
  if (!ringkas.sesi) {
    kosongkan(el).append(h('h1', { teks: 'Utama' }), h('div', { kelas: 'kad kosong' }, h('p', { teks: 'Belum ada sesi aktif.' }),
      diri.role === 'ADMIN' ? h('a', { kelas: 'btn', href: '#/sesi' }, 'Buka Urus Sesi') : null));
    return;
  }

  const kad = (tajuk, d, kelas) => h('div', { kelas: 'kad ringkas ' + kelas },
    h('p', { kelas: 'label', teks: tajuk }), h('p', { kelas: 'angka', teks: String(d.mata) }),
    h('p', { kelas: 'kecil', teks: `mata · ${d.bil} rekod · ${d.bil_minggu} minggu ini` }));

  const q = h('input', { type: 'search', placeholder: 'Nama atau No Maktab', 'aria-label': 'Cari pelajar' });
  const ting = pilih([['', 'Semua tingkatan'], ...TINGKATAN], '', { 'aria-label': 'Tingkatan' });
  const hr = pilih([['', 'Semua homeroom'], ...homeroom.map((z) => [String(z.id), `${z.nama} (Ting ${z.tingkatan})`])], '', { 'aria-label': 'Homeroom' });
  const dari = h('input', { type: 'date', 'aria-label': 'Dari tarikh', title: 'Dari tarikh' });
  const hingga = h('input', { type: 'date', 'aria-label': 'Hingga tarikh', title: 'Hingga tarikh' });
  const senaraiEl = h('div'), kira = h('p', { kelas: 'kecil', role: 'status' }), keluar = h('div');
  const lagi = h('button', { kelas: 'btn sekunder', type: 'button', hidden: true, onclick: () => muat(true) }, 'Muat lagi');
  const tab = ['demerit', 'merit'].map((j) => h('button', { kelas: 'tab', type: 'button', role: 'tab', onclick: () => { tabAktif = j; tandaTab(); muat(); } }, j === 'demerit' ? 'Demerit' : 'Merit'));
  const tandaTab = () => tab.forEach((t, i) => t.setAttribute('aria-selected', String(['demerit', 'merit'][i] === tabAktif)));
  tandaTab();

  let bil = 0, giliran = 0, masaTaip, badan = null, kadBekas = null;
  q.addEventListener('input', () => { clearTimeout(masaTaip); masaTaip = setTimeout(() => muat(), 300); });
  for (const x of [ting, hr, dari, hingga]) x.addEventListener('change', () => muat());

  kosongkan(el).append(
    h('div', { kelas: 'baris atas-skrin' }, h('h1', { teks: 'Utama' }),
      bolehRekod ? h('div', { kelas: 'baris' }, h('a', { kelas: 'btn bahaya', href: '#/rekod-demerit' }, '+ Demerit'), h('a', { kelas: 'btn merit', href: '#/rekod-merit' }, '+ Merit')) : null),
    h('p', { kelas: 'kecil', teks: 'Sesi ' + ringkas.sesi.nama }),
    h('div', { kelas: 'grid-ringkas' }, kad('Demerit', ringkas.demerit, 'demerit'), kad('Merit', ringkas.merit, 'merit')),
    h('div', { kelas: 'tabs', role: 'tablist' }, tab),
    h('div', { kelas: 'penapis' }, q, ting, hr, h('label', { kelas: 'tapis-tarikh' }, 'Dari', dari), h('label', { kelas: 'tapis-tarikh' }, 'Hingga', hingga)),
    keluar, kira, senaraiEl, lagi);

  const buka = (x) => { location.hash = `#/rekod/${tabAktif}/${x.id}`; };
  const meta = (x) => [tarikhPapar(x.tarikh), 'Ting ' + x.tingkatan, x.homeroom].filter(Boolean).join(' · ');

  async function muat(sambung = false) {
    const ini = ++giliran, jenis = tabAktif;
    if (!sambung) bil = 0;
    const p = new URLSearchParams({ q: q.value, tingkatan: ting.value, homeroom: hr.value, dari: dari.value, hingga: hingga.value, lepas: bil });
    // Export mengikut penapis tarikh, tingkatan dan homeroom (bukan carian nama).
    kosongkan(keluar).append(butangKeluar('/api/export/rekod?' + new URLSearchParams({ jenis, tingkatan: ting.value, homeroom: hr.value, dari: dari.value, hingga: hingga.value })));
    try {
      const d = await api(`/api/${jenis}?${p}`);
      if (ini !== giliran) return;
      if (!sambung) {
        kosongkan(senaraiEl);
        badan = h('tbody'); kadBekas = h('div', { kelas: 'senarai-kad' });
        if (d.jumlah) {
          senaraiEl.append(kadBekas, h('div', { kelas: 'kad jadual-bekas senarai-jadual' }, h('table', {},
            h('thead', {}, h('tr', {}, ['Tarikh', 'Pelajar', 'Ting', 'Homeroom', jenis === 'demerit' ? 'Kesalahan' : 'Aktiviti', 'Mata'].map((t) => h('th', { teks: t })))), badan)));
        }
      }
      for (const x of d.senarai) {
        kadBekas.append(h('a', { kelas: 'kad kad-rekod ' + jenis, href: `#/rekod/${jenis}/${x.id}` },
          h('div', {}, h('h3', { teks: x.pelajar_nama }), h('p', { kelas: 'kecil', teks: meta(x) }), h('p', { kelas: 'potong', teks: x.ringkasan || '' })),
          h('span', { kelas: 'mata', teks: String(x.jumlah_mata) })));
        badan.append(h('tr', { kelas: 'boleh-klik', onclick: () => buka(x) },
          h('td', { teks: tarikhPapar(x.tarikh) }),
          h('td', {}, h('a', { href: `#/rekod/${jenis}/${x.id}`, teks: x.pelajar_nama })),
          h('td', { teks: String(x.tingkatan) }), h('td', { teks: x.homeroom || '' }),
          h('td', { kelas: 'potong-sel', teks: x.ringkasan || '' }), h('td', { teks: String(x.jumlah_mata) })));
      }
      bil += d.senarai.length;
      const ditapis = q.value || ting.value || hr.value || dari.value || hingga.value;
      kira.textContent = d.jumlah ? `${bil} daripada ${d.jumlah} rekod` : ditapis ? 'Tiada rekod sepadan dengan penapis.' : 'Belum ada rekod dalam sesi ini.';
      lagi.hidden = bil >= d.jumlah;
    } catch (e) { if (!tamatSesi(e) && ini === giliran) kosongkan(senaraiEl).append(kotakRalat(e, () => muat())); }
  }
  await muat();
}
