// S-09: padam kekal pelajar yang sudah keluar atau tamat melebihi tempoh simpan (F-22).
import { h, kosongkan, toast } from './ui.js';
import { api } from './api.js';
import { medan, modalBorang, kotakRalat, tamatSesi, tarikhPapar, mesejRalat } from './bantu.js';

export function bukaPadamKekal(apabilaSiap) {
  const isi = h('div', { kelas: 'senarai-homeroom' });
  const tutup = () => lapis.remove();
  const lapis = h('div', { kelas: 'lapis' }, h('div', { kelas: 'modal lebar', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Padam kekal' },
    h('h2', { teks: 'Padam kekal' }), isi,
    h('div', { kelas: 'baris hujung' }, h('button', { kelas: 'btn sekunder', type: 'button', onclick: tutup }, 'Tutup'))));
  document.body.append(lapis);

  async function muat() {
    try {
      const d = await api('/api/kekal');
      kosongkan(isi).append(h('p', { kelas: 'kecil', teks: `Pelajar yang keluar atau tamat lebih ${d.tempoh_simpan_bulan} bulan (sebelum ${tarikhPapar(d.sebelum)}). Padam kekal tidak boleh dipulihkan.` }));
      if (!d.senarai.length) isi.append(h('p', { teks: 'Tiada pelajar yang layak dipadam.' }));
      for (const x of d.senarai) {
        isi.append(h('div', { kelas: 'kad baris antara rapat' },
          h('div', { kelas: 'lentur' }, h('h3', { teks: x.nama }), h('p', { kelas: 'kecil', teks: `${x.no_maktab} · ${x.status} ${tarikhPapar(x.tarikh_keluar)} · ${x.bil_rekod} rekod` })),
          h('button', { kelas: 'btn bahaya kecil', type: 'button', onclick: () => sahPadam(x) }, 'Padam')));
      }
    } catch (e) { if (!tamatSesi(e)) kosongkan(isi).append(kotakRalat(e, muat)); }
  }
  function sahPadam(x) {
    const taip = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'characters' });
    modalBorang({ tajuk: 'Padam kekal?', tindakan: 'Padam kekal',
      isi: h('div', {}, h('p', { teks: `${x.nama}: semua rekod, gambar dan fail Drive akan dipadam. Tidak boleh dipulihkan.` }), medan('Taip PADAM untuk sahkan', taip, { wajib: true })),
      simpan: async () => {
        if (taip.value !== 'PADAM') { toast('Taip PADAM dengan huruf besar.', 'ralat'); throw new Error('belum disahkan'); }
        let d;
        do { d = await api(`/api/pelajar/${x.id}/kekal`, { method: 'DELETE', body: { sahkan: 'PADAM' } }); } while (!d.selesai);
        toast('Data pelajar dipadam kekal'); muat(); apabilaSiap();
      } });
  }
  muat();
}
