// Storan gambar di Google Drive (skop drive.file: sistem hanya nampak fail yang ia sendiri cipta).
// Antara muka storan: simpan(), baca(), padam(). Token dan kandungan fail tidak pernah dilog.
import { nyahsulit } from './sulit.js';

const URL_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const URL_TOKEN = 'https://oauth2.googleapis.com/token';
const URL_BATAL = 'https://oauth2.googleapis.com/revoke';
const API = 'https://www.googleapis.com/drive/v3/files';
const API_MUAT = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER = 'application/vnd.google-apps.folder';
export const SKOP_DRIVE = 'https://www.googleapis.com/auth/drive.file';
export const NAMA_FOLDER = 'MeritDemeritMRSMParit';

// kod: drive-tidak-bersambung | drive-sambung-semula | drive-gagal
export class RalatDrive extends Error {
  constructor(kod, status = 0) { super(kod); this.kod = kod; this.status = status; }
}

export const alamatBalik = (c) => (String(c.env.SITE_URL || '').replace(/\/+$/, '') || c.url.origin) + '/auth/drive/callback';

export function urlKebenaran(c, state) {
  return URL_AUTH + '?' + new URLSearchParams({
    client_id: c.env.GOOGLE_CLIENT_ID, redirect_uri: alamatBalik(c), response_type: 'code',
    scope: `openid email ${SKOP_DRIVE}`, access_type: 'offline', prompt: 'consent', state,
  });
}

async function panggil(c, url, init) {
  try { return await c.fetch(url, init); }
  catch (e) { console.error('permintaan ke Google gagal', e?.message); throw new RalatDrive('drive-gagal'); }
}

async function mintaToken(c, isi) {
  const res = await panggil(c, URL_TOKEN, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: c.env.GOOGLE_CLIENT_ID, client_secret: c.env.GOOGLE_CLIENT_SECRET, ...isi }).toString(),
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('token Google ditolak', res.status, String(d.error || ''));
    throw new RalatDrive(d.error === 'invalid_grant' ? 'drive-sambung-semula' : 'drive-gagal', res.status);
  }
  return d;
}

export const tukarKod = (c, code) => mintaToken(c, { code, redirect_uri: alamatBalik(c), grant_type: 'authorization_code' });

export async function batalkanToken(c, token) {
  try { await c.fetch(URL_BATAL, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token }).toString() }); }
  catch { /* terbaik daya sahaja */ }
}

// Access token disimpan dalam memori isolate (tidak ditulis ke pangkalan data).
const cache = new Map();

export async function aksesToken(c) {
  const enc = await c.repo.nilaiTetapan('drive_refresh_token_enc');
  if (!enc || !c.env.GOOGLE_CLIENT_SECRET) throw new RalatDrive('drive-tidak-bersambung');
  const ada = cache.get(enc);
  if (ada && ada.tamat > c.now) return ada.token;
  let refresh;
  try { refresh = await nyahsulit(enc, c.env.GOOGLE_CLIENT_SECRET); } catch { throw new RalatDrive('drive-sambung-semula'); }
  const d = await mintaToken(c, { refresh_token: refresh, grant_type: 'refresh_token' });
  cache.clear();
  cache.set(enc, { token: d.access_token, tamat: c.now + (Number(d.expires_in) || 3600) * 1000 - 60000 });
  return d.access_token;
}

async function drive(c, token, url, init = {}) {
  const res = await panggil(c, url, { ...init, headers: { authorization: 'Bearer ' + token, ...(init.headers || {}) } });
  if (res.status === 401) { cache.clear(); throw new RalatDrive('drive-gagal', 401); }
  if (!res.ok) { console.error('Drive API gagal', res.status); throw new RalatDrive('drive-gagal', res.status); }
  return res;
}

export async function ciptaFolder(c, token, nama, induk = null) {
  const res = await drive(c, token, API + '?fields=id', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: nama, mimeType: FOLDER, ...(induk ? { parents: [induk] } : {}) }) });
  return (await res.json()).id;
}

// Adakah folder itu masih ada (dan bukan dalam tong sampah)?
export async function folderWujud(c, token, id) {
  try { return !(await (await drive(c, token, `${API}/${encodeURIComponent(id)}?fields=id,trashed`)).json()).trashed; }
  catch (e) { if (e.status === 404) return false; throw e; }
}

// Sub-folder Gambar-<sesi> dicipta apabila diperlukan.
async function folderSesi(c, token, sesi) {
  const kunci = 'drive_folder_sesi_' + sesi.id;
  const ada = await c.repo.nilaiTetapan(kunci);
  if (ada) return ada;
  const induk = await c.repo.nilaiTetapan('drive_folder_id');
  if (!induk) throw new RalatDrive('drive-sambung-semula');
  const id = await ciptaFolder(c, token, 'Gambar-' + sesi.nama, induk);
  await c.repo.tetapkanTetapan({ [kunci]: id });
  return id;
}

async function muatNaik(c, token, folder, nama, mime, bait) {
  const sempadan = 'md' + crypto.randomUUID();
  const badan = new Blob([
    `--${sempadan}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: nama, parents: [folder] })}\r\n`,
    `--${sempadan}\r\ncontent-type: ${mime}\r\n\r\n`, bait, `\r\n--${sempadan}--`,
  ]);
  const res = await drive(c, token, API_MUAT + '?uploadType=multipart&fields=id',
    { method: 'POST', headers: { 'content-type': 'multipart/related; boundary=' + sempadan }, body: badan });
  return (await res.json()).id;
}

// Senarai fail (yang dicipta sistem) dalam satu folder.
async function anak(c, token, induk, nama = null) {
  const kutip = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const q = `'${kutip(induk)}' in parents and trashed = false` + (nama ? ` and name = '${kutip(nama)}'` : '');
  const res = await drive(c, token, API + '?' + new URLSearchParams({ q, fields: 'files(id,name)', orderBy: 'name desc', pageSize: '100' }));
  return (await res.json()).files || [];
}

export const storan = {
  // Backup/<tarikh>/<nama>.csv. Fail dengan nama sama pada hari yang sama diganti.
  async backup(c, tarikh, nama, bait) {
    const token = await aksesToken(c);
    const induk = await c.repo.nilaiTetapan('drive_folder_backup');
    if (!induk) throw new RalatDrive('drive-sambung-semula');
    const folder = (await anak(c, token, induk, tarikh))[0]?.id ?? (await ciptaFolder(c, token, tarikh, induk));
    for (const f of await anak(c, token, folder, nama)) await drive(c, token, `${API}/${encodeURIComponent(f.id)}`, { method: 'DELETE' });
    return muatNaik(c, token, folder, nama, 'text/csv', bait);
  },
  // Simpan `simpan` folder backup terkini sahaja.
  async kemasBackup(c, simpan) {
    const token = await aksesToken(c);
    const induk = await c.repo.nilaiTetapan('drive_folder_backup');
    if (!induk) throw new RalatDrive('drive-sambung-semula');
    const folder = (await anak(c, token, induk)).filter((f) => /^\d{4}-\d{2}-\d{2}$/.test(f.name)).sort((x, y) => y.name.localeCompare(x.name));
    for (const f of folder.slice(simpan, simpan + 20)) await drive(c, token, `${API}/${encodeURIComponent(f.id)}`, { method: 'DELETE' });
  },
  async simpan(c, { sesi, nama, mime, bait }) {
    const token = await aksesToken(c);
    try { return await muatNaik(c, token, await folderSesi(c, token, sesi), nama, mime, bait); }
    catch (e) {
      if (e.status !== 404) throw e;
      // Sub-folder dipadam dari Drive: lupakan dan cipta semula sekali.
      await c.repo.padamTetapan(['drive_folder_sesi_' + sesi.id]);
      return muatNaik(c, token, await folderSesi(c, token, sesi), nama, mime, bait);
    }
  },
  async baca(c, id) { return drive(c, await aksesToken(c), `${API}/${encodeURIComponent(id)}?alt=media`); },
  async padam(c, id) { await drive(c, await aksesToken(c), `${API}/${encodeURIComponent(id)}`, { method: 'DELETE' }); },
};
