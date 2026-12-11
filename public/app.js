// Aplikasi: log masuk (S-01), shell (header, sidebar desktop, bar bawah mobile), penghala hash dan skrin mengikut role.
import { h, kosongkan, ikon, sahkan, toast } from './ui.js';
import { api, RalatApi, apabilaTamat } from './api.js';
import { paparLogMasuk } from './skrin-log-masuk.js';
import { paparSetup } from './skrin-setup.js';
import { paparPengguna } from './skrin-pengguna.js';
import { paparSesi } from './skrin-sesi.js';
import { paparUrusPelajar } from './skrin-urus-pelajar.js';
import { paparImport } from './skrin-import.js';
import { paparUtama } from './skrin-utama.js';
import { paparBorang } from './skrin-borang.js';
import { paparButiran } from './skrin-rekod.js';
import { paparTetapanSenarai } from './skrin-senarai.js';
import { paparAudit } from './skrin-audit.js';
import { paparProfil } from './skrin-profil.js';
import { paparAnalisis } from './skrin-analisis.js';
import { paparHomeroom } from './skrin-homeroom.js';
import { paparPanduan } from './skrin-panduan.js';
import { paparAkanDatang, paparTiadaKebenaran, paparTidakDijumpai } from './skrin-ganti.js';
import { menuUntuk, cariSkrin, boleh, BAR_BAWAH } from './menu.js';

const akar = document.getElementById('akar');
const NAMA_PENDEK = 'Merit Demerit MRSM Parit';
const LABEL_ROLE = { ADMIN: 'Admin', KEYIN_PADAM: 'Key-in dan Padam', KEYIN: 'Key-in', PEMERHATI: 'Pemerhati' };
const BALIK = 'md_balik';
// Skrin yang sudah dibina; ID lain dalam menu memaparkan "Akan datang".
const PAPAR = {
  pengguna: (el) => paparPengguna(el, { diri }),
  drive: (el) => paparSetup(el),
  sesi: (el) => paparSesi(el),
  'urus-pelajar': (el) => paparUrusPelajar(el),
  import: (el) => paparImport(el),
  utama: (el) => paparUtama(el, { diri }),
  'rekod-demerit': (el) => paparBorang(el, 'demerit', { diri }),
  'rekod-merit': (el) => paparBorang(el, 'merit', { diri }),
  'tetapan-senarai': (el) => paparTetapanSenarai(el),
  audit: (el) => paparAudit(el),
  pelajar: (el, param) => paparProfil(el, param),
  analisis: (el) => paparAnalisis(el),
  homeroom: (el) => paparHomeroom(el),
  panduan: (el) => paparPanduan(el),
};
// #/skrin atau #/rekod/<jenis>/<id>[/edit]
const bacaLaluan = (hash) => { const m = String(hash).match(/^#\/([a-z0-9-]{1,40})((?:\/[A-Za-z0-9-]{1,40}){0,3})$/); return m ? { id: m[1], param: m[2].split('/').filter(Boolean) } : null; };

let diri = null; // pengguna semasa { emel, nama, role }
let kandungan = null;

// Halaman asal diingat apabila sesi tamat. Hanya laluan hash dalaman yang dikenali diterima semula.
const laluanSah = (v) => { const l = typeof v === 'string' && bacaLaluan(v); return Boolean(l && (l.id === 'menu' || l.id === 'rekod' || cariSkrin(l.id))); };

function mulaLogMasuk(mesejAwal) {
  diri = null;
  paparLogMasuk(akar, { mesejAwal, apabilaBerjaya: (profil) => {
    let balik = null; try { balik = sessionStorage.getItem(BALIK); sessionStorage.removeItem(BALIK); } catch { /* storan tidak tersedia */ }
    history.replaceState(null, '', laluanSah(balik) ? balik : '#/utama');
    mulaAplikasi(profil.pengguna);
  } });
}

const buangDraf = () => { try { sessionStorage.removeItem('md_draf_demerit'); sessionStorage.removeItem('md_draf_merit'); } catch { /* abaikan */ } };

async function keluar() {
  buangDraf();
  try { await api('/auth/keluar', { method: 'POST' }); } catch { /* sesi mungkin sudah tamat */ }
  history.replaceState(null, '', location.pathname);
  mulaLogMasuk('');
}

async function keluarSemua() {
  if (!(await sahkan({ tajuk: 'Log keluar semua peranti?', isi: 'Anda akan dikeluarkan daripada telefon dan komputer lain, dan perlu log masuk semula.', tindakan: 'Log keluar semua' }))) return;
  try { await api('/auth/keluar-semua', { method: 'POST' }); } catch { toast('Tidak berjaya. Cuba lagi.', 'ralat'); return; }
  history.replaceState(null, '', location.pathname);
  mulaLogMasuk('');
}

function pautan(skrin, aktif) {
  return h('a', { kelas: 'nav-item' + (skrin.tambah ? ' tambah' : ''), href: '#/' + skrin.id, 'aria-current': aktif ? 'page' : null },
    ikon(skrin.ikon), h('span', { teks: (skrin.tambah ? '+ ' : '') + skrin.label }));
}

function sisi(laluan) {
  const m = menuUntuk(diri.role);
  const utama = m.filter((s) => s.kumpulan === 'utama'), admin = m.filter((s) => s.kumpulan === 'admin');
  return h('nav', { kelas: 'sisi', 'aria-label': 'Menu utama' },
    utama.map((s) => pautan(s, laluan === s.id)),
    admin.length ? h('p', { kelas: 'kumpulan', teks: 'Pentadbiran' }) : null,
    admin.map((s) => pautan(s, laluan === s.id)),
    h('div', { kelas: 'sisi-akaun' },
      h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: keluarSemua }, 'Log keluar semua peranti')));
}

function barBawah(laluan) {
  const item = BAR_BAWAH.map((id) => cariSkrin(id)).filter((s) => boleh(s, diri.role));
  return h('nav', { kelas: 'bar-bawah', 'aria-label': 'Navigasi bawah' },
    item.map((s) => h('a', { kelas: 'bar-item', href: '#/' + s.id, 'aria-current': laluan === s.id ? 'page' : null }, ikon(s.ikon, 22), h('span', { teks: s.id === 'pelajar' ? 'Pelajar' : s.label }))),
    h('a', { kelas: 'bar-item', href: '#/menu', 'aria-current': laluan === 'menu' ? 'page' : null }, ikon('menu', 22), h('span', { teks: 'Menu' })));
}

// Skrin Menu (mobile dan tablet): semua item mengikut role, dan tindakan akaun.
function paparMenu(el) {
  kosongkan(el).append(h('h1', { teks: 'Menu' }),
    h('div', { kelas: 'kad' }, h('p', { kelas: 'label', teks: diri.nama }), h('p', { kelas: 'kecil', teks: `${diri.emel} · ${LABEL_ROLE[diri.role]}` })),
    h('nav', { kelas: 'senarai-menu', 'aria-label': 'Semua menu' }, menuUntuk(diri.role).map((s) => pautan(s, false))),
    h('div', { kelas: 'baris akaun' },
      h('button', { kelas: 'btn sekunder', type: 'button', onclick: keluarSemua }, 'Log keluar semua peranti'),
      h('button', { kelas: 'btn', type: 'button', onclick: keluar }, ikon('keluar'), 'Log keluar')));
}

let sisiEl = null, barEl = null;

// Shell dibina sekali selepas log masuk; navigasi hanya mengemas kini item aktif dan kandungan.
function bina() {
  kosongkan(akar);
  kandungan = h('main', { kelas: 'kandungan', id: 'kandungan', tabindex: -1 });
  sisiEl = h('nav'); barEl = h('nav');
  const barLuar = h('div', { kelas: 'bar-luar tersembunyi', id: 'bar-luar', role: 'status' }, 'Tiada sambungan, cuba lagi ',
    h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => location.reload() }, 'Muat semula'));
  const kemasKini = () => barLuar.classList.toggle('tersembunyi', navigator.onLine);
  window.addEventListener('online', kemasKini); window.addEventListener('offline', kemasKini); kemasKini();
  akar.append(barLuar,
    h('header', { kelas: 'atas' },
      h('a', { kelas: 'jenama', href: '#/utama', 'aria-label': 'Halaman Utama' }, ikon('topi', 24),
        h('strong', { kelas: 'nama-penuh', teks: 'Student Merit Demerit Management System' }), h('strong', { kelas: 'nama-pendek', teks: NAMA_PENDEK })),
      h('div', { kelas: 'atas-kanan' },
        h('span', { kelas: 'pengguna-chip' }, ikon('pengguna', 18), h('span', { kelas: 'nama-pengguna', teks: diri.nama }), h('span', { kelas: 'lencana admin', teks: LABEL_ROLE[diri.role] })),
        h('button', { kelas: 'btn sekunder kecil btn-keluar', type: 'button', onclick: keluar }, ikon('keluar', 18), h('span', { teks: 'Log keluar' })))),
    h('div', { kelas: 'badan' }, sisiEl, kandungan),
    barEl);
}

async function paparRekod(el, [jenis, id, aksi]) {
  if (!['demerit', 'merit'].includes(jenis) || !/^[0-9a-f-]{36}$/.test(id || '') || (aksi && aksi !== 'edit')) return paparTidakDijumpai(el);
  if (!aksi) return paparButiran(el, jenis, id, { diri });
  if (!['ADMIN', 'KEYIN_PADAM'].includes(diri.role)) return paparTiadaKebenaran(el);
  return paparBorang(el, jenis, { diri, id });
}

async function papar() {
  if (!diri) return;
  if (!location.hash) { history.replaceState(null, '', '#/utama'); }
  const { id, param } = bacaLaluan(location.hash) || { id: 'utama', param: [] };
  document.querySelectorAll('.lapis').forEach((x) => x.remove()); // tutup modal apabila berpindah skrin
  if (!kandungan || !kandungan.isConnected) bina();
  sisiEl.replaceWith(sisiEl = sisi(id));
  barEl.replaceWith(barEl = barBawah(id));
  const skrin = id === 'menu' ? { label: 'Menu' } : id === 'rekod' ? { label: 'Butiran Rekod' } : cariSkrin(id);
  document.title = `${skrin ? skrin.label : 'Halaman tidak dijumpai'} · ${NAMA_PENDEK}`;
  if (id === 'menu') paparMenu(kandungan);
  else if (id === 'rekod') {
    const bekas = h('div');
    kosongkan(kandungan).append(bekas);
    await paparRekod(bekas, param);
  } else if (!skrin) paparTidakDijumpai(kandungan);
  else if (!boleh(skrin, diri.role)) paparTiadaKebenaran(kandungan);
  else if (PAPAR[id]) {
    // Setiap paparan mendapat bekas sendiri supaya respons lambat daripada skrin lama tidak menimpa skrin baharu.
    const bekas = h('div');
    kosongkan(kandungan).append(bekas);
    await PAPAR[id](bekas, param);
  } else paparAkanDatang(kandungan, skrin);
  window.scrollTo(0, 0);
  kandungan.focus({ preventScroll: true });
}

function mulaAplikasi(pengguna) {
  diri = pengguna;
  kandungan = null; // paksa shell dibina semula untuk pengguna ini
  papar();
}
window.addEventListener('hashchange', papar);

// Sesi tamat semasa menggunakan aplikasi: ingat halaman asal dan kembali ke S-01.
apabilaTamat(() => {
  if (!diri) return;
  try { sessionStorage.setItem(BALIK, location.hash); } catch { /* storan tidak tersedia */ }
  mulaLogMasuk('Sesi tamat, sila log masuk semula.');
});

(async function mula() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  try { mulaAplikasi((await api('/api/saya')).pengguna); }
  catch (e) {
    if (e instanceof RalatApi && e.status === 401) { try { sessionStorage.setItem(BALIK, location.hash); } catch { /* abaikan */ } mulaLogMasuk(''); }
    else mulaLogMasuk(e instanceof RalatApi && e.status === 0 ? 'Tiada sambungan. Semak rangkaian anda.' : '');
  }
})();
