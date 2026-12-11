// S-14: backup (F-21) dan tetapan privasi. Browser mengambil data halaman demi halaman supaya Worker kekal ringan.
import { h, toast } from './ui.js';
import { api, muatNaikFail } from './api.js';
import { medan, mesejRalat, tamatSesi, tarikhPapar, hariIniMY } from './bantu.js';
import { csv } from './csv.js';

const BARIS_SEFAIL = 10000; // supaya setiap fail kekal bawah 5 MB

// Memanggil `guna(nama, isi)` untuk setiap fail CSV.
async function setiapFail(status, guna) {
  const { jadual } = await api('/api/export/penuh');
  for (const [i, nama] of jadual.entries()) {
    status.textContent = `${i + 1}/${jadual.length}: ${nama}`;
    let lepas = 0, bahagian = 1, baris = [], lajur = [];
    const keluar = async (n) => { await guna(n, csv(lajur.map((x) => [x, x]), baris)); baris = []; };
    do {
      const d = await api(`/api/backup/jadual/${nama}?lepas=${lepas}`);
      lajur = d.lajur; baris.push(...d.baris); lepas = d.seterusnya;
      if (lepas && baris.length >= BARIS_SEFAIL) await keluar(`${nama}-${bahagian++}.csv`);
    } while (lepas);
    await keluar(bahagian > 1 ? `${nama}-${bahagian}.csv` : `${nama}.csv`);
  }
}

function muatTurun(nama, isi) {
  const url = URL.createObjectURL(new Blob([isi], { type: 'text/csv;charset=utf-8' }));
  const a = h('a', { href: url, download: nama });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function kadBackup({ drive, tetapan, segar }) {
  const status = h('p', { kelas: 'kecil', role: 'status' });
  const butang = [];
  async function jalan(kerja, siap) {
    butang.forEach((b) => { b.disabled = true; });
    try { await kerja(); status.textContent = ''; toast(siap); segar(); }
    catch (e) { if (!tamatSesi(e)) { status.textContent = ''; toast(mesejRalat(e), 'ralat'); } }
    butang.forEach((b) => { b.disabled = false; });
  }
  const keDrive = h('button', { kelas: 'btn', type: 'button', disabled: !drive.bersambung, onclick: () => jalan(async () => {
    await setiapFail(status, (nama, isi) => muatNaikFail('/api/backup/drive?nama=' + nama, new Blob([isi], { type: 'text/csv' })));
    await api('/api/backup/drive/selesai', { method: 'POST' });
  }, 'Backup disimpan ke Drive') }, 'Backup ke Drive');
  const penuh = h('button', { kelas: 'btn sekunder', type: 'button', onclick: () => jalan(
    () => setiapFail(status, async (nama, isi) => { muatTurun(`${hariIniMY()}-${nama}`, isi); await new Promise((r) => setTimeout(r, 400)); }),
    'Fail dimuat turun') }, 'Muat turun semua (CSV)');
  butang.push(keDrive, penuh);
  return h('section', { kelas: 'kad', 'aria-labelledby': 'tajuk-backup' },
    h('h2', { id: 'tajuk-backup', teks: 'Backup' }),
    h('p', { teks: tetapan.backup_terakhir ? `Backup ke Drive terakhir: ${tarikhPapar(tetapan.backup_terakhir)}.` : 'Belum pernah backup ke Drive.' }),
    h('p', { kelas: 'kecil', teks: 'Buat sebulan sekali dan sebelum tukar sesi. 12 backup terkini disimpan dalam folder Backup.' }),
    h('div', { kelas: 'baris' }, keDrive, penuh), status);
}

export function kadPrivasi({ tetapan }) {
  const emel = h('input', { type: 'email', maxlength: 120, value: tetapan.emel_hubungan, placeholder: 'unit.asrama@contoh.edu.my' });
  const bulan = h('input', { type: 'number', min: 1, max: 120, value: String(tetapan.tempoh_simpan_bulan) });
  const simpan = h('button', { kelas: 'btn', type: 'button', onclick: async () => {
    try { await api('/api/tetapan', { method: 'PUT', body: { emel_hubungan: emel.value.trim(), tempoh_simpan_bulan: Number(bulan.value) } }); toast('Tetapan disimpan'); }
    catch (e) { if (!tamatSesi(e)) toast(mesejRalat(e), 'ralat'); }
  } }, 'Simpan');
  return h('section', { kelas: 'kad', 'aria-labelledby': 'tajuk-privasi' },
    h('h2', { id: 'tajuk-privasi', teks: 'Privasi' }),
    medan('Emel hubungan (dipaparkan di halaman Notis Privasi)', emel),
    medan('Simpan data pelajar selepas keluar atau tamat (bulan)', bulan),
    h('div', { kelas: 'baris' }, simpan, h('a', { href: '/privasi', target: '_blank', rel: 'noopener' }, 'Lihat Notis Privasi')));
}
