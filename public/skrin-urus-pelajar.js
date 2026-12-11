// S-09 Urus Pelajar: carian, tambah, edit, tukar homeroom dan kelas, tanda keluar, urus homeroom.
import { h, kosongkan, ikon, toast, sahkan } from './ui.js';
import { api } from './api.js';
import { bukaPadamKekal } from './kekal.js';
import { medan, pilih, modalBorang, kotakRalat, mesejRalat, tamatSesi, TINGKATAN, tarikhPapar, hariIniMY } from './bantu.js';

export async function paparUrusPelajar(el) {
  kosongkan(el).append(h('p', { kelas: 'memuat', teks: 'Memuatkan...' }));
  let sesi, homeroom;
  try { ({ sesi, senarai: homeroom } = await api('/api/homeroom')); }
  catch (e) { if (!tamatSesi(e)) kosongkan(el).append(kotakRalat(e, () => paparUrusPelajar(el))); return; }
  if (!sesi) {
    kosongkan(el).append(h('h1', { teks: 'Urus Pelajar' }), h('div', { kelas: 'kad kosong' }, h('p', { teks: 'Belum ada sesi aktif.' }), h('a', { kelas: 'btn', href: '#/sesi' }, 'Buka Urus Sesi')));
    return;
  }
  const q = h('input', { type: 'search', placeholder: 'Nama atau No Maktab', 'aria-label': 'Cari pelajar' });
  const fTing = pilih([['', 'Semua tingkatan'], ...TINGKATAN], '', { 'aria-label': 'Tingkatan' });
  const fStatus = pilih([['AKTIF', 'Aktif'], ['KELUAR', 'Keluar'], ['TAMAT', 'Tamat'], ['', 'Semua status']], 'AKTIF', { 'aria-label': 'Status' });
  const senaraiEl = h('div'), kira = h('p', { kelas: 'kecil', role: 'status' });
  const lagi = h('button', { kelas: 'btn sekunder', type: 'button', hidden: true, onclick: () => muat(true) }, 'Muat lagi');
  let bil = 0, giliran = 0, masaTaip;
  q.addEventListener('input', () => { clearTimeout(masaTaip); masaTaip = setTimeout(() => muat(), 300); });
  fTing.addEventListener('change', () => muat()); fStatus.addEventListener('change', () => muat());

  kosongkan(el).append(
    h('div', { kelas: 'baris atas-skrin' }, h('h1', { teks: 'Urus Pelajar' }),
      h('div', { kelas: 'baris' }, h('button', { kelas: 'btn sekunder', type: 'button', onclick: () => bukaPadamKekal(() => muat()) }, 'Padam kekal'),
        h('button', { kelas: 'btn sekunder', type: 'button', onclick: urusHomeroom }, 'Homeroom'),
        h('button', { kelas: 'btn', type: 'button', onclick: () => borang(null) }, ikon('tambah'), 'Tambah Pelajar'))),
    h('p', { kelas: 'kecil', teks: `Sesi ${sesi.nama}. Untuk ramai pelajar sekali gus, guna Import Pelajar.` }),
    h('div', { kelas: 'penapis' }, q, fTing, fStatus), kira, senaraiEl, lagi);

  async function muat(sambung = false) {
    const ini = ++giliran;
    if (!sambung) bil = 0;
    const p = new URLSearchParams({ q: q.value, tingkatan: fTing.value, status: fStatus.value, lepas: bil });
    try {
      const d = await api('/api/pelajar?' + p);
      if (ini !== giliran) return;
      if (!sambung) kosongkan(senaraiEl);
      for (const x of d.senarai) senaraiEl.append(kad(x));
      bil += d.senarai.length;
      kira.textContent = d.jumlah ? `${bil} daripada ${d.jumlah} pelajar` : 'Tiada pelajar dijumpai.';
      lagi.hidden = bil >= d.jumlah;
    } catch (e) { if (!tamatSesi(e)) kosongkan(senaraiEl).append(kotakRalat(e, () => muat())); }
  }

  const kad = (x) => h('div', { kelas: 'kad baris antara rapat' },
    h('div', {}, h('h3', {}, h('a', { href: '#/pelajar/' + x.id, teks: x.nama })),
      h('p', { kelas: 'kecil', teks: [x.no_maktab, x.tingkatan ? 'Ting ' + x.tingkatan : 'Tiada penempatan', x.homeroom, x.kelas && 'Kelas ' + x.kelas].filter(Boolean).join(' · ') }),
      x.status !== 'AKTIF' ? h('p', { kelas: 'kecil' }, h('span', { kelas: 'lencana ralat', teks: x.status }), ' ', [tarikhPapar(x.tarikh_keluar), x.sebab_keluar].filter(Boolean).join(' · ')) : null),
    h('div', { kelas: 'baris' },
      h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => borang(x) }, 'Edit'),
      x.status === 'AKTIF'
        ? h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => keluar(x) }, 'Tanda Keluar')
        : h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => aktifSemula(x) }, 'Aktifkan semula')));

  function borang(x) {
    const no = h('input', { type: 'text', maxlength: 20, value: x?.no_maktab || '', disabled: Boolean(x), autocapitalize: 'characters' });
    const nama = h('input', { type: 'text', maxlength: 120, value: x?.nama || '' });
    const ting = pilih([['', 'Pilih'], ...TINGKATAN], x?.tingkatan);
    const hr = h('select');
    const kelas = h('input', { type: 'text', maxlength: 20, value: x?.kelas || '' });
    const isiHr = () => {
      kosongkan(hr).append(h('option', { value: '' }, 'Belum ditetapkan'),
        ...homeroom.filter((z) => String(z.tingkatan) === ting.value && (z.aktif || z.id === x?.homeroom_id)).map((z) => h('option', { value: z.id }, z.nama)));
    };
    ting.addEventListener('change', isiHr); isiHr(); hr.value = String(x?.homeroom_id ?? '');
    if (hr.selectedIndex < 0) hr.value = '';
    modalBorang({ tajuk: x ? 'Edit Pelajar' : 'Tambah Pelajar',
      isi: h('div', {}, medan('No Maktab', no, { wajib: true }), medan('Nama', nama, { wajib: true }), medan('Tingkatan', ting, { wajib: true }), medan('Homeroom', hr), medan('Kelas', kelas)),
      simpan: async () => {
        const body = { nama: nama.value, tingkatan: Number(ting.value), homeroom_id: hr.value ? Number(hr.value) : null, kelas: kelas.value };
        if (x) await api('/api/pelajar/' + x.id, { method: 'PUT', body });
        else await api('/api/pelajar', { method: 'POST', body: { ...body, no_maktab: no.value } });
        toast(x ? 'Pelajar dikemas kini' : 'Pelajar ditambah'); muat();
      } });
  }
  function keluar(x) {
    const tarikh = h('input', { type: 'date', value: hariIniMY(), max: hariIniMY() });
    const sebab = h('input', { type: 'text', maxlength: 200, placeholder: 'Contoh: pindah sekolah' });
    modalBorang({ tajuk: 'Tanda Keluar', tindakan: 'Tanda Keluar',
      isi: h('div', {}, h('p', { teks: `${x.nama} tidak akan muncul dalam carian key-in. Rekod lama kekal.` }), medan('Tarikh keluar', tarikh, { wajib: true }), medan('Sebab', sebab)),
      simpan: async () => { await api(`/api/pelajar/${x.id}/keluar`, { method: 'POST', body: { tarikh: tarikh.value, sebab: sebab.value } }); toast('Pelajar ditanda keluar'); muat(); } });
  }
  async function aktifSemula(x) {
    if (!(await sahkan({ tajuk: 'Aktifkan semula?', isi: `${x.nama} akan muncul semula dalam carian key-in.`, tindakan: 'Aktifkan' }))) return;
    try { await api('/api/pelajar/' + x.id, { method: 'PUT', body: { status: 'AKTIF' } }); toast('Pelajar diaktifkan semula'); muat(); }
    catch (e) { if (!tamatSesi(e)) toast(mesejRalat(e), 'ralat'); }
  }

  function urusHomeroom() {
    const isi = h('div', { kelas: 'senarai-homeroom' });
    const ting = pilih(TINGKATAN, '1', { 'aria-label': 'Tingkatan homeroom baharu' });
    const nama = h('input', { type: 'text', maxlength: 60, placeholder: 'Nama homeroom baharu', 'aria-label': 'Nama homeroom baharu' });
    const segar = async () => { homeroom = (await api('/api/homeroom')).senarai; lukis(); };
    const buat = async (path, method, body) => {
      try { await api(path, { method, body }); await segar(); muat(); } catch (e) { if (!tamatSesi(e)) toast(mesejRalat(e), 'ralat'); }
    };
    function lukis() {
      kosongkan(isi);
      if (!homeroom.length) isi.append(h('p', { kelas: 'kecil', teks: 'Belum ada homeroom.' }));
      for (const z of homeroom) {
        const n = h('input', { type: 'text', maxlength: 60, value: z.nama, 'aria-label': `Nama homeroom tingkatan ${z.tingkatan}` });
        n.addEventListener('change', () => buat('/api/homeroom/' + z.id, 'PUT', { nama: n.value }));
        isi.append(h('div', { kelas: 'baris-homeroom' }, h('span', { kelas: 'kecil', teks: `Ting ${z.tingkatan} (${z.bil_pelajar})` }), n,
          h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => buat('/api/homeroom/' + z.id, 'PUT', { aktif: z.aktif ? 0 : 1 }) }, z.aktif ? 'Sembunyi' : 'Papar')));
      }
    }
    lukis();
    const lapis = h('div', { kelas: 'lapis' }, h('div', { kelas: 'modal lebar', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Urus homeroom' },
      h('h2', { teks: 'Homeroom' }), isi,
      h('div', { kelas: 'baris-homeroom' }, ting, nama, h('button', { kelas: 'btn kecil', type: 'button', onclick: async () => { await buat('/api/homeroom', 'POST', { tingkatan: Number(ting.value), nama: nama.value }); nama.value = ''; } }, 'Tambah')),
      h('div', { kelas: 'baris hujung' }, h('button', { kelas: 'btn sekunder', type: 'button', onclick: () => lapis.remove() }, 'Tutup'))));
    document.body.append(lapis);
  }
  await muat();
}
