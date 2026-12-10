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
