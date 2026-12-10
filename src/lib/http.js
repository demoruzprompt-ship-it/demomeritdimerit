export const json = (o, s = 200, h = {}) =>
  new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...h } });

export const ralat = (kod, status = 400, lebih = {}) => json({ ralat: kod, ...lebih }, status);
export const tidakDijumpai = () => ralat('tidak-dijumpai', 404);
export const kaedahSalah = () => ralat('kaedah-tidak-dibenarkan', 405);

// Badan JSON mesti objek. Memulangkan { b } atau { res }.
export async function bacaBadan(req) {
  if (!(req.headers.get('content-type') || '').includes('application/json')) return { res: ralat('JSON sahaja', 415) };
  try {
    const b = await req.json();
    return b && typeof b === 'object' && !Array.isArray(b) ? { b } : { res: ralat('JSON tidak sah') };
  } catch { return { res: ralat('JSON tidak sah') }; }
}
