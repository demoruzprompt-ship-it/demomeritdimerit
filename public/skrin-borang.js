// S-03 Rekod Demerit dan S-04 Rekod Merit (juga digunakan untuk edit dari S-05).
// Mata yang dipaparkan hanya anggaran; server mengira semula semasa menyimpan.
import { h, kosongkan, toast } from './ui.js';
import { api, RalatApi } from './api.js';
import { medan, kotakRalat, mesejRalat, tamatSesi, hariIniMY } from './bantu.js';
import { pemilihPelajar } from './pilih-pelajar.js';
import { pemilihGambar, muatNaikGambar } from './gambar.js';

const KATEGORI = ['RINGAN', 'SEDERHANA', 'BERAT', 'AMAT BERAT'];
const kunciDraf = (jenis) => 'md_draf_' + jenis;
const bacaDraf = (jenis) => { try { return JSON.parse(sessionStorage.getItem(kunciDraf(jenis))); } catch { return null; } };
const simpanDraf = (jenis, v) => { try { sessionStorage.setItem(kunciDraf(jenis), JSON.stringify(v)); } catch { /* storan tidak tersedia */ } };
const buangDraf = (jenis) => { try { sessionStorage.removeItem(kunciDraf(jenis)); } catch { /* abaikan */ } };

export async function paparBorang(el, jenis, { diri, id = null }) {
  const demerit = jenis === 'demerit';
  const tajuk = (id ? 'Edit ' : '') + (demerit ? 'Rekod Demerit' : 'Rekod Merit');
  kosongkan(el).append(h('h1', { teks: tajuk }), h('p', { kelas: 'memuat', teks: 'Memuatkan...' }));
  let roster, sesi, pilihanJenis, lama = null;
  try {
    [{ senarai: roster, sesi }, { senarai: pilihanJenis }, lama] = await Promise.all([
      api('/api/pelajar/roster'),
      api(demerit ? '/api/jenis-kesalahan' : '/api/jenis-merit'),
      id ? api(`/api/${jenis}/${id}`) : null,
    ]);
  } catch (e) {
    if (!tamatSesi(e)) kosongkan(el).append(h('h1', { teks: tajuk }), kotakRalat(e, () => paparBorang(el, jenis, { diri, id })));
    return;
  }
  if (!sesi || (!roster.length && !id)) {
    kosongkan(el).append(h('h1', { teks: tajuk }), h('div', { kelas: 'kad kosong' },
      h('p', { teks: sesi ? 'Belum ada pelajar dalam sesi ini. Minta Admin mengimport pelajar.' : 'Belum ada sesi aktif. Minta Admin mencipta sesi.' })));
    return;
  }

  const r = lama?.rekod;
  const draf = id ? null : bacaDraf(jenis);
  const nilai = r
    ? { pelajar_id: r.pelajar_id, tarikh: r.tarikh, catatan: r.catatan || '', pelapor_nama: r.pelapor_nama, aktiviti: r.aktiviti || '', jenis_merit_id: r.jenis_merit_id, kesalahan: lama.item.map((i) => i.jenis_kesalahan_id) }
    : { pelajar_id: null, tarikh: hariIniMY(), catatan: '', pelapor_nama: diri.nama, aktiviti: '', jenis_merit_id: null, kesalahan: [], ...(draf || {}) };

  let awal = roster.find((p) => p.id === nilai.pelajar_id) || null;
  if (!awal && r) awal = { id: r.pelajar_id, nama: r.pelajar_nama, no_maktab: r.no_maktab, tingkatan: r.tingkatan, homeroom: r.homeroom, kelas: r.kelas };
  if (!awal) nilai.pelajar_id = null;

  // Pilihan lama pada rekod (mungkin sudah dinyahaktif) kekal boleh dipilih semasa edit, dengan mata asal.
  if (r && demerit) {
    for (const i of lama.item) {
      const k = pilihanJenis.find((x) => x.id === i.jenis_kesalahan_id);
      const asal = { id: i.jenis_kesalahan_id, nama: i.nama_snap, kategori: i.kategori_snap, mata: i.mata_snap, wajib_catatan: k?.wajib_catatan || 0, aktif: 1 };
      if (k) Object.assign(k, asal); else pilihanJenis.push(asal);
    }
  }
  if (r && !demerit) {
    const asal = { id: r.jenis_merit_id, nama: r.tahap_snap, mata: r.jumlah_mata, aktif: 1 };
    const k = pilihanJenis.find((x) => x.id === asal.id);
    if (k) Object.assign(k, asal); else pilihanJenis.push(asal);
  }
  pilihanJenis = pilihanJenis.filter((k) => k.aktif);
  nilai.kesalahan = nilai.kesalahan.filter((x) => pilihanJenis.some((k) => k.id === x));
  const dipilih = new Set(nilai.kesalahan);

  const tarikh = h('input', { type: 'date', value: nilai.tarikh, max: hariIniMY() });
  const catatan = h('textarea', { rows: 3, maxlength: 500 });
  catatan.value = nilai.catatan;
  const pelapor = h('input', { type: 'text', maxlength: 80, value: nilai.pelapor_nama });
  const aktiviti = h('input', { type: 'text', maxlength: 200, value: nilai.aktiviti, placeholder: 'Contoh: Wakil sekolah pertandingan bahas' });
  const jumlah = h('p', { kelas: 'jumlah-mata ' + jenis, role: 'status' });
  const labelCatatan = h('span');
  const ralat = h('div', { role: 'alert' });
  const butang = h('button', { kelas: 'btn ' + (demerit ? 'bahaya' : 'merit'), type: 'submit' }, id ? 'Simpan perubahan' : 'Simpan rekod');

  const kumpul = () => ({
    pelajar_id: nilai.pelajar_id, tarikh: tarikh.value, catatan: catatan.value, pelapor_nama: pelapor.value,
    ...(demerit ? { kesalahan: [...dipilih] } : { aktiviti: aktiviti.value, jenis_merit_id: nilai.jenis_merit_id }),
  });
  function berubah() {
    const mata = demerit
      ? pilihanJenis.filter((k) => dipilih.has(k.id)).reduce((s, k) => s + k.mata, 0)
      : pilihanJenis.find((k) => k.id === nilai.jenis_merit_id)?.mata || 0;
    jumlah.textContent = `Jumlah mata: ${mata}` + (demerit ? ` (${dipilih.size} kesalahan)` : '');
    const wajib = demerit && pilihanJenis.some((k) => dipilih.has(k.id) && k.wajib_catatan);
    labelCatatan.textContent = wajib ? 'Wajib diisi untuk kesalahan yang dipilih.' : '';
    if (!id) simpanDraf(jenis, kumpul());
  }

  let bahagianJenis;
  if (demerit) {
    const tapis = h('input', { type: 'search', placeholder: 'Cari kesalahan', 'aria-label': 'Cari kesalahan' });
    const kumpulan = KATEGORI.map((kat) => {
      const item = pilihanJenis.filter((k) => k.kategori === kat);
      if (!item.length) return null;
      return h('div', { kelas: 'kumpulan-kesalahan' }, h('p', { kelas: 'label', teks: kat }), item.map((k) => {
        const kotak = h('input', { type: 'checkbox', checked: dipilih.has(k.id) });
        kotak.addEventListener('change', () => {
          if (kotak.checked && dipilih.size >= 10) { kotak.checked = false; toast('Maksimum 10 kesalahan setiap rekod.', 'ralat'); return; }
          if (kotak.checked) dipilih.add(k.id); else dipilih.delete(k.id);
          berubah();
        });
        return h('label', { kelas: 'pilihan' }, kotak, h('span', { teks: k.nama }), h('span', { kelas: 'lencana', teks: String(k.mata) }));
      }));
    });
    tapis.addEventListener('input', () => {
      const t = tapis.value.trim().toLowerCase();
      for (const g of kumpulan.filter(Boolean)) {
        let ada = false;
        for (const l of g.querySelectorAll('label')) { l.hidden = Boolean(t) && !l.textContent.toLowerCase().includes(t); ada ||= !l.hidden; }
        g.hidden = !ada;
      }
    });
    tapis.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
    bahagianJenis = h('fieldset', {}, h('legend', { kelas: 'label wajib', teks: 'Kesalahan' }), tapis, h('div', { kelas: 'senarai-kesalahan' }, kumpulan));
  } else {
    bahagianJenis = h('fieldset', {}, h('legend', { kelas: 'label wajib', teks: 'Tahap' }), pilihanJenis.map((k) => {
      const radio = h('input', { type: 'radio', name: 'tahap', checked: nilai.jenis_merit_id === k.id });
      radio.addEventListener('change', () => { nilai.jenis_merit_id = k.id; berubah(); });
      return h('label', { kelas: 'pilihan' }, radio, h('span', { teks: k.nama }), h('span', { kelas: 'lencana ok', teks: String(k.mata) }));
    }));
  }

  // Gambar ditambah semasa rekod dicipta; untuk rekod sedia ada, tambah dari halaman butiran.
  const gambar = id ? null : pemilihGambar();

  const borang = h('form', { kelas: 'kad borang', novalidate: true, onsubmit: hantar },
    pemilihPelajar({ roster, awal, apabilaPilih: (p) => { nilai.pelajar_id = p?.id || null; berubah(); } }),
    medan('Tarikh', tarikh, { wajib: true }),
    demerit ? null : medan('Aktiviti', aktiviti, { wajib: true }),
    bahagianJenis,
    medan('Catatan', catatan), h('p', { kelas: 'kecil' }, labelCatatan),
    medan('Nama pelapor', pelapor, { wajib: true }),
    gambar?.el,
    jumlah, ralat, butang);
  borang.addEventListener('input', berubah);
  kosongkan(el).append(h('h1', { teks: tajuk }), borang);
  berubah();

  async function hantar(ev) {
    ev.preventDefault();
    kosongkan(ralat);
    const body = kumpul();
    const kurang = !body.pelajar_id ? 'Pilih pelajar.'
      : demerit && !body.kesalahan.length ? 'Pilih sekurang-kurangnya satu kesalahan.'
      : !demerit && !body.aktiviti.trim() ? 'Isi aktiviti.'
      : !demerit && !body.jenis_merit_id ? 'Pilih tahap merit.' : null;
    if (kurang) { ralat.append(h('p', { kelas: 'mesej ralat', teks: kurang })); return; }
    butang.disabled = true;
    try {
      const d = await api(id ? `/api/${jenis}/${id}` : `/api/${jenis}`, { method: id ? 'PUT' : 'POST', body });
      if (id) { toast('Rekod dikemas kini'); location.hash = `#/rekod/${jenis}/${id}`; return; }
      buangDraf(jenis);
      berjaya(d);
    } catch (e) {
      if (tamatSesi(e)) return;
      const tidakDisimpan = !(e instanceof RalatApi) || e.status === 0 || e.status >= 500;
      ralat.append(h('p', { kelas: 'mesej ralat', teks: tidakDisimpan ? 'Tidak berjaya disimpan, cuba lagi.' : mesejRalat(e) }));
      butang.disabled = false;
    }
  }

  function berjaya(d) {
    const blobs = gambar?.blob() || [];
    const statusGambar = h('div');
    kosongkan(el).append(h('h1', { teks: tajuk }), h('div', { kelas: 'kad kosong' },
      h('p', { kelas: 'mesej ok', role: 'status', teks: `Rekod disimpan, jumlah mata ${d.jumlah_mata}.` }),
      statusGambar,
      h('div', { kelas: 'baris tengah' },
        h('button', { kelas: 'btn', type: 'button', onclick: () => paparBorang(el, jenis, { diri }) }, 'Rekod lagi'),
        h('a', { kelas: 'btn sekunder', href: `#/rekod/${jenis}/${d.id}` }, 'Lihat rekod'),
        h('a', { kelas: 'btn sekunder', href: '#/utama' }, 'Ke Utama'))));
    window.scrollTo(0, 0);
    if (blobs.length) muatNaikGambar(statusGambar, jenis, d.id, blobs);
  }
}
