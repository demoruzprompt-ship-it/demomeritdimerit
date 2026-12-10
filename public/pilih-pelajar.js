// Pemilih pelajar untuk borang key-in: penapis Tingkatan, Homeroom, Kelas dan carian nama atau No Maktab.
// Roster dimuat sekali, penapisan berlaku dalam pelayar.
import { h, kosongkan } from './ui.js';
import { medan, pilih, TINGKATAN } from './bantu.js';

const HAD_PAPAR = 30;
export const huraianPelajar = (p) => [p.no_maktab, 'Ting ' + p.tingkatan, p.homeroom, p.kelas && 'Kelas ' + p.kelas].filter(Boolean).join(' · ');

export function pemilihPelajar({ roster, awal = null, apabilaPilih }) {
  const bekas = h('div', { kelas: 'medan' });
  let dipilih = awal;

  const q = h('input', { type: 'search', placeholder: 'Taip nama atau No Maktab', autocomplete: 'off' });
  const ting = pilih([['', 'Semua tingkatan'], ...TINGKATAN], '', { 'aria-label': 'Tapis tingkatan' });
  const hr = h('select', { 'aria-label': 'Tapis homeroom' });
  const kelas = h('select', { 'aria-label': 'Tapis kelas' });
  const hasil = h('div', { kelas: 'hasil-pelajar' });

  const unik = (senarai) => [...new Set(senarai.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ms', { numeric: true }));
  function isiPenapis() {
    const asas = roster.filter((p) => !ting.value || String(p.tingkatan) === ting.value);
    for (const [el, label, nilai] of [[hr, 'Semua homeroom', unik(asas.map((p) => p.homeroom))], [kelas, 'Semua kelas', unik(asas.map((p) => p.kelas))]]) {
      const lama = el.value;
      kosongkan(el).append(h('option', { value: '' }, label), ...nilai.map((v) => h('option', { value: v }, v)));
      el.value = nilai.includes(lama) ? lama : '';
    }
  }
  function cari() {
    kosongkan(hasil);
    const teks = q.value.trim().toLowerCase();
    if (!teks && !ting.value && !hr.value && !kelas.value) {
      hasil.append(h('p', { kelas: 'kecil', teks: 'Taip nama atau pilih penapis.' }));
      return;
    }
    const padan = roster.filter((p) => (!ting.value || String(p.tingkatan) === ting.value) && (!hr.value || p.homeroom === hr.value)
      && (!kelas.value || p.kelas === kelas.value) && (!teks || p.nama.toLowerCase().includes(teks) || p.no_maktab.toLowerCase().includes(teks)));
    if (!padan.length) hasil.append(h('p', { kelas: 'kecil', teks: 'Tiada pelajar dijumpai.' }));
    for (const p of padan.slice(0, HAD_PAPAR)) {
      hasil.append(h('button', { kelas: 'pilihan-pelajar', type: 'button', onclick: () => { dipilih = p; apabilaPilih(p); lukis(); } },
        h('strong', { teks: p.nama }), h('span', { kelas: 'kecil', teks: huraianPelajar(p) })));
    }
    if (padan.length > HAD_PAPAR) hasil.append(h('p', { kelas: 'kecil', teks: `${padan.length - HAD_PAPAR} lagi. Taip untuk sempitkan carian.` }));
  }
  ting.addEventListener('change', () => { isiPenapis(); cari(); });
  hr.addEventListener('change', cari);
  kelas.addEventListener('change', cari);
  q.addEventListener('input', cari);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });

  function lukis() {
    kosongkan(bekas);
    if (dipilih) {
      bekas.append(h('p', { kelas: 'label', teks: 'Pelajar' }), h('div', { kelas: 'pelajar-dipilih' },
        h('div', {}, h('strong', { teks: dipilih.nama }), h('p', { kelas: 'kecil', teks: huraianPelajar(dipilih) })),
        h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => { dipilih = null; apabilaPilih(null); lukis(); q.focus(); } }, 'Tukar')));
    } else {
      isiPenapis();
      cari();
      bekas.append(medan('Pelajar', q, { wajib: true }), h('div', { kelas: 'penapis' }, ting, hr, kelas), hasil);
    }
  }
  lukis();
  return bekas;
}
