// S-17: /privasi dihidang dari pelayan supaya emel hubungan daripada tetapan boleh dipaparkan.
const LALAI = 'hubungi Admin Unit Asrama MRSM Parit.';
const selamat = (s) => s.replace(/[&<>"']/g, (x) => '&#' + x.charCodeAt(0) + ';');

export async function halamanPrivasi(c) {
  if (!c.env.ASSETS) return new Response('Tidak dijumpai', { status: 404 });
  const asal = await c.env.ASSETS.fetch(new Request(new URL('/privasi', c.url)));
  let emel = null;
  try { emel = await c.repo.nilaiTetapan('emel_hubungan'); } catch (e) { console.error('privasi: tetapan gagal', e?.message); }
  if (!asal.ok || !emel) return asal;
  const e = selamat(emel);
  const html = (await asal.text()).replace(LALAI, () => `hubungi Admin Unit Asrama MRSM Parit di <a href="mailto:${e}">${e}</a>.`);
  const header = new Headers(asal.headers);
  header.delete('content-length');
  header.delete('etag');
  header.set('cache-control', 'no-cache');
  return new Response(html, { status: 200, headers: header });
}
