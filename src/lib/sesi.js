// Sesi dalam kuki HttpOnly. Pangkalan data hanya menyimpan SHA-256 token (jadual sesi_login).
// Tempoh lalai 7 hari mutlak (TRD seksyen 5); tetapan hari_sesi_lalai dan pengguna.hari_sesi boleh mengubahnya.

export const NAMA_KUKI = 'md_sesi';
export const HARI_SESI = 7;

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export function tokenBaru() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function hashToken(token) {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
}

export function bacaKuki(req) {
  const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + NAMA_KUKI + '=([^;]+)'));
  return m ? m[1] : null;
}

export const kukiSesi = (token, hari = HARI_SESI) =>
  `${NAMA_KUKI}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${hari * 86400}`;

// Tempoh sesi: tetapan khas pengguna > tetapan hari_sesi_lalai > 7 hari. Dihadkan 1 hingga 365.
export function hariSesi(pengguna, tetapanHari) {
  for (const x of [pengguna?.hari_sesi, tetapanHari]) {
    const n = Number(x);
    if (x !== null && x !== undefined && x !== '' && Number.isInteger(n) && n >= 1 && n <= 365) return n;
  }
  return HARI_SESI;
}

export const kukiPadam = () => `${NAMA_KUKI}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
