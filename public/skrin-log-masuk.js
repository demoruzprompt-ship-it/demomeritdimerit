// S-01 Log Masuk: butang Google, mesej jika emel tidak berdaftar atau dinyahaktifkan, keadaan loading dan ralat.
import { h, kosongkan, ikon } from './ui.js';
import { api, RalatApi } from './api.js';

const MESEJ = {
  'tidak-berdaftar': 'Akaun belum didaftarkan. Hubungi Admin Unit Asrama.',
  'terlalu-banyak': 'Terlalu banyak percubaan. Sila cuba lagi sebentar lagi.',
  'google-gagal': 'Tidak dapat mengesahkan dengan Google. Sila cuba lagi.',
  'token-tidak-sah': 'Log masuk Google tidak sah. Sila cuba lagi.',
  rangkaian: 'Tiada sambungan. Semak rangkaian anda dan cuba lagi.',
};

let skripGoogle = null;
function muatGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!skripGoogle) {
    skripGoogle = new Promise((sedia, gagal) => {
      const s = h('script', { src: 'https://accounts.google.com/gsi/client', async: true, defer: true });
      s.onload = () => sedia(); s.onerror = () => { skripGoogle = null; s.remove(); gagal(new Error('gsi')); };
      document.head.append(s);
    });
  }
  return skripGoogle;
}

// mesejAwal: contoh "Sesi tamat, sila log masuk semula". apabilaBerjaya(profil) dipanggil selepas log masuk.
export function paparLogMasuk(akar, { mesejAwal = '', apabilaBerjaya }) {
  const kotakMesej = h('div', { role: 'alert' });
  const kotakButang = h('div', { kelas: 'butang-google' });
  const statusEl = h('p', { kelas: 'kecil nota', 'aria-live': 'polite' });
  const papar = (teks, jenis = 'ralat') => { kosongkan(kotakMesej); if (teks) kotakMesej.append(h('div', { kelas: 'mesej ' + jenis, teks })); };
  if (mesejAwal) papar(mesejAwal, 'amaran');

  kosongkan(akar).append(h('main', { kelas: 'log-masuk' }, h('div', { kelas: 'kad' },
    h('div', { kelas: 'jenama-besar' }, ikon('topi', 32), h('span', { teks: 'MRSM PARIT' })),
    h('h1', { teks: 'Student Merit Demerit Management System' }),
    h('p', { kelas: 'kecil', teks: 'Unit Asrama MRSM Parit' }),
    kotakMesej, kotakButang, statusEl,
    h('p', { kelas: 'kecil nota', teks: 'Log masuk dengan akaun Google yang didaftarkan oleh Admin Unit Asrama.' }),
    h('p', { kelas: 'kecil' }, h('a', { href: '/privasi' }, 'Notis Privasi'), ' · ', h('a', { href: '/terma' }, 'Terma Penggunaan')))));

  async function balas(resp) {
    papar('');
    kotakButang.classList.add('tersembunyi');
    statusEl.textContent = 'Mengesahkan akaun...';
    try {
      const profil = await api('/auth/google', { method: 'POST', body: { credential: resp.credential } });
      apabilaBerjaya(profil);
    } catch (e) {
      statusEl.textContent = '';
      kotakButang.classList.remove('tersembunyi');
      papar(MESEJ[e instanceof RalatApi ? e.kod : ''] || 'Log masuk tidak berjaya. Sila cuba lagi.');
    }
  }

  async function mula() {
    statusEl.textContent = 'Memuatkan log masuk Google...';
    try {
      const { googleClientId } = await api('/api/konfig');
      if (!googleClientId) { statusEl.textContent = ''; papar('Log masuk belum disediakan (GOOGLE_CLIENT_ID kosong). Hubungi pentadbir sistem.'); return; }
      await muatGoogle();
      window.google.accounts.id.initialize({ client_id: googleClientId, callback: balas, auto_select: false, cancel_on_tap_outside: true });
      window.google.accounts.id.renderButton(kotakButang, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', width: 280, locale: 'ms' });
      statusEl.textContent = '';
    } catch {
      statusEl.textContent = '';
      kosongkan(kotakMesej).append(h('div', { kelas: 'mesej ralat' }, h('p', { teks: 'Tidak dapat memuatkan log masuk Google. Semak rangkaian anda.' }),
        h('button', { kelas: 'btn sekunder', type: 'button', onclick: mula }, 'Cuba lagi')));
    }
  }
  mula();
}
