// S-15 Audit Log (dengan penapis) dan Rekod Dipadam.
import { h, kosongkan } from './ui.js';
import { api } from './api.js';
import { pilih, kotakRalat, tamatSesi } from './bantu.js';
import { paparDipadam } from './skrin-dipadam.js';

const TINDAKAN = {
  LOG_MASUK: 'Log masuk', LOG_MASUK_DITOLAK: 'Log masuk ditolak', PENGGUNA_UBAH: 'Pengguna diubah', REKOD_CIPTA: 'Rekod dicipta', REKOD_EDIT: 'Rekod diedit',
  REKOD_PADAM: 'Rekod dipadam', REKOD_PULIH: 'Rekod dipulihkan', GAMBAR_TAMBAH: 'Gambar ditambah', GAMBAR_PADAM: 'Gambar dipadam', PELAJAR_UBAH: 'Pelajar diubah',
  HOMEROOM_UBAH: 'Homeroom diubah', SENARAI_UBAH: 'Senarai diubah', IMPORT: 'Import', SESI_CIPTA: 'Sesi dicipta', SESI_AKTIF: 'Sesi diaktifkan',
  SESI_NAIK_TINGKATAN: 'Naik tingkatan', DRIVE_SAMBUNG: 'Drive disambung', DRIVE_PUTUS: 'Drive diputuskan', TETAPAN_UBAH: 'Tetapan diubah',
  EXPORT: 'Export', BACKUP: 'Backup', PADAM_KEKAL: 'Padam kekal',
};
const masaMY = (iso) => new Date(iso).toLocaleString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'short', timeStyle: 'short' });
let tabAktif = 'log';

export async function paparAudit(el) {
  const isi = h('div');
  const tab = [['log', 'Log tindakan'], ['dipadam', 'Rekod dipadam']].map(([v, l]) =>
    h('button', { kelas: 'tab', type: 'button', role: 'tab', onclick: () => { tabAktif = v; lukis(); } }, l));
  kosongkan(el).append(h('h1', { teks: 'Audit Log' }), h('div', { kelas: 'tabs', role: 'tablist' }, tab), isi);
  function lukis() {
    tab.forEach((t, i) => t.setAttribute('aria-selected', String(['log', 'dipadam'][i] === tabAktif)));
    const bekas = h('div');
    kosongkan(isi).append(bekas);
    return tabAktif === 'log' ? log(bekas) : paparDipadam(bekas);
  }
  await lukis();
}

async function log(el) {
  const emel = pilih([['', 'Semua pengguna']], '', { 'aria-label': 'Pengguna' });
  const tindakan = pilih([['', 'Semua tindakan'], ...Object.entries(TINDAKAN)], '', { 'aria-label': 'Tindakan' });
  const dari = h('input', { type: 'date' }), hingga = h('input', { type: 'date' });
  const badan = h('tbody'), kira = h('p', { kelas: 'kecil', role: 'status' });
  const lagi = h('button', { kelas: 'btn sekunder', type: 'button', hidden: true, onclick: () => muat(true) }, 'Muat lagi');
  el.append(h('div', { kelas: 'penapis' }, emel, tindakan, h('label', { kelas: 'tapis-tarikh' }, 'Dari', dari), h('label', { kelas: 'tapis-tarikh' }, 'Hingga', hingga)),
    kira, h('div', { kelas: 'kad jadual-bekas' }, h('table', {}, h('thead', {}, h('tr', {}, ['Masa', 'Pengguna', 'Tindakan', 'Butiran'].map((t) => h('th', { teks: t })))), badan)), lagi);
  for (const x of [emel, tindakan, dari, hingga]) x.addEventListener('change', () => muat());
  let bil = 0, giliran = 0, diisi = false;
  async function muat(sambung = false) {
    const ini = ++giliran;
    if (!sambung) bil = 0;
    try {
      const d = await api('/api/audit?' + new URLSearchParams({ emel: emel.value, tindakan: tindakan.value, dari: dari.value, hingga: hingga.value, lepas: bil }));
      if (ini !== giliran) return;
      if (!diisi) { diisi = true; emel.append(...d.pengguna.map((e) => h('option', { value: e }, e))); }
      if (!sambung) kosongkan(badan);
      for (const x of d.senarai) {
        badan.append(h('tr', {}, h('td', { teks: masaMY(x.masa) }), h('td', { teks: x.pengguna_emel || '-' }), h('td', { teks: TINDAKAN[x.tindakan] || x.tindakan }),
          h('td', { kelas: 'potong-sel', title: x.butiran || '', teks: x.butiran || '' })));
      }
      bil += d.senarai.length;
      kira.textContent = bil ? `${bil} tindakan dipaparkan` : 'Tiada tindakan sepadan.';
      lagi.hidden = !d.ada_lagi;
    } catch (e) { if (!tamatSesi(e) && ini === giliran) { kosongkan(badan); kira.textContent = ''; el.append(kotakRalat(e)); } }
  }
  await muat();
}
