// S-15 (bahagian Fasa 3): rekod dipadam dengan butang Pulih. Paparan log audit penuh dibina pada Fasa 6.
import { h, kosongkan, toast, sahkan } from './ui.js';
import { api } from './api.js';
import { kotakRalat, mesejRalat, tamatSesi, tarikhPapar } from './bantu.js';

export async function paparDipadam(el) {
  const senaraiEl = h('div');
  kosongkan(el).append(h('h1', { teks: 'Audit Log' }), h('p', { kelas: 'kecil', teks: 'Paparan log tindakan akan ditambah pada Fasa 6. Tindakan sudah pun direkodkan.' }),
    h('h2', { teks: 'Rekod dipadam' }), senaraiEl);

  async function muat() {
    try {
      const { senarai } = await api('/api/dipadam');
      kosongkan(senaraiEl);
      if (!senarai.length) senaraiEl.append(h('div', { kelas: 'kad kosong' }, h('p', { teks: 'Tiada rekod dipadam.' })));
      for (const x of senarai) {
        senaraiEl.append(h('div', { kelas: 'kad baris antara rapat' },
          h('div', { kelas: 'lentur' }, h('h3', { teks: x.pelajar_nama }),
            h('p', { kelas: 'kecil', teks: `${x.jenis === 'demerit' ? 'Demerit' : 'Merit'} ${x.jumlah_mata} mata · ${tarikhPapar(x.tarikh)} · ${x.ringkasan || ''}` }),
            h('p', { kelas: 'kecil', teks: `Dipadam ${tarikhPapar(x.dipadam_pada)} oleh ${x.dipadam_nama || '-'}` })),
          h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => pulih(x) }, 'Pulih')));
      }
    } catch (e) { if (!tamatSesi(e)) kosongkan(senaraiEl).append(kotakRalat(e, muat)); }
  }
  async function pulih(x) {
    if (!(await sahkan({ tajuk: 'Pulihkan rekod?', isi: `Rekod ${x.pelajar_nama} akan dikira semula.`, tindakan: 'Pulih' }))) return;
    try { await api(`/api/${x.jenis}/${x.id}/pulih`, { method: 'POST' }); toast('Rekod dipulihkan'); }
    catch (e) { if (!tamatSesi(e)) toast(mesejRalat(e), 'ralat'); }
    muat();
  }
  await muat();
}
