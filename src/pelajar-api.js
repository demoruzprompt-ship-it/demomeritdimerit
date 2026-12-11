// API Fasa 2: sesi akademik (S-11), homeroom dan pelajar (S-09), import (S-10).
// Bacaan rujukan dibuka kepada semua role; semua tulis hanya Admin (BSD seksyen 4).
import { json, ralat, tidakDijumpai, kaedahSalah, bacaBadan } from './lib/http.js';
import { perlu } from './lib/auth.js';
import { ROLE } from './lib/peranan.js';
import { auditBaru } from './lib/audit.js';
import { hariIni } from './lib/tarikh.js';
import { sahTeks, sahTarikh, sahTingkatan, sahNoMaktab, sahIdInt, sahAktif, semuaSah } from './lib/sahih.js';

const ADMIN = [ROLE.ADMIN];
export const HAD_IMPORT = 100;      // baris setiap permintaan /api/import/jalan
export const HAD_PRATONTON = 1000;  // baris setiap permintaan /api/import/pratonton

const idDari = (s) => { const r = sahIdInt(s); return r.ralat ? null : r.nilai; };

// Homeroom mesti milik sesi itu dan tingkatannya sama dengan penempatan (BSD peraturan 8).
async function semakPenempatan(repo, sesi, b) {
  const ting = sahTingkatan(b.tingkatan);
  const kelas = sahTeks(b.kelas === undefined ? null : b.kelas, 'kelas-tidak-sah', 20, { kosong: true });
  if (ting.ralat || kelas.ralat) return { ralat: ting.ralat || kelas.ralat };
  let homeroomId = null;
  if (b.homeroom_id !== null && b.homeroom_id !== undefined && b.homeroom_id !== '') {
    const id = idDari(b.homeroom_id);
    const h = id && (await repo.homeroomDariId(id));
    if (!h || h.sesi_id !== sesi.id) return { ralat: 'homeroom-tidak-sah' };
    if (h.tingkatan !== ting.nilai) return { ralat: 'homeroom-tingkatan-beza' };
    homeroomId = h.id;
  }
  return { nilai: { sesi_id: sesi.id, tingkatan: ting.nilai, homeroom_id: homeroomId, kelas: kelas.nilai } };
}

// Pembersihan baris import (BSD seksyen 7). Memulangkan { nilai } atau { ralat }.
export function sahBarisImport(b) {
  return semuaSah({
    tingkatan: sahTingkatan(typeof b?.tingkatan === 'string' ? b.tingkatan.trim() : b?.tingkatan),
    no_maktab: sahNoMaktab(b?.no_maktab),
    nama: sahTeks(b?.nama, 'nama-tidak-sah', 120),
    homeroom: sahTeks(b?.homeroom ?? null, 'homeroom-tidak-sah', 60, { kosong: true }),
    kelas: sahTeks(b?.kelas === undefined || b?.kelas === null ? null : String(b.kelas), 'kelas-tidak-sah', 20, { kosong: true }),
  });
}

// Asingkan baris sah, ralat dan pendua dalam fail (baris pertama dipakai).
function tapisBaris(baris) {
  const sah = [], ralatBaris = [], pendua = [], dilihat = new Set();
  baris.forEach((b, i) => {
    const no = Number.isInteger(b?.baris) ? b.baris : i + 1;
    const r = sahBarisImport(b);
    if (r.ralat) ralatBaris.push({ baris: no, ralat: r.ralat });
    else if (dilihat.has(r.nilai.no_maktab)) pendua.push({ baris: no, no_maktab: r.nilai.no_maktab });
    else { dilihat.add(r.nilai.no_maktab); sah.push({ baris: no, ...r.nilai }); }
  });
  return { sah, ralatBaris, pendua };
}

export async function pelajarApi(c) {
  const { req, url, repo, now } = c;
  const p = url.pathname;
  const masa = new Date(now).toISOString();
  const kaedah = req.method;
  let m;

  // ---------------- sesi akademik ----------------
  if (p === '/api/sesi') {
    const a = await perlu(c, kaedah === 'GET' ? null : ADMIN);
    if (a.res) return a.res;
    if (kaedah === 'GET') return json({ senarai: await repo.senaraiSesi() });
    if (kaedah !== 'POST') return kaedahSalah();
    const { b, res } = await bacaBadan(req); if (res) return res;
    const r = semuaSah({
      nama: sahTeks(b.nama, 'nama-sesi-tidak-sah', 30),
      tarikh_mula: b.tarikh_mula ? sahTarikh(b.tarikh_mula) : { nilai: null },
      tarikh_tamat: b.tarikh_tamat ? sahTarikh(b.tarikh_tamat) : { nilai: null },
    });
    if (r.ralat) return ralat(r.ralat);
    const s = r.nilai;
    if (s.tarikh_mula && s.tarikh_tamat && s.tarikh_tamat < s.tarikh_mula) return ralat('tarikh-tamat-awal');
    if (await repo.sesiDariNama(s.nama)) return ralat('sesi-wujud', 409);
    const baru = await repo.ciptaSesi(s, masa, auditBaru(c, a.pengguna, 'SESI_CIPTA', { jenis: 'sesi', detail: { nama: s.nama } }));
    return json({ sesi: baru }, 201);
  }
  if ((m = p.match(/^\/api\/sesi\/([^/]+)\/aktifkan$/))) {
    const a = await perlu(c, ADMIN);
    if (a.res) return a.res;
    if (kaedah !== 'POST') return kaedahSalah();
    const id = idDari(m[1]);
    const sesi = id && (await repo.sesiDariId(id));
    if (!sesi) return tidakDijumpai();
    if (sesi.status === 'AKTIF') return json({ sesi });
    if (sesi.status !== 'RANCANG') return ralat('sesi-ditutup', 409);
    // Menukar sesi aktif menutup yang lama (baca sahaja), jadi perlu disahkan dengan tutup_lama.
    const lama = await repo.sesiAktif();
    const au = auditBaru(c, a.pengguna, 'SESI_AKTIF', { jenis: 'sesi', id: sesi.id, detail: { nama: sesi.nama, ...(lama ? { ditutup: lama.nama } : {}) } });
    if (lama) {
      const badan = (req.headers.get('content-type') || '').includes('application/json') ? await req.json().catch(() => null) : null;
      if (badan?.tutup_lama !== true) return ralat('sudah-ada-sesi-aktif', 409);
      await repo.tukarSesi(lama.id, sesi.id, au);
    } else await repo.aktifkanSesi(sesi.id, au);
    return json({ sesi: await repo.sesiDariId(sesi.id) });
  }

  // ---------------- homeroom ----------------
  if (p === '/api/homeroom') {
    const a = await perlu(c, kaedah === 'GET' ? null : ADMIN);
    if (a.res) return a.res;
    const sesi = await repo.sesiAktif();
    if (kaedah === 'GET') return json({ sesi, senarai: sesi ? await repo.senaraiHomeroom(sesi.id, a.pengguna.role === ROLE.ADMIN, !url.searchParams.has('ringkas')) : [] });
    if (kaedah !== 'POST') return kaedahSalah();
    if (!sesi) return ralat('tiada-sesi-aktif', 409);
    const { b, res } = await bacaBadan(req); if (res) return res;
    const r = semuaSah({ tingkatan: sahTingkatan(b.tingkatan), nama: sahTeks(b.nama, 'nama-tidak-sah', 60) });
    if (r.ralat) return ralat(r.ralat);
    if (await repo.homeroomDariNama(sesi.id, r.nilai.tingkatan, r.nilai.nama)) return ralat('homeroom-wujud', 409);
    const h = await repo.ciptaHomeroom({ sesi_id: sesi.id, ...r.nilai }, auditBaru(c, a.pengguna, 'HOMEROOM_UBAH', { jenis: 'homeroom', detail: { jenis: 'cipta', ...r.nilai } }));
    return json({ homeroom: h }, 201);
  }
  if ((m = p.match(/^\/api\/homeroom\/([^/]+)$/))) {
    const a = await perlu(c, ADMIN);
    if (a.res) return a.res;
    if (kaedah !== 'PUT') return kaedahSalah();
    const id = idDari(m[1]);
    const h = id && (await repo.homeroomDariId(id));
    if (!h) return tidakDijumpai();
    const { b, res } = await bacaBadan(req); if (res) return res;
    const r = semuaSah({
      nama: b.nama === undefined ? { nilai: h.nama } : sahTeks(b.nama, 'nama-tidak-sah', 60),
      aktif: b.aktif === undefined ? { nilai: h.aktif } : sahAktif(b.aktif),
    });
    if (r.ralat) return ralat(r.ralat);
    const lain = await repo.homeroomDariNama(h.sesi_id, h.tingkatan, r.nilai.nama);
    if (lain && lain.id !== h.id) return ralat('homeroom-wujud', 409);
    const baru = await repo.kemaskiniHomeroom(h.id, r.nilai, auditBaru(c, a.pengguna, 'HOMEROOM_UBAH', { jenis: 'homeroom', id: h.id, detail: { jenis: 'ubah', ...r.nilai } }));
    return json({ homeroom: baru });
  }

  // ---------------- pelajar ----------------
  if (p === '/api/pelajar/roster' && kaedah === 'GET') {
    const a = await perlu(c);
    if (a.res) return a.res;
    const sesi = await repo.sesiAktif();
    return json({ sesi, senarai: sesi ? await repo.roster(sesi.id) : [] });
  }
  if (p === '/api/pelajar') {
    const a = await perlu(c, ADMIN);
    if (a.res) return a.res;
    const sesi = await repo.sesiAktif();
    if (kaedah === 'GET') {
      const q = url.searchParams;
      const status = ['AKTIF', 'KELUAR', 'TAMAT'].includes(q.get('status')) ? q.get('status') : null;
      const ting = sahTingkatan(q.get('tingkatan'));
      const lepas = Math.min(Math.max(Number.parseInt(q.get('lepas'), 10) || 0, 0), 100000);
      const hasil = await repo.cariPelajar(sesi?.id ?? 0, {
        q: (q.get('q') || '').trim().slice(0, 60) || null, status, tingkatan: ting.nilai ?? null,
        homeroom: idDari(q.get('homeroom')), had: 25, lepas,
      });
      return json({ sesi, ...hasil });
    }
    if (kaedah !== 'POST') return kaedahSalah();
    if (!sesi) return ralat('tiada-sesi-aktif', 409);
    const { b, res } = await bacaBadan(req); if (res) return res;
    const r = semuaSah({ no_maktab: sahNoMaktab(b.no_maktab), nama: sahTeks(b.nama, 'nama-tidak-sah', 120) });
    if (r.ralat) return ralat(r.ralat);
    const pen = await semakPenempatan(repo, sesi, b);
    if (pen.ralat) return ralat(pen.ralat);
    if (await repo.pelajarDariNo(r.nilai.no_maktab)) return ralat('no-maktab-wujud', 409);
    const { id } = await repo.ciptaPelajar(r.nilai, pen.nilai, masa,
      auditBaru(c, a.pengguna, 'PELAJAR_UBAH', { jenis: 'pelajar', detail: { jenis: 'cipta', no_maktab: r.nilai.no_maktab } }));
    return json({ pelajar: await repo.pelajarDariId(id, sesi.id) }, 201);
  }
  if ((m = p.match(/^\/api\/pelajar\/([^/]+)(\/keluar)?$/))) {
    const a = await perlu(c, ADMIN);
    if (a.res) return a.res;
    const sesi = await repo.sesiAktif();
    const id = idDari(m[1]);
    const lama = id && (await repo.pelajarDariId(id, sesi?.id ?? 0));
    if (!lama) return tidakDijumpai();
    const asas = { nama: lama.nama, status: lama.status, tarikh_keluar: lama.tarikh_keluar, sebab_keluar: lama.sebab_keluar };
    const audit = (detail) => auditBaru(c, a.pengguna, 'PELAJAR_UBAH', { jenis: 'pelajar', id: lama.id, detail });

    if (m[2]) { // POST /api/pelajar/:id/keluar
      if (kaedah !== 'POST') return kaedahSalah();
      const { b, res } = await bacaBadan(req); if (res) return res;
      const r = semuaSah({ tarikh: sahTarikh(b.tarikh), sebab: sahTeks(b.sebab ?? null, 'sebab-tidak-sah', 200, { kosong: true }) });
      if (r.ralat) return ralat(r.ralat);
      if (r.nilai.tarikh > hariIni(now)) return ralat('tarikh-masa-depan');
      await repo.kemaskiniPelajar(lama.id, { ...asas, status: 'KELUAR', tarikh_keluar: r.nilai.tarikh, sebab_keluar: r.nilai.sebab }, null, masa, audit({ jenis: 'keluar' }));
      return json({ pelajar: await repo.pelajarDariId(lama.id, sesi?.id ?? 0) });
    }
    if (kaedah === 'GET') return json({ pelajar: lama });
    if (kaedah !== 'PUT') return kaedahSalah();
    const { b, res } = await bacaBadan(req); if (res) return res;
    const nilai = { ...asas };
    if (b.nama !== undefined) {
      const n = sahTeks(b.nama, 'nama-tidak-sah', 120);
      if (n.ralat) return ralat(n.ralat);
      nilai.nama = n.nilai;
    }
    if (b.status !== undefined) { // hanya mengaktifkan semula; tanda keluar melalui /keluar
      if (b.status !== 'AKTIF') return ralat('status-tidak-sah');
      Object.assign(nilai, { status: 'AKTIF', tarikh_keluar: null, sebab_keluar: null });
    }
    let pen = null;
    if (b.tingkatan !== undefined) {
      if (!sesi) return ralat('tiada-sesi-aktif', 409);
      const r = await semakPenempatan(repo, sesi, b);
      if (r.ralat) return ralat(r.ralat);
      pen = r.nilai;
    }
    await repo.kemaskiniPelajar(lama.id, nilai, pen, masa, audit({ jenis: 'ubah', no_maktab: lama.no_maktab, medan: Object.keys(b).slice(0, 8) }));
    return json({ pelajar: await repo.pelajarDariId(lama.id, sesi?.id ?? 0) });
  }

  // ---------------- import ----------------
  if (p === '/api/import/pratonton' || p === '/api/import/jalan') {
    const a = await perlu(c, ADMIN);
    if (a.res) return a.res;
    if (kaedah !== 'POST') return kaedahSalah();
    const { b, res } = await bacaBadan(req); if (res) return res;
    // Lalai: sesi aktif. sesi_id membolehkan import ke sesi yang dirancang sebelum diaktifkan.
    const sesi = b.sesi_id ? await repo.sesiDariId(idDari(b.sesi_id) ?? 0) : await repo.sesiAktif();
    if (!sesi) return ralat('tiada-sesi-aktif', 409);
    if (sesi.status === 'TUTUP') return ralat('sesi-ditutup', 409);
    const jalan = p.endsWith('/jalan');
    if (!Array.isArray(b.baris) || !b.baris.length) return ralat('tiada-baris');
    if (b.baris.length > (jalan ? HAD_IMPORT : HAD_PRATONTON)) return ralat('terlalu-banyak-baris', 413);
    const { sah, ralatBaris, pendua } = tapisBaris(b.baris);
    const sedia = new Map((await repo.pelajarIkutNo(sah.map((x) => x.no_maktab))).map((x) => [x.no_maktab, x.status]));
    const dilangkau = [], boleh = [];
    let baharu = 0, dikemas = 0;
    for (const x of sah) {
      const s = sedia.get(x.no_maktab);
      if (s && s !== 'AKTIF') { dilangkau.push({ baris: x.baris, no_maktab: x.no_maktab, sebab: s }); continue; }
      if (s) dikemas++; else baharu++;
      boleh.push(x);
    }
    if (jalan && boleh.length) {
      await repo.importKelompok(sesi.id, boleh.map(({ baris, ...x }) => x), masa,
        auditBaru(c, a.pengguna, 'IMPORT', { jenis: 'sesi', id: sesi.id, detail: { baharu, dikemas, dilangkau: dilangkau.length, ralat: ralatBaris.length } }));
    }
    return json({ sesi, baharu, dikemas, dilangkau, ralat_baris: ralatBaris, pendua });
  }

  return null;
}
