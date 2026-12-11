// S-14 Drive dan Backup: sambungan Google Drive, backup, tetapan privasi dan Semakan Setup.
import { h, kosongkan, toast, sahkan } from './ui.js';
import { api, RalatApi } from './api.js';
import { mesejRalat, tamatSesi, tarikhPapar } from './bantu.js';
import { kadBackup, kadPrivasi } from './backup.js';

const LABEL = { ok: 'Sedia', ralat: 'Perlu dibaiki', amaran: 'Amaran', menunggu: 'Belum' };
// Hasil sambungan yang dibawa balik oleh /auth/drive/callback (?drive=...).
const HASIL = {
  ok: 'Google Drive berjaya disambung.',
  batal: 'Sambungan dibatalkan.',
  state: 'Pautan sambungan sudah tamat. Tekan Sambung sekali lagi.',
  'tiada-rahsia': 'Secret GOOGLE_CLIENT_SECRET belum diisi di Cloudflare.',
  'rahsia-salah': 'Google menolak permintaan. Semak nilai GOOGLE_CLIENT_SECRET dan redirect URI.',
  'tiada-skop': 'Kebenaran Drive tidak diberi. Sambung semula dan tandakan kotak akses Google Drive.',
  'api-tutup': 'Google Drive API belum dihidupkan dalam projek Google Cloud. Hidupkan, kemudian sambung semula.',
  gagal: 'Sambungan tidak berjaya. Cuba lagi.',
};

export async function paparSetup(el) {
  const hasil = new URLSearchParams(location.search).get('drive');
  if (hasil) history.replaceState(null, '', location.pathname + location.hash);
  kosongkan(el).append(h('p', { kelas: 'memuat', teks: 'Memuatkan semakan setup...' }));
  let d, drive, tetapan;
  try { [d, drive, tetapan] = await Promise.all([api('/api/setup/status'), api('/api/drive/status'), api('/api/tetapan')]); } catch (e) {
    kosongkan(el).append(h('div', { kelas: 'mesej ralat', teks: e instanceof RalatApi && e.status === 403 ? 'Anda tiada kebenaran untuk halaman ini.' : 'Tidak dapat memuatkan semakan setup.' }));
    return;
  }

  async function putus() {
    if (!(await sahkan({ tajuk: 'Putuskan Google Drive?', isi: 'Gambar tidak boleh dimuat naik atau dipaparkan sehingga disambung semula. Fail dalam Drive tidak dipadam.', tindakan: 'Putuskan', bahaya: true }))) return;
    try { await api('/api/drive/putus', { method: 'POST' }); toast('Drive diputuskan'); paparSetup(el); }
    catch (e) { if (!tamatSesi(e)) toast(mesejRalat(e), 'ralat'); }
  }
  const sambung = (label, kelas) => h('a', { kelas: 'btn ' + kelas, href: '/auth/drive/mula' }, label);

  const kadDrive = h('section', { kelas: 'kad', 'aria-labelledby': 'tajuk-drive' },
    h('div', { kelas: 'baris' }, h('h2', { id: 'tajuk-drive', teks: 'Google Drive' }),
      h('span', { kelas: 'lencana ' + (drive.bersambung ? 'ok' : 'amaran'), teks: drive.bersambung ? 'Bersambung' : 'Belum disambung' })),
    drive.bersambung
      ? h('p', { teks: `Gambar disimpan dalam akaun ${drive.emel || 'Google'}, folder MeritDemeritMRSMParit.` + (drive.terakhir_ok ? ` Berjaya kali terakhir ${tarikhPapar(drive.terakhir_ok)}.` : '') })
      : h('p', { teks: 'Sambungkan akaun Google yang akan menyimpan gambar bukti.' }),
    drive.rahsia_ada
      ? h('div', { kelas: 'baris' }, drive.bersambung
          ? [sambung('Sambung semula', 'sekunder'), h('button', { kelas: 'btn sekunder', type: 'button', onclick: putus }, 'Putuskan')]
          : sambung('Sambung Google Drive', ''))
      : h('div', { kelas: 'mesej amaran' }, h('p', { teks: 'Tambah Secret GOOGLE_CLIENT_SECRET pada Worker di Cloudflare, kemudian muat semula halaman ini.' })),
    h('p', { kelas: 'kecil' }, 'Authorized redirect URI: ', h('code', { kelas: 'uri', teks: drive.redirect_uri })));

  kosongkan(el).append(
    h('h1', { teks: 'Drive dan Backup' }),
    hasil && HASIL[hasil] ? h('div', { kelas: 'mesej ' + (hasil === 'ok' ? 'ok' : 'ralat'), role: 'status', teks: HASIL[hasil] }) : '',
    kadDrive,
    kadBackup({ drive, tetapan, segar: () => paparSetup(el) }),
    kadPrivasi({ tetapan }),
    h('section', { kelas: 'kad', 'aria-labelledby': 'tajuk-semakan' },
      h('div', { kelas: 'baris' }, h('h2', { id: 'tajuk-semakan', teks: 'Semakan Setup' }),
        h('span', { kelas: 'lencana ' + (d.hijau ? 'ok' : 'ralat'), teks: d.hijau ? 'Tiada ralat' : 'Ada perkara perlu dibaiki' })),
      h('p', { kelas: 'kecil', teks: `${d.nama_sistem || ''}. Semakan ini hanya membaca, tiada data diubah.` }),
      h('ul', { kelas: 'senarai-semakan' }, d.semakan.map((s) => h('li', { 'data-semakan': s.id },
        h('span', { kelas: 'nama', teks: s.label }), h('span', { kelas: 'lencana ' + s.status, teks: LABEL[s.status] || s.status }), h('span', { kelas: 'nota', teks: s.nota }))))));
}
