// S-10 Import: tampal dari Excel atau muat naik CSV, pratonton, import berkelompok 100 baris, laporan.
import { h, kosongkan } from './ui.js';
import { api } from './api.js';
import { medan, pilih, kotakRalat, mesejRalat, tamatSesi } from './bantu.js';
import { huraiImport, LAJUR } from './hurai.js';

const KELOMPOK = 100;
const RALAT_BARIS = { 'tingkatan-tidak-sah': 'tingkatan mesti 1 hingga 5', 'no-maktab-tidak-sah': 'No Maktab tidak sah', 'nama-tidak-sah': 'nama kosong atau terlalu panjang', 'homeroom-tidak-sah': 'homeroom terlalu panjang', 'kelas-tidak-sah': 'kelas terlalu panjang' };

export async function paparImport(el) {
  let sesiBoleh = [];
  try { sesiBoleh = (await api('/api/sesi')).senarai.filter((s) => s.status !== 'TUTUP').sort((a) => (a.status === 'AKTIF' ? -1 : 1)); }
  catch (e) { if (tamatSesi(e)) return; }
  const pilihSesi = pilih(sesiBoleh.map((s) => [String(s.id), `${s.nama} (${s.status === 'AKTIF' ? 'aktif' : 'dirancang'})`]), sesiBoleh[0]?.id ?? '');
  const sesiId = () => (pilihSesi.value ? { sesi_id: Number(pilihSesi.value) } : {});
  const teks = h('textarea', { rows: 8, placeholder: 'tingkatan\tno_maktab\tnama\thomeroom\tkelas', spellcheck: 'false' });
  const fail = h('input', { type: 'file', accept: '.csv,.txt,.tsv,text/csv' });
  const hasil = h('div', { 'aria-live': 'polite' });
  fail.addEventListener('change', async () => { if (fail.files[0]) { teks.value = await fail.files[0].text(); pratonton(); } });
  pilihSesi.addEventListener('change', () => kosongkan(hasil));
  kosongkan(el).append(h('h1', { teks: 'Import Pelajar' }),
    h('div', { kelas: 'kad' },
      sesiBoleh.length > 1 ? medan('Import ke sesi', pilihSesi) : null,
      h('p', { kelas: 'kecil', teks: `Lajur: ${LAJUR.join(', ')}. Pelajar dipadankan ikut No Maktab, jadi import boleh diulang tanpa pendua.` }),
      medan('Muat naik fail CSV', fail), medan('Atau tampal dari Excel', teks),
      h('button', { kelas: 'btn', type: 'button', onclick: pratonton }, 'Pratonton')),
    hasil);

  const senaraiRalat = (tajuk, item) => (item.length ? h('div', { kelas: 'mesej amaran' }, h('strong', { teks: `${tajuk} (${item.length})` }),
    h('ul', {}, item.slice(0, 50).map((t) => h('li', { teks: t }))), item.length > 50 ? h('p', { teks: `... dan ${item.length - 50} lagi` }) : null) : null);
  const laporan = (d) => [
    senaraiRalat('Baris bermasalah, tidak diimport', d.ralat_baris.map((x) => `Baris ${x.baris}: ${RALAT_BARIS[x.ralat] || x.ralat}`)),
    senaraiRalat('No Maktab pendua dalam fail, baris pertama dipakai', d.pendua.map((x) => `Baris ${x.baris}: ${x.no_maktab}`)),
    senaraiRalat('Dilangkau kerana sudah keluar atau tamat', d.dilangkau.map((x) => `Baris ${x.baris}: ${x.no_maktab} (${x.sebab})`)),
  ];

  async function pratonton() {
    const { baris, ralat } = huraiImport(teks.value);
    if (ralat) { kosongkan(hasil).append(h('div', { kelas: 'mesej ralat', role: 'alert', teks: ralat })); return; }
    if (baris.length > 1000) { kosongkan(hasil).append(h('div', { kelas: 'mesej ralat', role: 'alert', teks: 'Maksimum 1,000 baris sekali import.' })); return; }
    kosongkan(hasil).append(h('p', { kelas: 'memuat', teks: 'Menyemak...' }));
    try {
      const d = await api('/api/import/pratonton', { method: 'POST', body: { baris, ...sesiId() } });
      kosongkan(hasil).append(h('div', { kelas: 'kad' },
        h('h2', { teks: 'Pratonton' }),
        h('p', { teks: `${baris.length} baris dibaca: ${d.baharu} pelajar baharu, ${d.dikemas} dikemas kini. Sesi ${d.sesi.nama}.` }),
        h('div', { kelas: 'jadual-bekas' }, h('table', {},
          h('thead', {}, h('tr', {}, ['Baris', 'Ting', 'No Maktab', 'Nama', 'Homeroom', 'Kelas'].map((t) => h('th', { teks: t })))),
          h('tbody', {}, baris.slice(0, 20).map((b) => h('tr', {}, [b.baris, b.tingkatan, b.no_maktab, b.nama, b.homeroom, b.kelas].map((v) => h('td', { teks: String(v) }))))))),
        baris.length > 20 ? h('p', { kelas: 'kecil', teks: '20 baris pertama dipaparkan.' }) : null,
        laporan(d),
        d.baharu + d.dikemas ? h('button', { kelas: 'btn', type: 'button', onclick: () => jalan(baris) }, `Import ${d.baharu + d.dikemas} pelajar`) : null));
    } catch (e) { if (!tamatSesi(e)) kosongkan(hasil).append(kotakRalat(e)); }
  }

  async function jalan(baris) {
    const kemajuan = h('progress', { max: baris.length, value: 0 });
    const status = h('p', { teks: 'Mengimport... jangan tutup halaman ini.' });
    kosongkan(hasil).append(h('div', { kelas: 'kad' }, status, kemajuan));
    // Pendua merentas kelompok ditapis di sini (baris pertama dipakai).
    const dilihat = new Set(), unik = [], jumlah = { baharu: 0, dikemas: 0, ralat_baris: [], pendua: [], dilangkau: [] };
    for (const b of baris) {
      const k = b.no_maktab.replace(/\s+/g, ' ').trim().toUpperCase();
      if (k && dilihat.has(k)) jumlah.pendua.push({ baris: b.baris, no_maktab: k }); else { dilihat.add(k); unik.push(b); }
    }
    for (let i = 0; i < unik.length; i += KELOMPOK) {
      try {
        const d = await api('/api/import/jalan', { method: 'POST', body: { baris: unik.slice(i, i + KELOMPOK), ...sesiId() } });
        jumlah.baharu += d.baharu; jumlah.dikemas += d.dikemas;
        for (const k of ['ralat_baris', 'pendua', 'dilangkau']) jumlah[k].push(...d[k]);
      } catch (e) {
        if (tamatSesi(e)) return;
        kosongkan(hasil).append(h('div', { kelas: 'mesej ralat', role: 'alert' }, h('p', { teks: `Import terhenti selepas ${jumlah.baharu + jumlah.dikemas} pelajar. ${mesejRalat(e)} Selamat untuk diulang.` }),
          h('button', { kelas: 'btn sekunder', type: 'button', onclick: () => jalan(baris) }, 'Cuba lagi')));
        return;
      }
      kemajuan.value = i + KELOMPOK;
    }
    kosongkan(hasil).append(h('div', { kelas: 'kad' }, h('h2', { teks: 'Import selesai' }),
      h('p', { teks: `${jumlah.baharu} baharu, ${jumlah.dikemas} dikemas kini, ${jumlah.dilangkau.length} dilangkau, ${jumlah.ralat_baris.length} ralat.` }),
      laporan(jumlah), h('a', { kelas: 'btn', href: '#/urus-pelajar' }, 'Lihat pelajar')));
  }
}
