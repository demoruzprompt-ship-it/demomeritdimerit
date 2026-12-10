// Repo dalam memori dengan antara muka sama seperti src/repo.js (repoD1), untuk ujian unit yang pantas.
import { SEED_KESALAHAN, SEED_MERIT, SEED_TETAPAN } from '../src/seed.js';
import { LANGKAH } from '../src/skema.js';

export function repoPalsu({ seed = true } = {}) {
  const r = {
    _pengguna: [], _sesi: new Map(), _audit: [], _kaunter: new Map(), _tetapan: new Map(), _seq: 1,
    penggunaDariEmel: async (emel) => r._pengguna.find((p) => p.emel === emel) ?? null,
    penggunaDariId: async (id) => { const p = r._pengguna.find((x) => x.id === id); return p ? { ...p } : null; },
    async senaraiPengguna(masa) {
      return r._pengguna.map((p) => ({ ...p, sesi_aktif: [...r._sesi.values()].filter((x) => x.pengguna_id === p.id && x.tamat_pada > masa).length }))
        .sort((a, b) => b.aktif - a.aktif || a.nama.localeCompare(b.nama) || a.id - b.id);
    },
    bilAdminAktif: async () => r._pengguna.filter((p) => p.role === 'ADMIN' && p.aktif).length,
    async kemaskiniPengguna(id, nilai, audit = null) {
      const p = r._pengguna.find((x) => x.id === id);
      for (const k of ['nama', 'role', 'aktif', 'hari_sesi']) if (k in nilai) p[k] = nilai[k];
      if (nilai.aktif === 0) for (const [h, x] of r._sesi) if (x.pengguna_id === id) r._sesi.delete(h);
      if (audit) r._audit.push({ ...audit });
      return { ...p };
    },
    async padamSemuaSesi(id, audit = null) {
      for (const [h, x] of r._sesi) if (x.pengguna_id === id) r._sesi.delete(h);
      if (audit) r._audit.push({ ...audit });
    },
    catatAudit: async (a) => { r._audit.push({ ...a }); },
    async tambahKaunter(kunci, tetingkap) { const k = kunci + '|' + tetingkap; r._kaunter.set(k, (r._kaunter.get(k) ?? 0) + 1); return r._kaunter.get(k); },
    async ciptaPengguna(p, masa, audit = null) {
      if (r._pengguna.some((x) => x.emel === p.emel)) throw new Error('UNIQUE constraint failed: pengguna.emel');
      const baris = { id: r._seq++, emel: p.emel, nama: p.nama, role: p.role, aktif: 1, hari_sesi: p.hari_sesi ?? null,
        dicipta_pada: masa, dicipta_oleh: p.dicipta_oleh ?? null, log_masuk_terakhir: null };
      r._pengguna.push(baris);
      if (audit) r._audit.push({ ...audit, sasaran_id: String(baris.id) });
      return { ...baris };
    },
    async sesiDanPengguna(hash, masa) {
      const s = r._sesi.get(hash);
      if (!s || !(s.tamat_pada > masa)) return null;
      const p = r._pengguna.find((x) => x.id === s.pengguna_id);
      return p ? { ...p } : null;
    },
    async mulaSesi({ hash, pengguna_id, dicipta, tamat }) {
      r._sesi.set(hash, { pengguna_id, dicipta_pada: dicipta, tamat_pada: tamat });
      const p = r._pengguna.find((x) => x.id === pengguna_id); if (p) p.log_masuk_terakhir = dicipta;
    },
    padamSesi: async (hash) => { r._sesi.delete(hash); },
    nilaiTetapan: async (k) => r._tetapan.get(k) ?? null,
    async statusSetup() {
      return { skema_versi: Number(r._tetapan.get('skema_versi')) || 0, bil_kesalahan: r._kesalahan, bil_merit: r._merit,
        bil_admin_aktif: r._pengguna.filter((p) => p.role === 'ADMIN' && p.aktif).length, nama_sistem: r._tetapan.get('nama_sistem') ?? null };
    },
    // pembantu ujian
    _kesalahan: seed ? SEED_KESALAHAN.length : 0, _merit: seed ? SEED_MERIT.length : 0,
  };
  if (seed) { for (const [k, v] of Object.entries(SEED_TETAPAN)) r._tetapan.set(k, v); r._tetapan.set('skema_versi', String(LANGKAH.length)); }
  return r;
}
