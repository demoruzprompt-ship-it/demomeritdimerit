// Penapis bersama S-07 dan S-08: tempoh (Isnin hingga Ahad, tarikh Malaysia), tingkatan dan sesi.
import { h } from './ui.js';
import { pilih, TINGKATAN, hariIniMY } from './bantu.js';

const iso = (d) => d.toISOString().slice(0, 10);
export function julat(jenis, hari = hariIniMY()) {
  const d = new Date(hari + 'T00:00:00Z');
  const y = d.getUTCFullYear(), m = d.getUTCMonth();
  if (jenis === 'bulan-ini' || jenis === 'bulan-lepas') {
    const g = jenis === 'bulan-lepas' ? -1 : 0;
    return { dari: iso(new Date(Date.UTC(y, m + g, 1))), hingga: iso(new Date(Date.UTC(y, m + g + 1, 0))) };
  }
  const isnin = new Date(d);
  isnin.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) - (jenis === 'minggu-lepas' ? 7 : 0));
  const ahad = new Date(isnin);
  ahad.setUTCDate(isnin.getUTCDate() + 6);
  return { dari: iso(isnin), hingga: iso(ahad) };
}

export function penapisTempoh({ sesi, apabilaUbah }) {
  const tempoh = pilih([['minggu-ini', 'Minggu ini'], ['minggu-lepas', 'Minggu lepas'], ['bulan-ini', 'Bulan ini'], ['bulan-lepas', 'Bulan lepas'], ['julat', 'Julat tarikh']], 'bulan-ini', { 'aria-label': 'Tempoh' });
  const ting = pilih([['', 'Semua tingkatan'], ...TINGKATAN], '', { 'aria-label': 'Tingkatan' });
  const aktif = sesi.find((s) => s.status === 'AKTIF');
  const pilihSesi = pilih(sesi.filter((s) => s.status !== 'RANCANG').map((s) => [String(s.id), 'Sesi ' + s.nama]), aktif?.id, { 'aria-label': 'Sesi' });
  const awal = julat('bulan-ini');
  const dari = h('input', { type: 'date', value: awal.dari });
  const hingga = h('input', { type: 'date', value: awal.hingga });
  const tarikh = h('div', { kelas: 'penapis', hidden: true }, h('label', { kelas: 'tapis-tarikh' }, 'Dari', dari), h('label', { kelas: 'tapis-tarikh' }, 'Hingga', hingga));
  tempoh.addEventListener('change', () => {
    tarikh.hidden = tempoh.value !== 'julat';
    if (tempoh.value !== 'julat') { const j = julat(tempoh.value); dari.value = j.dari; hingga.value = j.hingga; }
    apabilaUbah();
  });
  for (const x of [ting, pilihSesi, dari, hingga]) x.addEventListener('change', apabilaUbah);
  return {
    el: h('div', { kelas: 'tiada-cetak' }, h('div', { kelas: 'penapis' }, tempoh, ting, sesi.length > 1 ? pilihSesi : null), tarikh),
    params: () => new URLSearchParams({ dari: dari.value, hingga: hingga.value, tingkatan: ting.value, sesi: pilihSesi.value }),
    huraian: () => [dari.value.split('-').reverse().join('/') + ' hingga ' + hingga.value.split('-').reverse().join('/'), ting.value ? 'Tingkatan ' + ting.value : 'Semua tingkatan'].join(' · '),
  };
}

// Butang Export CSV dan Cetak.
export function butangKeluar(pautan) {
  return h('div', { kelas: 'baris tiada-cetak' }, h('a', { kelas: 'btn sekunder kecil', href: pautan, download: '' }, 'Export CSV'),
    h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => window.print() }, 'Cetak'));
}
