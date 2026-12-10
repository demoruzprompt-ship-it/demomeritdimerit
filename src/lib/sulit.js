// Sulit dan nyahsulit refresh token Drive (AES-GCM). Kunci diterbitkan daripada GOOGLE_CLIENT_SECRET (TRD),
// jadi pangkalan data sahaja tidak cukup untuk membaca token.
const enc = new TextEncoder();
const keB64 = (u8) => btoa(String.fromCharCode(...u8));
const dariB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function kunci(rahsia) {
  const asas = await crypto.subtle.importKey('raw', enc.encode(rahsia), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('merit-demerit'), info: enc.encode('drive-refresh-token') },
    asas, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function sulitkan(teks, rahsia) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await kunci(rahsia), enc.encode(teks)));
  return `v1.${keB64(iv)}.${keB64(c)}`;
}

// Melontar ralat jika rahsia salah atau data diubah.
export async function nyahsulit(blob, rahsia) {
  const [v, iv, c] = String(blob).split('.');
  if (v !== 'v1') throw new Error('format token tidak dikenali');
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: dariB64(iv) }, await kunci(rahsia), dariB64(c)));
}
