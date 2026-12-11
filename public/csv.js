// CSV untuk Excel (F-17, F-21): BOM UTF-8, CRLF, dan perlindungan formula injection. Digunakan oleh pelayar dan Worker.
function sel(v) {
  let s = v === null || v === undefined ? '' : String(v);
  // Nilai teks bermula = + - @ (atau tab/CR) diawalkan ' supaya Excel tidak menjalankannya sebagai formula.
  if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
// lajur: [[kunci, tajuk], ...]
export function csv(lajur, baris) {
  const keluar = [lajur.map(([, t]) => sel(t)).join(',')];
  for (const b of baris) keluar.push(lajur.map(([k]) => sel(b[k])).join(','));
  return '﻿' + keluar.join('\r\n') + '\r\n';
}
