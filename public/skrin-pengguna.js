// S-13 Urus Pengguna (Admin): tambah emel dan role, ubah role, nyahaktif atau aktifkan, log keluar semua peranti.
import { h, kosongkan, toast, sahkan, ikon } from './ui.js';
import { api, RalatApi } from './api.js';

const ROLE = [['ADMIN', 'Admin', 'R-01'], ['KEYIN_PADAM', 'Key-in dan Padam', 'R-02'], ['KEYIN', 'Key-in', 'R-03'], ['PEMERHATI', 'Pemerhati (View)', 'R-04']];
const LABEL_ROLE = Object.fromEntries(ROLE.map(([k, l]) => [k, l]));

const MESEJ = {
  'emel-tidak-sah': 'Emel tidak sah. Contoh: nama@gmail.com',
  'nama-tidak-sah': 'Nama wajib diisi (maksimum 80 aksara).',
  'role-tidak-sah': 'Pilih role yang sah.',
  'hari-sesi-tidak-sah': 'Tempoh sesi mesti nombor bulat 1 hingga 365, atau kosongkan.',
  'emel-wujud': 'Emel ini sudah didaftarkan. Jika pengguna itu dinyahaktifkan, aktifkan semula dalam senarai di bawah.',
  'admin-terakhir': 'Admin aktif terakhir tidak boleh dinyahaktifkan atau diturunkan. Tambah Admin lain dahulu.',
  'tiada-kebenaran': 'Anda tiada kebenaran untuk tindakan ini.',
  rangkaian: 'Tiada sambungan. Cuba lagi.',
};
const tamatSesi = (e) => e instanceof RalatApi && e.status === 401; // api() sudah memaparkan skrin log masuk: jangan tambah mesej ralat
const mesejRalat = (e) => MESEJ[e instanceof RalatApi ? e.kod : ''] || 'Tindakan tidak berjaya. Sila cuba lagi.';

const tarikh = (iso) => (iso ? new Date(iso).toLocaleString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'short', timeStyle: 'short' }) : 'Belum pernah');

function pilihRole(nilai, onubah) {
  const s = h('select', { 'aria-label': 'Role', onchange: () => onubah(s) }, ROLE.map(([k, l, kod]) => h('option', { value: k, selected: k === nilai }, `${kod} ${l}`)));
  return s;
}

export async function paparPengguna(el, { diri }) {
  const bekasSenarai = h('div', { kelas: 'senarai-pengguna', 'aria-live': 'polite' });
  const bekasBorang = h('div');
  kosongkan(el).append(
    h('div', { kelas: 'baris atas-skrin' }, h('h1', { teks: 'Urus Pengguna' }),
      h('button', { kelas: 'btn', type: 'button', id: 'btn-tambah', onclick: () => borang() }, ikon('tambah'), 'Tambah Pengguna')),
    h('p', { kelas: 'kecil', teks: 'Hanya emel yang didaftarkan di sini boleh log masuk. Role dan status berkuat kuasa serta-merta.' }),
    bekasBorang, bekasSenarai);

  async function muat() {
    try {
      const { senarai } = await api('/api/pengguna');
      kosongkan(bekasSenarai);
      if (!senarai.length) bekasSenarai.append(h('div', { kelas: 'kad kosong' }, h('p', { teks: 'Belum ada pengguna.' })));
      for (const p of senarai) bekasSenarai.append(kad(p));
    } catch (e) {
      if (tamatSesi(e)) return;
      kosongkan(bekasSenarai).append(h('div', { kelas: 'mesej ralat' }, h('p', { teks: 'Tidak dapat memuatkan senarai pengguna.' }),
        h('button', { kelas: 'btn sekunder', type: 'button', onclick: muat }, 'Muat semula')));
    }
  }

  function kad(p) {
    const sendiri = p.emel === diri.emel;
    const ralat = h('p', { kelas: 'ralat-medan', role: 'alert' });
    const papar = (e) => { ralat.textContent = mesejRalat(e); };
    const ubah = async (badan, mesejBerjaya) => {
      ralat.textContent = '';
      try { await api('/api/pengguna/' + p.id, { method: 'PUT', body: badan }); toast(mesejBerjaya); await muat(); }
      catch (e) { if (tamatSesi(e)) return; papar(e); await muat(); if (e instanceof RalatApi && e.kod) toast(mesejRalat(e), 'ralat'); }
    };
    return h('article', { kelas: 'kad pengguna' + (p.aktif ? '' : ' tak-aktif'), 'data-emel': p.emel },
      h('div', { kelas: 'pengguna-maklumat' },
        h('h3', { teks: p.nama + (sendiri ? ' (Anda)' : '') }),
        h('p', { kelas: 'kecil emel', teks: p.emel }),
        h('span', { kelas: 'lencana ' + (p.aktif ? 'ok' : 'ralat'), teks: p.aktif ? 'Aktif' : 'Dinyahaktifkan' })),
      h('div', { kelas: 'medan-role' }, h('label', { kelas: 'label kecil' }, 'Role',
        pilihRole(p.role, (s) => {
          if (s.value !== p.role) ubah({ role: s.value }, 'Role dikemas kini');
        }))),
      h('div', { kelas: 'pengguna-log kecil' }, h('span', { teks: 'Log masuk terakhir: ' + tarikh(p.log_masuk_terakhir) }), h('br'),
        h('span', { teks: `Sesi aktif: ${p.sesi_aktif}` + (p.hari_sesi ? ` · tempoh sesi ${p.hari_sesi} hari` : '') })),
      h('div', { kelas: 'baris tindakan' },
        h('button', { kelas: 'btn sekunder kecil', type: 'button', disabled: !p.sesi_aktif, onclick: async () => {
          if (!(await sahkan({ tajuk: 'Log keluar semua peranti?', isi: `${p.nama} akan dikeluarkan daripada semua peranti dan perlu log masuk semula.`, tindakan: 'Log keluar' }))) return;
          try { await api(`/api/pengguna/${p.id}/log-keluar`, { method: 'POST' }); toast('Pengguna dikeluarkan daripada semua peranti'); await muat(); } catch (e) { if (!tamatSesi(e)) papar(e); }
        } }, 'Log keluar semua peranti'),
        h('button', { kelas: 'btn kecil ' + (p.aktif ? 'bahaya' : 'merit'), type: 'button', onclick: async () => {
          if (p.aktif && !(await sahkan({ tajuk: 'Nyahaktifkan pengguna?', isi: `${p.nama} tidak lagi boleh log masuk dan akan dikeluarkan serta-merta. Rekod yang dibuatnya kekal.`, tindakan: 'Nyahaktifkan', bahaya: true }))) return;
          await ubah({ aktif: p.aktif ? 0 : 1 }, p.aktif ? 'Pengguna dinyahaktifkan' : 'Pengguna diaktifkan semula');
        } }, p.aktif ? 'Nyahaktifkan' : 'Aktifkan semula')),
      ralat);
  }

  function borang() {
    if (bekasBorang.firstChild) { bekasBorang.querySelector('input')?.focus(); return; }
    const emel = h('input', { type: 'email', id: 'f-emel', autocomplete: 'off', inputmode: 'email', maxlength: 120, required: true });
    const nama = h('input', { type: 'text', id: 'f-nama', autocomplete: 'off', maxlength: 80, required: true });
    const role = h('select', { id: 'f-role' }, ROLE.map(([k, l, kod]) => h('option', { value: k, selected: k === 'KEYIN' }, `${kod} ${l}`)));
    const hari = h('input', { type: 'number', id: 'f-hari', min: 1, max: 365, inputmode: 'numeric' });
    const ralat = h('div', { role: 'alert' });
    const btn = h('button', { kelas: 'btn', type: 'submit' }, 'Simpan');
    const f = h('form', { kelas: 'kad', novalidate: true, onsubmit: async (ev) => {
      ev.preventDefault();
      kosongkan(ralat);
      const badan = { emel: emel.value, nama: nama.value, role: role.value };
      if (hari.value.trim() !== '') badan.hari_sesi = Number(hari.value);
      btn.disabled = true;
      try {
        await api('/api/pengguna', { method: 'POST', body: badan });
        toast('Pengguna ditambah');
        bekasBorang.removeChild(f);
        await muat();
      } catch (e) { if (!tamatSesi(e)) ralat.append(h('div', { kelas: 'mesej ralat', teks: mesejRalat(e) })); }
      finally { btn.disabled = false; }
    } },
      h('h2', { teks: 'Tambah Pengguna' }),
      h('div', { kelas: 'medan' }, h('label', { for: 'f-emel', kelas: 'wajib' }, 'Emel Google'), emel),
      h('div', { kelas: 'medan' }, h('label', { for: 'f-nama', kelas: 'wajib' }, 'Nama (dipaparkan sebagai pelapor lalai)'), nama),
      h('div', { kelas: 'medan' }, h('label', { for: 'f-role', kelas: 'wajib' }, 'Role'), role),
      h('div', { kelas: 'medan' }, h('label', { for: 'f-hari' }, 'Tempoh sesi khas (hari, pilihan)'), hari, h('p', { kelas: 'kecil', teks: 'Kosong = tetapan lalai (7 hari).' })),
      ralat,
      h('div', { kelas: 'baris hujung' }, h('button', { kelas: 'btn sekunder', type: 'button', onclick: () => bekasBorang.removeChild(f) }, 'Batal'), btn));
    bekasBorang.append(f);
    emel.focus();
  }

  await muat();
}
export { LABEL_ROLE };
