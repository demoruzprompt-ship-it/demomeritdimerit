// Role pengguna (PRD seksyen 4). Role dibaca daripada pangkalan data pada setiap request; tidak pernah daripada kuki atau client.
export const ROLE = Object.freeze({ ADMIN: 'ADMIN', KEYIN_PADAM: 'KEYIN_PADAM', KEYIN: 'KEYIN', PEMERHATI: 'PEMERHATI' });
export const SENARAI_ROLE = Object.freeze(Object.values(ROLE));
export const KOD_ROLE = Object.freeze({ ADMIN: 'R-01', KEYIN_PADAM: 'R-02', KEYIN: 'R-03', PEMERHATI: 'R-04' });
export const LABEL_ROLE = Object.freeze({ ADMIN: 'Admin', KEYIN_PADAM: 'Key-in dan Padam', KEYIN: 'Key-in', PEMERHATI: 'Pemerhati' });

// Senarai emel Admin pertama (huruf kecil) daripada ADMIN_EMELS. Hanya digunakan untuk mencipta Admin pada log masuk pertama.
export const senaraiAdminEmel = (env) => String(env.ADMIN_EMELS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
export const adminEmel = (env, emel) => senaraiAdminEmel(env).includes(String(emel).toLowerCase());
