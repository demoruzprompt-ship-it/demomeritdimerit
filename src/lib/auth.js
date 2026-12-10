// Pengesahan sesi, semakan Origin (CSRF) dan role di server. `perlu()` dipanggil pada setiap laluan API selain yang awam.
import { bacaKuki, hashToken } from './sesi.js';
import { json } from './http.js';

const TULIS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// CSRF (TRD seksyen 5): kuki SameSite=Lax dan header Origin mesti sepadan dengan alamat sistem untuk semua permintaan tulis.
// Pelayar sentiasa menghantar Origin pada POST/PUT/DELETE; ketiadaannya ditolak.
export function asalSah(c) {
  const o = c.req.headers.get('origin');
  if (!o) return false;
  if (o === c.url.origin) return true;
  const tapak = String(c.env.SITE_URL || '').replace(/\/+$/, '');
  return Boolean(tapak) && o === tapak;
}
export const permintaanTulis = (c) => TULIS.has(c.req.method);
export const tolakAsal = () => json({ ralat: 'asal-tidak-dibenarkan' }, 403);

// c = { req, env, url, repo, now }. Memulangkan { pengguna, hash } atau { res } (respons ralat untuk dipulangkan terus).
// Urutan semakan: sesi (401) > Origin untuk tulis (403) > role (403). Role dibaca daripada pangkalan data pada setiap
// request, bukan daripada kuki atau client. Pengguna yang dinyahaktifkan ditolak dan sesinya dipadam.
export async function perlu(c, role = null) {
  const token = bacaKuki(c.req);
  if (!token) return { res: json({ ralat: 'belum-log-masuk' }, 401) };
  const hash = await hashToken(token);
  const pengguna = await c.repo.sesiDanPengguna(hash, new Date(c.now).toISOString());
  if (!pengguna) return { res: json({ ralat: 'belum-log-masuk' }, 401) };
  if (!pengguna.aktif) {
    await c.repo.padamSesi(hash);
    return { res: json({ ralat: 'belum-log-masuk' }, 401) };
  }
  if (permintaanTulis(c) && !asalSah(c)) return { res: tolakAsal() };
  if (role && !role.includes(pengguna.role)) return { res: json({ ralat: 'tiada-kebenaran' }, 403) };
  return { pengguna, hash };
}
