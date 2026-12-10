// S-11 Urus Sesi (Fasa 2: cipta dan aktifkan sesi pertama). Naik tingkatan ditambah pada Fasa 6.
import { h, kosongkan, ikon, toast, sahkan } from './ui.js';
import { api } from './api.js';
import { medan, modalBorang, kotakRalat, mesejRalat, tamatSesi, tarikhPapar } from './bantu.js';

const LABEL = { AKTIF: ['ok', 'Aktif'], RANCANG: ['amaran', 'Dirancang'], TUTUP: ['menunggu', 'Ditutup'] };

export async function paparSesi(el) {
  const senaraiEl = h('div');
  kosongkan(el).append(
    h('div', { kelas: 'baris atas-skrin' }, h('h1', { teks: 'Urus Sesi' }),
      h('button', { kelas: 'btn', type: 'button', onclick: baru }, ikon('tambah'), 'Sesi Baharu')),
    h('p', { kelas: 'kecil', teks: 'Rekod baharu sentiasa masuk ke sesi aktif. Hanya satu sesi boleh aktif.' }), senaraiEl);

  async function muat() {
    try {
      const { senarai } = await api('/api/sesi');
      const adaAktif = senarai.some((s) => s.status === 'AKTIF');
      kosongkan(senaraiEl);
      if (!senarai.length) senaraiEl.append(h('div', { kelas: 'kad kosong' }, h('p', { teks: 'Belum ada sesi. Mulakan dengan Sesi Baharu, contohnya 2027.' })));
      for (const s of senarai) {
        senaraiEl.append(h('div', { kelas: 'kad baris antara' },
          h('div', {}, h('h3', { teks: s.nama }), h('p', { kelas: 'kecil', teks: [s.tarikh_mula && `${tarikhPapar(s.tarikh_mula)} hingga ${tarikhPapar(s.tarikh_tamat) || '-'}`, `${s.bil_pelajar} pelajar`].filter(Boolean).join(' · ') })),
          h('div', { kelas: 'baris' }, h('span', { kelas: 'lencana ' + LABEL[s.status][0], teks: LABEL[s.status][1] }),
            s.status === 'RANCANG' && !adaAktif ? h('button', { kelas: 'btn kecil', type: 'button', onclick: () => aktifkan(s) }, 'Aktifkan') : null)));
      }
    } catch (e) { if (!tamatSesi(e)) kosongkan(senaraiEl).append(kotakRalat(e, muat)); }
  }
  async function aktifkan(s) {
    if (!(await sahkan({ tajuk: `Aktifkan sesi ${s.nama}?`, isi: 'Import pelajar dan rekod baharu akan masuk ke sesi ini.', tindakan: 'Aktifkan' }))) return;
    try { await api(`/api/sesi/${s.id}/aktifkan`, { method: 'POST' }); toast('Sesi diaktifkan'); } catch (e) { if (!tamatSesi(e)) toast(mesejRalat(e), 'ralat'); }
    muat();
  }
  function baru() {
    const nama = h('input', { type: 'text', maxlength: 30, placeholder: '2027' });
    const mula = h('input', { type: 'date' }), tamat = h('input', { type: 'date' });
    modalBorang({ tajuk: 'Sesi Baharu', isi: h('div', {}, medan('Nama sesi', nama, { wajib: true }), medan('Tarikh mula', mula), medan('Tarikh tamat', tamat)),
      simpan: async () => { await api('/api/sesi', { method: 'POST', body: { nama: nama.value, tarikh_mula: mula.value || null, tarikh_tamat: tamat.value || null } }); toast('Sesi dicipta'); muat(); } });
  }
  await muat();
}
