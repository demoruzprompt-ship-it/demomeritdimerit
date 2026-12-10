// Pembantu antara muka. Semua teks dimasukkan melalui textContent (tiada innerHTML untuk data), supaya XSS tidak mungkin.

export function h(tag, props, ...anak) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'kelas') el.className = v;
    else if (k === 'teks') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value' || k === 'disabled' || k === 'checked' || k === 'hidden') el[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  tambah(el, anak);
  return el;
}
function tambah(el, anak) {
  for (const a of anak.flat(Infinity)) {
    if (a === null || a === undefined || a === false) continue;
    el.append(a instanceof Node ? a : document.createTextNode(String(a)));
  }
}
export const kosongkan = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

// Ikon SVG sebaris (garis 1.75px, DBD seksyen 7). Pemalar dalam kod sahaja: tiada data pengguna masuk ke innerHTML.
const LALUAN = {
  utama: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  rekod: 'M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6',
  pelajar: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-7 8-7s8 3 8 7',
  analisis: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  homeroom: 'M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6',
  senarai: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  import: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  sesi: 'M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z',
  pengguna: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c0-3.5 3-6 7-6s7 2.5 7 6M17 5a3 3 0 010 6M19 14c2 .8 3 2.5 3 5',
  drive: 'M12 3L3 18h18zM3 18l4-6M21 18l-4-6M8 12h8',
  audit: 'M12 7v5l3 2M21 12a9 9 0 11-3-6.7M21 4v5h-5',
  panduan: 'M4 5a2 2 0 012-2h12v18H6a2 2 0 01-2-2zM8 7h6M8 11h6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  keluar: 'M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M10 8l-4 4 4 4M6 12h10',
  tambah: 'M12 5v14M5 12h14',
  topi: 'M2 9l10-5 10 5-10 5zM6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 9v6',
  amaran: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  ok: 'M5 12l5 5 9-10',
  ralat: 'M6 6l12 12M18 6L6 18',
  jam: 'M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z',
  kunci: 'M6 11h12v10H6zM8 11V8a4 4 0 118 0v3',
};
export function ikon(nama, saiz = 20) {
  const s = document.createElement('span');
  s.className = 'ikon';
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<svg viewBox="0 0 24 24" width="${saiz}" height="${saiz}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${LALUAN[nama] || LALUAN.rekod}"/></svg>`;
  return s;
}

// ---- toast: kanan atas (desktop), bawah (mobile). Berjaya hilang selepas 4 saat; ralat kekal sehingga ditutup. ----
let bekasToast = null;
export function toast(mesej, jenis = 'ok') {
  if (!bekasToast) { bekasToast = h('div', { kelas: 'bekas-toast', role: 'status', 'aria-live': 'polite' }); document.body.append(bekasToast); }
  const t = h('div', { kelas: 'toast ' + jenis }, h('span', { teks: mesej }),
    jenis === 'ralat' ? h('button', { kelas: 'toast-tutup', type: 'button', 'aria-label': 'Tutup', onclick: () => t.remove() }, 'Tutup') : null);
  bekasToast.append(t);
  if (jenis !== 'ralat') setTimeout(() => t.remove(), 4000);
}

// Modal pengesahan: tajuk, penerangan akibat, butang Batal dan tindakan. Memulangkan Promise<boolean>.
export function sahkan({ tajuk, isi, tindakan = 'Teruskan', bahaya = false }) {
  return new Promise((selesai) => {
    const tutup = (v) => { lapis.remove(); document.removeEventListener('keydown', kekunci); selesai(v); };
    const kekunci = (e) => { if (e.key === 'Escape') tutup(false); };
    const btnOk = h('button', { kelas: 'btn ' + (bahaya ? 'bahaya' : ''), type: 'button', onclick: () => tutup(true) }, tindakan);
    const lapis = h('div', { kelas: 'lapis', onclick: (e) => { if (e.target === lapis) tutup(false); } },
      h('div', { kelas: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': tajuk },
        h('h2', { teks: tajuk }), h('p', { teks: isi }),
        h('div', { kelas: 'baris hujung' }, h('button', { kelas: 'btn sekunder', type: 'button', onclick: () => tutup(false) }, 'Batal'), btnOk)));
    document.body.append(lapis);
    document.addEventListener('keydown', kekunci);
    btnOk.focus();
  });
}
