// S-11 Urus Sesi: cipta, naik tingkatan, semak pelajar tanpa homeroom, aktifkan (sesi lama ditutup).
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
            s.status === 'RANCANG' && adaAktif ? h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => naik(s) }, 'Naik tingkatan') : null,
            s.status !== 'TUTUP' ? h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => tanpa(s) }, 'Tanpa homeroom') : null,
            s.status === 'RANCANG' ? h('button', { kelas: 'btn kecil', type: 'button', onclick: () => aktifkan(s, senarai.find((x) => x.status === 'AKTIF')) }, 'Aktifkan') : null)));
      }
    } catch (e) { if (!tamatSesi(e)) kosongkan(senaraiEl).append(kotakRalat(e, muat)); }
  }
  async function aktifkan(s, lama) {
    const isi = lama ? `Sesi ${lama.nama} akan DITUTUP dan rekodnya menjadi baca sahaja. Tindakan ini tidak boleh diundur. Pastikan backup, naik tingkatan dan import sudah dibuat.`
      : 'Import pelajar dan rekod baharu akan masuk ke sesi ini.';
    if (!(await sahkan({ tajuk: `Aktifkan sesi ${s.nama}?`, isi, tindakan: 'Aktifkan', bahaya: Boolean(lama) }))) return;
    try { await api(`/api/sesi/${s.id}/aktifkan`, { method: 'POST', body: lama ? { tutup_lama: true } : {} }); toast('Sesi diaktifkan'); } catch (e) { if (!tamatSesi(e)) toast(mesejRalat(e), 'ralat'); }
    muat();
  }
  async function naik(s) {
    if (!(await sahkan({ tajuk: `Naik tingkatan ke sesi ${s.nama}?`, isi: 'Pelajar Ting 1 hingga 4 naik satu tingkatan (tanpa homeroom). Pelajar Ting 5 ditanda TAMAT dan tidak lagi muncul dalam key-in. Buat backup dahulu.', tindakan: 'Naik tingkatan', bahaya: true }))) return;
    try { const d = await api(`/api/sesi/${s.id}/naik-tingkatan`, { method: 'POST' }); toast(`${d.naik} pelajar naik tingkatan, ${d.tamat} tamat`); }
    catch (e) { if (!tamatSesi(e)) toast(mesejRalat(e), 'ralat'); }
    muat();
  }
  async function tanpa(s) {
    try {
      const d = await api(`/api/sesi/${s.id}/tanpa-penempatan`);
      const lapis = h('div', { kelas: 'lapis' }, h('div', { kelas: 'modal lebar', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pelajar tanpa homeroom' },
        h('h2', { teks: `Tanpa homeroom, sesi ${s.nama} (${d.senarai.length})` }),
        h('p', { kelas: 'kecil', teks: 'Tetapkan melalui Import Pelajar, atau tandakan Keluar di Urus Pelajar.' }),
        h('div', { kelas: 'senarai-homeroom' }, d.senarai.length ? h('ul', { kelas: 'senarai-item' }, d.senarai.map((x) => h('li', {}, h('span', { teks: x.nama }), h('span', { kelas: 'kecil', teks: `${x.no_maktab} · ${x.tingkatan ? 'Ting ' + x.tingkatan : 'tiada penempatan'}` }))))
          : h('p', { teks: 'Semua pelajar aktif sudah ada homeroom.' })),
        h('div', { kelas: 'baris hujung' }, h('button', { kelas: 'btn sekunder', type: 'button', onclick: () => lapis.remove() }, 'Tutup'))));
      document.body.append(lapis);
    } catch (e) { if (!tamatSesi(e)) toast(mesejRalat(e), 'ralat'); }
  }
  function baru() {
    const nama = h('input', { type: 'text', maxlength: 30, placeholder: '2027' });
    const mula = h('input', { type: 'date' }), tamat = h('input', { type: 'date' });
    modalBorang({ tajuk: 'Sesi Baharu', isi: h('div', {}, medan('Nama sesi', nama, { wajib: true }), medan('Tarikh mula', mula), medan('Tarikh tamat', tamat)),
      simpan: async () => { await api('/api/sesi', { method: 'POST', body: { nama: nama.value, tarikh_mula: mula.value || null, tarikh_tamat: tamat.value || null } }); toast('Sesi dicipta'); muat(); } });
  }
  await muat();
}
