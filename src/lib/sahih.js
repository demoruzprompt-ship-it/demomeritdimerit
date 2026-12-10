// Validasi input di server. Fungsi tulen: memulangkan { nilai } atau { ralat }.
import { SENARAI_ROLE } from './peranan.js';

export const FORMAT_EMEL = /^[^\s@,;<>()"']+@[^\s@,;<>()"']+\.[^\s@,;<>()"']+$/;

export const sahEmel = (v) => {
  if (typeof v !== 'string') return { ralat: 'emel-tidak-sah' };
  const e = v.trim().toLowerCase();
  return e.length <= 120 && FORMAT_EMEL.test(e) ? { nilai: e } : { ralat: 'emel-tidak-sah' };
};
export const sahNama = (v) => {
  if (typeof v !== 'string') return { ralat: 'nama-tidak-sah' };
  const n = v.replace(/\s+/g, ' ').trim();
  return n.length >= 1 && n.length <= 80 ? { nilai: n } : { ralat: 'nama-tidak-sah' };
};
export const sahRole = (v) => (SENARAI_ROLE.includes(v) ? { nilai: v } : { ralat: 'role-tidak-sah' });
export const sahAktif = (v) => (v === 0 || v === 1 ? { nilai: v } : v === true ? { nilai: 1 } : v === false ? { nilai: 0 } : { ralat: 'aktif-tidak-sah' });
// hari sesi khas: null (guna tetapan lalai) atau integer 1 hingga 365
export const sahHariSesi = (v) => (v === null ? { nilai: null } : Number.isInteger(v) && v >= 1 && v <= 365 ? { nilai: v } : { ralat: 'hari-sesi-tidak-sah' });
export const sahIdInt = (v) => (/^[1-9]\d{0,9}$/.test(String(v)) ? { nilai: Number(v) } : { ralat: 'id-tidak-sah' });

// Teks satu baris: ruang berganda dijadikan satu. `kosong` = nilai kosong dibenarkan (disimpan null).
export const sahTeks = (v, kod, maks, { kosong = false, baris = false } = {}) => {
  if (v === null || v === undefined) return kosong ? { nilai: null } : { ralat: kod };
  if (typeof v !== 'string') return { ralat: kod };
  const t = baris ? v.replace(/\r\n/g, '\n').trim() : v.replace(/\s+/g, ' ').trim();
  if (!t) return kosong ? { nilai: null } : { ralat: kod };
  return t.length <= maks ? { nilai: t } : { ralat: kod };
};
// Tarikh YYYY-MM-DD yang benar-benar wujud (2027-02-30 ditolak).
export const sahTarikh = (v, kod = 'tarikh-tidak-sah') => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { ralat: kod };
  const d = new Date(v + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? { nilai: v } : { ralat: kod };
};
export const sahInt = (v, kod, min, maks) => (Number.isInteger(v) && v >= min && v <= maks ? { nilai: v } : { ralat: kod });
export const sahTingkatan = (v) => sahInt(typeof v === 'string' && /^\d$/.test(v) ? Number(v) : v, 'tingkatan-tidak-sah', 1, 5);
export const sahNoMaktab = (v) => {
  if (typeof v !== 'string') return { ralat: 'no-maktab-tidak-sah' };
  const n = v.replace(/\s+/g, ' ').trim().toUpperCase();
  return n.length >= 3 && n.length <= 20 ? { nilai: n } : { ralat: 'no-maktab-tidak-sah' };
};
export const sahUuid = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);

// Gabungan: memulangkan { nilai: {..} } atau { ralat } pertama.
export function semuaSah(peta) {
  const nilai = {};
  for (const [k, r] of Object.entries(peta)) { if (r.ralat) return { ralat: r.ralat }; nilai[k] = r.nilai; }
  return { nilai };
}
