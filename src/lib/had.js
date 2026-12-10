// Had percubaan /auth/*: baldi 10 minit setiap alamat IP (TRD seksyen 6, teknik 5).
// Longgar kerana warden berkongsi rangkaian asrama. Diasingkan daripada worker.js kerana
// runtime Workers menolak eksport bernama yang bukan fungsi/handler.
export const HAD_AUTH = 60;
export const TETINGKAP_MS = 10 * 60 * 1000;
