// S-07 Analisis kesalahan: jadual dan carta bar SVG (tanpa pustaka luar). Tekan baris untuk lihat rekod.
import { h, kosongkan } from './ui.js';
import { api } from './api.js';
import { kotakRalat, tamatSesi, tarikhPapar } from './bantu.js';
import { penapisTempoh, butangKeluar } from './tempoh.js';

const NS = 'http://www.w3.org/2000/svg';
function bar(nilai, maks) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 100 10'); s.setAttribute('preserveAspectRatio', 'none');
  s.setAttribute('class', 'bar-carta'); s.setAttribute('aria-hidden', 'true');
  const r = document.createElementNS(NS, 'rect');
  r.setAttribute('width', String(Math.max(1, Math.round((nilai / maks) * 100)))); r.setAttribute('height', '10'); r.setAttribute('rx', '1');
  s.append(r);
  return s;
}

export async function paparAnalisis(el) {
  kosongkan(el).append(h('p', { kelas: 'memuat', teks: 'Memuatkan...' }));
  let sesi;
  try { ({ senarai: sesi } = await api('/api/sesi')); }
  catch (e) { if (!tamatSesi(e)) kosongkan(el).append(kotakRalat(e, () => paparAnalisis(el))); return; }
  const hasil = h('div'), huraian = h('p', { kelas: 'kecil' }), keluar = h('div');
  const penapis = penapisTempoh({ sesi, apabilaUbah: () => muat() });
  kosongkan(el).append(h('h1', { teks: 'Analisis Kesalahan' }), penapis.el, huraian, keluar, hasil);

  let giliran = 0;
  async function muat() {
    const ini = ++giliran, p = penapis.params();
    huraian.textContent = penapis.huraian();
    kosongkan(keluar).append(butangKeluar('/api/export/analisis?' + p));
    try {
      const d = await api('/api/analisis/kesalahan?' + p);
      if (ini !== giliran) return;
      kosongkan(hasil);
      if (!d.senarai.length) { hasil.append(h('div', { kelas: 'kad kosong' }, h('p', { teks: 'Tiada rekod bagi tempoh ini.' }))); return; }
      const maks = d.senarai[0].bilangan;
      hasil.append(h('div', { kelas: 'kad' }, h('p', { kelas: 'kecil', teks: `${d.jumlah_kejadian} kejadian. Tekan satu baris untuk lihat rekodnya.` }),
        d.senarai.map((x, i) => {
          const butiran = h('div', { hidden: true });
          const btn = h('button', { kelas: 'baris-carta' + (i === 0 ? ' teratas' : ''), type: 'button', 'aria-expanded': 'false', onclick: () => buka(x, butiran, btn, p) },
            h('span', { kelas: 'nama-carta', teks: x.nama }),
            h('span', { kelas: 'nilai-carta', teks: `${x.bilangan} (${Math.round((x.bilangan / d.jumlah_kejadian) * 100)}%)` }),
            bar(x.bilangan, maks),
            h('span', { kelas: 'kecil', teks: `${x.kategori} · ${x.jumlah_mata} mata · ${x.bil_pelajar} pelajar` }));
          return h('div', {}, btn, butiran);
        })));
    } catch (e) { if (!tamatSesi(e) && ini === giliran) kosongkan(hasil).append(kotakRalat(e, muat)); }
  }
  async function buka(x, butiran, btn, p) {
    butiran.hidden = !butiran.hidden;
    btn.setAttribute('aria-expanded', String(!butiran.hidden));
    if (butiran.hidden || butiran.firstChild) return;
    try {
      const q = new URLSearchParams(p); q.set('kesalahan', x.id);
      const d = await api('/api/analisis/rekod?' + q);
      kosongkan(butiran).append(h('ul', { kelas: 'senarai-item' }, d.senarai.map((r) => h('li', {},
        h('a', { href: '#/rekod/demerit/' + r.id, teks: r.pelajar_nama }),
        h('span', { kelas: 'kecil', teks: [tarikhPapar(r.tarikh), 'Ting ' + r.tingkatan, r.homeroom].filter(Boolean).join(' · ') })))));
    } catch (e) { if (!tamatSesi(e)) kosongkan(butiran).append(kotakRalat(e)); }
  }
  await muat();
}
