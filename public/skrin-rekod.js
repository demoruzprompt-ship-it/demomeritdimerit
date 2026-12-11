// S-05 Butiran rekod, dengan Edit dan Padam (Admin, Key-in dan Padam).
import { h, kosongkan, toast, sahkan } from './ui.js';
import { api } from './api.js';
import { kotakRalat, mesejRalat, tamatSesi, tarikhPapar } from './bantu.js';
import { pemilihGambar, muatNaikGambar, MAKS_GAMBAR } from './gambar.js';

export async function paparButiran(el, jenis, id, { diri }) {
  kosongkan(el).append(h('p', { kelas: 'memuat', teks: 'Memuatkan...' }));
  let d;
  try { d = await api(`/api/${jenis}/${id}`); }
  catch (e) {
    if (!tamatSesi(e)) kosongkan(el).append(kotakRalat(e, () => paparButiran(el, jenis, id, { diri })), h('a', { href: '#/utama' }, 'Kembali ke Utama'));
    return;
  }
  const r = d.rekod;
  const demerit = jenis === 'demerit';
  const bolehUbah = ['ADMIN', 'KEYIN_PADAM'].includes(diri.role) && r.sesi_status !== 'TUTUP';
  const baris = (label, nilai) => (nilai ? [h('dt', { teks: label }), h('dd', { teks: nilai })] : null);

  async function padam() {
    if (!(await sahkan({ tajuk: 'Padam rekod ini?', isi: 'Padam rekod ini? Admin masih boleh memulihkannya.', tindakan: 'Padam', bahaya: true }))) return;
    try { await api(`/api/${jenis}/${id}`, { method: 'DELETE' }); toast('Rekod dipadam'); location.hash = '#/utama'; }
    catch (e) { if (!tamatSesi(e)) toast(mesejRalat(e), 'ralat'); }
  }

  async function padamGambar(g) {
    if (!(await sahkan({ tajuk: 'Padam gambar ini?', isi: 'Gambar tidak akan dipaparkan lagi pada rekod ini.', tindakan: 'Padam', bahaya: true }))) return;
    try { await api('/api/gambar/' + g.id, { method: 'DELETE' }); toast('Gambar dipadam'); paparButiran(el, jenis, id, { diri }); }
    catch (e) { if (!tamatSesi(e)) toast(mesejRalat(e), 'ralat'); }
  }

  function bahagianGambar() {
    const baki = MAKS_GAMBAR - d.gambar.length;
    if (!d.gambar.length && !d.boleh_gambar) return null;
    const grid = h('div', { kelas: 'grid-gambar' }, d.gambar.map((g, i) => {
      const img = h('img', { src: '/api/gambar/' + g.id, alt: `Gambar bukti ${i + 1}`, loading: 'lazy' });
      const pautan = h('a', { href: '/api/gambar/' + g.id, target: '_blank', rel: 'noopener' }, img);
      img.addEventListener('error', () => pautan.replaceWith(h('p', { kelas: 'kecil', teks: 'Gambar tidak dapat dipaparkan buat masa ini.' })));
      return h('figure', {}, pautan, bolehUbah ? h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => padamGambar(g) }, 'Padam') : null);
    }));
    let tambah = null;
    if (d.boleh_gambar && baki > 0) {
      const status = h('div');
      const hantar = h('button', { kelas: 'btn kecil', type: 'button', hidden: true, onclick: () => {
        hantar.hidden = true;
        muatNaikGambar(status, jenis, id, pilihan.blob(), () => paparButiran(el, jenis, id, { diri }));
      } }, 'Muat naik');
      const pilihan = pemilihGambar({ baki: () => baki, apabilaUbah: () => { hantar.hidden = !pilihan.blob().length; } });
      tambah = h('div', {}, pilihan.el, hantar, status);
    }
    return h('div', { kelas: 'kad' }, h('h2', { teks: 'Gambar' }), d.gambar.length ? grid : h('p', { kelas: 'kecil', teks: 'Belum ada gambar.' }), tambah);
  }

  kosongkan(el).append(
    h('p', {}, h('a', { href: '#/utama' }, '‹ Utama')),
    h('h1', { teks: demerit ? 'Butiran Demerit' : 'Butiran Merit' }),
    h('div', { kelas: 'kad' },
      h('div', { kelas: 'baris antara' },
        h('div', {}, h('h2', {}, h('a', { href: '#/pelajar/' + r.pelajar_id, teks: r.pelajar_nama })), h('p', { kelas: 'kecil', teks: [r.no_maktab, 'Ting ' + r.tingkatan, r.homeroom, r.kelas && 'Kelas ' + r.kelas].filter(Boolean).join(' · ') })),
        h('p', { kelas: 'jumlah-mata ' + jenis, teks: `${r.jumlah_mata} mata` })),
      demerit ? h('ul', { kelas: 'senarai-item' }, d.item.map((i) => h('li', {}, h('span', { teks: i.nama_snap }), h('span', { kelas: 'lencana', teks: `${i.kategori_snap} · ${i.mata_snap}` })))) : null,
      h('dl', {},
        baris('Tarikh', tarikhPapar(r.tarikh)),
        demerit ? null : [baris('Aktiviti', r.aktiviti), baris('Tahap', r.tahap_snap)],
        baris('Catatan', r.catatan), baris('Pelapor', r.pelapor_nama), baris('Dikey-in oleh', r.dikeyin_nama), baris('Dikemas kini oleh', r.dikemas_nama), baris('Sesi', r.sesi_nama)),
      bolehUbah ? h('div', { kelas: 'baris hujung' },
        h('a', { kelas: 'btn sekunder', href: `#/rekod/${jenis}/${id}/edit` }, 'Edit'),
        h('button', { kelas: 'btn bahaya', type: 'button', onclick: padam }, 'Padam')) : null),
    bahagianGambar() || '');
}
