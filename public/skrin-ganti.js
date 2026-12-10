// Skrin ganti: "Akan datang" (fasa belum dibina), tiada kebenaran, tidak dijumpai.
import { h, kosongkan } from './ui.js';

export function paparAkanDatang(el, skrin) {
  kosongkan(el).append(h('h1', { teks: skrin.label }),
    h('div', { kelas: 'kad kosong' },
      h('p', { kelas: 'lencana menunggu', teks: `${skrin.s} · dibina dalam Fasa ${skrin.fasa}` }),
      h('p', { teks: 'Skrin ini belum tersedia dalam versi semasa.' }),
      skrin.huraian ? h('p', { kelas: 'kecil', teks: skrin.huraian }) : null));
}

export function paparTiadaKebenaran(el) {
  kosongkan(el).append(h('h1', { teks: 'Tiada kebenaran' }),
    h('div', { kelas: 'kad kosong', role: 'alert' },
      h('p', { teks: 'Anda tiada kebenaran untuk halaman ini.' }),
      h('a', { kelas: 'btn', href: '#/utama' }, 'Kembali ke Halaman Utama')));
}

export function paparTidakDijumpai(el) {
  kosongkan(el).append(h('h1', { teks: 'Halaman tidak dijumpai' }),
    h('div', { kelas: 'kad kosong' }, h('p', { teks: 'Halaman yang diminta tidak wujud.' }), h('a', { kelas: 'btn', href: '#/utama' }, 'Kembali ke Halaman Utama')));
}
