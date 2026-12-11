// S-06 Profil Pelajar: cari pelajar, jumlah merit, demerit, baki bersih dan sejarah.
import { h, kosongkan } from './ui.js';
import { api } from './api.js';
import { kotakRalat, tamatSesi, tarikhPapar } from './bantu.js';
import { pemilihPelajar, huraianPelajar } from './pilih-pelajar.js';

export async function paparProfil(el, [id]) {
  kosongkan(el).append(h('p', { kelas: 'memuat', teks: 'Memuatkan...' }));
  if (!/^[1-9]\d{0,9}$/.test(id || '')) {
    try {
      const { senarai } = await api('/api/pelajar/roster');
      kosongkan(el).append(h('h1', { teks: 'Profil Pelajar' }),
        senarai.length ? h('div', { kelas: 'kad borang' }, pemilihPelajar({ roster: senarai, apabilaPilih: (p) => { if (p) location.hash = '#/pelajar/' + p.id; } }))
          : h('div', { kelas: 'kad kosong' }, h('p', { teks: 'Belum ada pelajar dalam sesi aktif.' })));
    } catch (e) { if (!tamatSesi(e)) kosongkan(el).append(kotakRalat(e, () => paparProfil(el, [id]))); }
    return;
  }
  let skop = 'sesi';
  async function muat() {
    let d;
    try { d = await api(`/api/pelajar/${id}/profil?skop=${skop}`); }
    catch (e) { if (!tamatSesi(e)) kosongkan(el).append(kotakRalat(e, muat)); return; }
    const x = d.pelajar;
    const kad = (tajuk, angka, nota, kelas) => h('div', { kelas: 'kad ringkas ' + kelas }, h('p', { kelas: 'label', teks: tajuk }), h('p', { kelas: 'angka', teks: String(angka) }), h('p', { kelas: 'kecil', teks: nota }));
    const tab = [['sesi', d.sesi ? 'Sesi ' + d.sesi.nama : 'Sesi ini'], ['semua', 'Sepanjang pengajian']].map(([v, l]) =>
      h('button', { kelas: 'tab', type: 'button', role: 'tab', 'aria-selected': String(skop === v), onclick: () => { skop = v; muat(); } }, l));
    kosongkan(el).append(
      h('p', { kelas: 'tiada-cetak' }, h('a', { href: '#/pelajar' }, '‹ Cari pelajar lain')),
      h('h1', { teks: x.nama }),
      h('p', { kelas: 'kecil', teks: x.tingkatan ? huraianPelajar(x) : x.no_maktab }),
      x.status !== 'AKTIF' ? h('p', {}, h('span', { kelas: 'lencana ralat', teks: x.status }), ' ', tarikhPapar(x.tarikh_keluar)) : '',
      h('div', { kelas: 'tabs tiada-cetak', role: 'tablist' }, tab),
      h('div', { kelas: 'grid-ringkas tiga' },
        kad('Demerit', d.demerit.mata, d.demerit.bil + ' rekod', 'demerit'), kad('Merit', d.merit.mata, d.merit.bil + ' rekod', 'merit'),
        kad('Baki bersih', d.bersih, 'merit tolak demerit', d.bersih < 0 ? 'demerit' : 'merit')),
      h('div', { kelas: 'baris hujung tiada-cetak' }, h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => window.print() }, 'Cetak')),
      h('h2', { teks: 'Sejarah rekod' }),
      d.sejarah.length ? h('div', {}, d.sejarah.map((r) => h('a', { kelas: 'kad kad-rekod ' + r.jenis, href: `#/rekod/${r.jenis}/${r.id}` },
        h('div', {}, h('h3', { teks: r.ringkasan || '' }), h('p', { kelas: 'kecil', teks: [tarikhPapar(r.tarikh), r.jenis === 'demerit' ? 'Demerit' : 'Merit', 'Sesi ' + r.sesi, r.pelapor_nama].join(' · ') })),
        h('span', { kelas: 'mata', teks: String(r.jumlah_mata) }))))
        : h('div', { kelas: 'kad kosong' }, h('p', { teks: 'Tiada rekod bagi tempoh ini.' })));
  }
  await muat();
}
