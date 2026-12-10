// Pembantu ujian Worker: persekitaran, Google palsu, log masuk dan permintaan dengan kuki.
import { handle } from '../src/worker.js';

export const NOW = Date.parse('2026-12-09T02:00:00Z');
export const B = 'https://merit.test';
export const env = { GOOGLE_CLIENT_ID: 'klien.apps.googleusercontent.com', ADMIN_EMELS: 'admin@contoh.my' };

// Google tokeninfo palsu: token "baik:<emel>" sah, lain-lain ditolak
export const googlePalsu = async (url) => {
  const t = decodeURIComponent(new URL(url).searchParams.get('id_token') || '');
  if (!t.startsWith('baik:')) return new Response('{}', { status: 400 });
  return Response.json({ aud: env.GOOGLE_CLIENT_ID, iss: 'https://accounts.google.com', email: t.slice(5), email_verified: 'true',
    exp: String(Math.floor(NOW / 1000) + 3600), sub: 'sub-' + t.slice(5), name: 'Nama Google' });
};

export const req = (path, init = {}) => new Request(B + path, init);
export const JSON_ASAL = { 'content-type': 'application/json', origin: B };

export const login = (repo, emel, { e = env, now = NOW, ip } = {}) => handle(
  req('/auth/google', { method: 'POST', headers: { ...JSON_ASAL, ...(ip ? { 'cf-connecting-ip': ip } : {}) }, body: JSON.stringify({ credential: 'baik:' + emel }) }),
  e, { repo, fetch: googlePalsu, now });
export const kuki = (res) => res.headers.get('set-cookie').split(';')[0];

// Permintaan dengan kuki. `badan` objek => JSON dengan Origin sah.
export const dengan = (repo, c, kaedah, path, badan, { now = NOW, headers = {}, e = env } = {}) => handle(
  req(path, { method: kaedah, headers: { cookie: c, ...(badan !== undefined ? JSON_ASAL : kaedah === 'GET' ? {} : { origin: B }), ...headers },
    body: badan !== undefined ? JSON.stringify(badan) : undefined }), e, { repo, now });

// Cipta pengguna terus dalam repo dan log masuk; pulangkan kuki.
export async function masukSebagai(repo, role, emel = role.toLowerCase() + '@contoh.my') {
  if (!(await repo.penggunaDariEmel(emel))) await repo.ciptaPengguna({ emel, nama: 'Pengguna ' + role, role }, 't');
  return kuki(await login(repo, emel));
}
