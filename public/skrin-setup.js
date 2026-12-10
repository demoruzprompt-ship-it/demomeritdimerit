// S-14 Semakan Setup (versi Fasa 0: kad Semakan Setup sahaja; Sambung Drive dan Backup ditambah pada Fasa 4 dan 6). Bacaan sahaja.
import { h, kosongkan } from './ui.js';
import { api, RalatApi } from './api.js';

const LABEL = { ok: 'Sedia', ralat: 'Perlu dibaiki', amaran: 'Amaran', menunggu: 'Belum' };

export async function paparSetup(el) {
  kosongkan(el).append(h('p', { kelas: 'memuat', teks: 'Memuatkan semakan setup...' }));
  let d;
  try { d = await api('/api/setup/status'); } catch (e) {
    kosongkan(el).append(h('div', { kelas: 'mesej ralat', teks: e instanceof RalatApi && e.status === 403 ? 'Anda tiada kebenaran untuk halaman ini.' : 'Tidak dapat memuatkan semakan setup.' }));
    return;
  }
  kosongkan(el).append(
    h('h1', { teks: 'Drive dan Backup' }),
    h('section', { kelas: 'kad', 'aria-labelledby': 'tajuk-semakan' },
      h('div', { kelas: 'baris' }, h('h2', { id: 'tajuk-semakan', teks: 'Semakan Setup' }),
        h('span', { kelas: 'lencana ' + (d.hijau ? 'ok' : 'ralat'), teks: d.hijau ? 'Semua hijau' : 'Ada perkara perlu dibaiki' })),
      h('p', { kelas: 'kecil', teks: `${d.nama_sistem || ''}. Semakan ini hanya membaca, tiada data diubah.` }),
      h('ul', { kelas: 'senarai-semakan' }, d.semakan.map((s) => h('li', { 'data-semakan': s.id },
        h('span', { kelas: 'nama', teks: s.label }), h('span', { kelas: 'lencana ' + s.status, teks: LABEL[s.status] || s.status }), h('span', { kelas: 'nota', teks: s.nota }))))));
}
