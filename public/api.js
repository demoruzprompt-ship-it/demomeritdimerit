// Pembalut fetch ke API. Kuki sesi dihantar automatik (same-origin). Origin dihantar pelayar untuk semua POST/PUT/DELETE.

export class RalatApi extends Error {
  constructor(status, kod, data) { super(kod || 'ralat'); this.status = status; this.kod = kod || 'ralat'; this.data = data || {}; }
}

let apabilaSesiTamat = () => {};
export const apabilaTamat = (fn) => { apabilaSesiTamat = fn; };

const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

// 503 "sedang-disediakan" berlaku sekali pada deploy pertama (skema dipasang berperingkat): cuba semula secara senyap.
export async function api(laluan, { method = 'GET', body } = {}) {
  for (let cuba = 0; ; cuba++) {
    let res;
    try {
      res = await fetch(laluan, { method, credentials: 'same-origin',
        headers: body !== undefined ? { 'content-type': 'application/json' } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined });
    } catch { throw new RalatApi(0, 'rangkaian'); }
    if (res.status === 503 && cuba < 4) { await tunggu(1500); continue; }
    const data = await res.json().catch(() => ({}));
    if (res.ok) return data;
    if (res.status === 401 && laluan !== '/api/saya' && !laluan.startsWith('/auth/')) apabilaSesiTamat();
    throw new RalatApi(res.status, data.ralat, data);
  }
}

// Hantar fail mentah (gambar). 503 tidak diulang secara automatik supaya fail tidak dihantar dua kali.
export async function muatNaikFail(laluan, blob) {
  let res;
  try { res = await fetch(laluan, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': blob.type }, body: blob }); }
  catch { throw new RalatApi(0, 'rangkaian'); }
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data;
  if (res.status === 401) apabilaSesiTamat();
  throw new RalatApi(res.status, data.ralat, data);
}
