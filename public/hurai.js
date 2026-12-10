// Hurai teks import (S-10): tampalan Excel (dipisah tab) atau CSV (koma atau koma bertitik), dengan petikan "...".
// Fungsi tulen supaya boleh diuji tanpa pelayar. Lajur: tingkatan, no_maktab, nama, homeroom, kelas.

export const LAJUR = ['tingkatan', 'no_maktab', 'nama', 'homeroom', 'kelas'];
const ALIAS = { tingkatan: 'tingkatan', ting: 'tingkatan', no_maktab: 'no_maktab', 'no maktab': 'no_maktab', 'no. maktab': 'no_maktab', nama: 'nama', homeroom: 'homeroom', kelas: 'kelas' };

export function huraiSel(teks, pemisah) {
  const baris = [];
  let sel = '', medan = [], petik = false;
  for (let i = 0; i < teks.length; i++) {
    const x = teks[i];
    if (petik) {
      if (x === '"' && teks[i + 1] === '"') { sel += '"'; i++; } else if (x === '"') petik = false; else sel += x;
    } else if (x === '"' && sel === '') petik = true;
    else if (x === pemisah) { medan.push(sel); sel = ''; }
    else if (x === '\n' || x === '\r') {
      if (x === '\r' && teks[i + 1] === '\n') i++;
      medan.push(sel); baris.push(medan); sel = ''; medan = [];
    } else sel += x;
  }
  if (sel !== '' || medan.length) { medan.push(sel); baris.push(medan); }
  return baris;
}

// Memulangkan { baris: [{ baris, tingkatan, no_maktab, nama, homeroom, kelas }] } atau { ralat: 'mesej' }.
// `baris` = nombor baris dalam fail (baris tajuk = 1).
export function huraiImport(teks) {
  const t = String(teks || '').replace(/^﻿/, '');
  if (!t.trim()) return { ralat: 'Tiada data. Tampal baris daripada Excel atau pilih fail CSV.' };
  const pertama = t.split(/\r?\n/, 1)[0];
  const pemisah = pertama.includes('\t') ? '\t' : pertama.includes(';') && !pertama.includes(',') ? ';' : ',';
  const grid = huraiSel(t, pemisah);
  const tajuk = grid[0].map((s) => ALIAS[s.trim().toLowerCase()] || null);
  const adaTajuk = tajuk.includes('no_maktab');
  if (adaTajuk) {
    const tiada = ['tingkatan', 'no_maktab', 'nama'].filter((k) => !tajuk.includes(k));
    if (tiada.length) return { ralat: 'Lajur tiada dalam baris tajuk: ' + tiada.join(', ') };
  } else if (grid[0].length < 3) return { ralat: 'Susunan lajur mesti: ' + LAJUR.join(', ') };
  const peta = adaTajuk ? tajuk : LAJUR;
  const hasil = [];
  for (let i = adaTajuk ? 1 : 0; i < grid.length; i++) {
    if (grid[i].every((s) => !s.trim())) continue;
    const o = { baris: i + 1 };
    for (const k of LAJUR) { const j = peta.indexOf(k); o[k] = j >= 0 ? (grid[i][j] ?? '').trim() : ''; }
    hasil.push(o);
  }
  return hasil.length ? { baris: hasil } : { ralat: 'Tiada baris data selepas tajuk.' };
}
