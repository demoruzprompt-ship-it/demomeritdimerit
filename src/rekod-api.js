// API Fasa 3: senarai rujukan (S-12), rekod demerit dan merit (S-02 hingga S-05), pulih (S-15).
// Mata, nama, kategori dan jumlah SENTIASA dikira di server (BSD peraturan 4); nilai daripada client diabaikan.
import { json, ralat, tidakDijumpai, kaedahSalah, bacaBadan } from './lib/http.js';
import { perlu } from './lib/auth.js';
import { ROLE } from './lib/peranan.js';
import { auditBaru } from './lib/audit.js';
import { hariIni } from './lib/tarikh.js';
import { sahTeks, sahTarikh, sahTingkatan, sahIdInt, sahInt, sahAktif, sahUuid, semuaSah } from './lib/sahih.js';

const ADMIN = [ROLE.ADMIN];
const BOLEH_CIPTA = [ROLE.ADMIN, ROLE.KEYIN_PADAM, ROLE.KEYIN];
const BOLEH_UBAH = [ROLE.ADMIN, ROLE.KEYIN_PADAM];
export const KATEGORI = ['RINGAN', 'SEDERHANA', 'BERAT', 'AMAT BERAT'];

const idDari = (s) => { const r = sahIdInt(s); return r.ralat ? null : r.nilai; };

function sahKesalahan(b, asal) {
  const g = (k, sah) => (b[k] === undefined && asal ? { nilai: asal[k] } : sah(b[k]));
  return semuaSah({
    nama: g('nama', (v) => sahTeks(v, 'nama-tidak-sah', 120)),
    kategori: g('kategori', (v) => (KATEGORI.includes(v) ? { nilai: v } : { ralat: 'kategori-tidak-sah' })),
    mata: g('mata', (v) => sahInt(v, 'mata-tidak-sah', 1, 500)),
    wajib_catatan: b.wajib_catatan === undefined ? { nilai: asal?.wajib_catatan ?? 0 } : sahAktif(b.wajib_catatan),
    aktif: b.aktif === undefined ? { nilai: asal?.aktif ?? 1 } : sahAktif(b.aktif),
  });
}
function sahJenisMerit(b, asal) {
  const g = (k, sah) => (b[k] === undefined && asal ? { nilai: asal[k] } : sah(b[k]));
  return semuaSah({
    nama: g('nama', (v) => sahTeks(v, 'nama-tidak-sah', 40)),
    mata: g('mata', (v) => sahInt(v, 'mata-tidak-sah', 1, 500)),
    aktif: b.aktif === undefined ? { nilai: asal?.aktif ?? 1 } : sahAktif(b.aktif),
  });
}

// Medan bersama borang rekod. `lama` = rekod sedia ada semasa edit.
async function sahRekod(c, b, pengguna, lama) {
  const { repo, now } = c;
  const r = semuaSah({
    tarikh: sahTarikh(b.tarikh),
    catatan: sahTeks(b.catatan ?? null, 'catatan-tidak-sah', 500, { kosong: true, baris: true }),
    pelapor_nama: b.pelapor_nama === undefined || b.pelapor_nama === '' ? { nilai: lama?.pelapor_nama ?? pengguna.nama } : sahTeks(b.pelapor_nama, 'pelapor-tidak-sah', 80),
  });
  if (r.ralat) return r;
  if (r.nilai.tarikh > hariIni(now)) return { ralat: 'tarikh-masa-depan' };
  const pelajarId = idDari(b.pelajar_id);
  if (!pelajarId) return { ralat: 'pelajar-tidak-aktif' };
  // Pelajar tidak berubah semasa edit: kekalkan snapshot tingkatan, homeroom dan kelas.
  if (lama && lama.pelajar_id === pelajarId) {
    return { nilai: { ...r.nilai, pelajar_id: pelajarId, sesi_id: lama.sesi_id, tingkatan: lama.tingkatan, homeroom_id: lama.homeroom_id, kelas: lama.kelas } };
  }
  const sesi = await repo.sesiAktif();
  if (!sesi) return { ralat: 'tiada-sesi-aktif' };
  if (lama && lama.sesi_id !== sesi.id) return { ralat: 'pelajar-tidak-aktif' };
  const p = await repo.pelajarDariId(pelajarId, sesi.id);
  if (!p || p.status !== 'AKTIF' || !p.penempatan_id) return { ralat: 'pelajar-tidak-aktif' };
  return { nilai: { ...r.nilai, pelajar_id: p.id, sesi_id: sesi.id, tingkatan: p.tingkatan, homeroom_id: p.homeroom_id, kelas: p.kelas } };
}

// Item demerit: kekalkan snapshot item yang sudah ada pada rekod; item baharu mesti jenis yang aktif.
async function sahItem(repo, senaraiId, itemLama = []) {
  if (!Array.isArray(senaraiId) || senaraiId.length < 1 || senaraiId.length > 10) return { ralat: 'kesalahan-tidak-sah' };
  const ids = senaraiId.map(idDari);
  if (ids.some((x) => !x) || new Set(ids).size !== ids.length) return { ralat: 'kesalahan-tidak-sah' };
  const semua = new Map((await repo.senaraiKesalahan(true)).map((k) => [k.id, k]));
  const lama = new Map(itemLama.map((i) => [i.jenis_kesalahan_id, i]));
  const item = [];
  let wajibCatatan = false;
  for (const id of ids) {
    const k = semua.get(id);
    if (lama.has(id)) item.push(lama.get(id));
    else if (k && k.aktif) item.push({ jenis_kesalahan_id: id, nama_snap: k.nama, kategori_snap: k.kategori, mata_snap: k.mata });
    else return { ralat: 'kesalahan-tidak-sah' };
    if (k?.wajib_catatan) wajibCatatan = true;
  }
  return { nilai: item, wajibCatatan, jumlah: item.reduce((s, i) => s + i.mata_snap, 0) };
}

async function butiran(repo, jenis, rekod) {
  const { dipadam_pada, dipadam_oleh, ...r } = rekod;
  return { rekod: { ...r, jenis }, item: jenis === 'demerit' ? await repo.itemDemerit(r.id) : [], gambar: await repo.gambarRekod(jenis, r.id) };
}

export async function rekodApi(c) {
  const { req, url, repo, now } = c;
  const p = url.pathname;
  const kaedah = req.method;
  const masa = new Date(now).toISOString();
  let m;

  // ---------------- senarai rujukan (S-12) ----------------
  if ((m = p.match(/^\/api\/jenis-(kesalahan|merit)(?:\/([^/]+))?$/))) {
    const kes = m[1] === 'kesalahan';
    const a = await perlu(c, kaedah === 'GET' ? null : ADMIN);
    if (a.res) return a.res;
    const admin = a.pengguna.role === ROLE.ADMIN;
    const audit = (id, detail) => auditBaru(c, a.pengguna, 'SENARAI_UBAH', { jenis: 'jenis_' + m[1], id, detail });
    if (m[2] === undefined) {
      if (kaedah === 'GET') return json({ senarai: kes ? await repo.senaraiKesalahan(admin) : await repo.senaraiMerit(admin) });
      if (kaedah !== 'POST') return kaedahSalah();
      const { b, res } = await bacaBadan(req); if (res) return res;
      const r = kes ? sahKesalahan(b) : sahJenisMerit(b);
      if (r.ralat) return ralat(r.ralat);
      if (!kes && (await repo.meritDariNama(r.nilai.nama))) return ralat('jenis-wujud', 409);
      const baru = kes ? await repo.ciptaKesalahan(r.nilai, audit(null, r.nilai)) : await repo.ciptaJenisMerit(r.nilai, audit(null, r.nilai));
      return json({ jenis: baru }, 201);
    }
    if (kaedah !== 'PUT') return kaedahSalah();
    const id = idDari(m[2]);
    const asal = id && (kes ? await repo.kesalahanDariId(id) : await repo.meritDariId(id));
    if (!asal) return tidakDijumpai();
    const { b, res } = await bacaBadan(req); if (res) return res;
    const r = kes ? sahKesalahan(b, asal) : sahJenisMerit(b, asal);
    if (r.ralat) return ralat(r.ralat);
    if (!kes) { const lain = await repo.meritDariNama(r.nilai.nama); if (lain && lain.id !== id) return ralat('jenis-wujud', 409); }
    const baru = kes ? await repo.kemaskiniKesalahan(id, r.nilai, audit(id, r.nilai)) : await repo.kemaskiniJenisMerit(id, r.nilai, audit(id, r.nilai));
    return json({ jenis: baru });
  }

  // ---------------- kad ringkasan ----------------
  if (p === '/api/ringkasan/utama' && kaedah === 'GET') {
    const a = await perlu(c);
    if (a.res) return a.res;
    const sesi = await repo.sesiAktif();
    if (!sesi) return json({ sesi: null });
    const hari = hariIni(now);
    const d = new Date(hari + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); // minggu bermula Isnin
    return json({ sesi, ...(await repo.ringkasanUtama(sesi.id, d.toISOString().slice(0, 10), hari)) });
  }

  if (p === '/api/dipadam' && kaedah === 'GET') {
    const a = await perlu(c, ADMIN);
    return a.res || json({ senarai: await repo.rekodDipadam() });
  }

  // ---------------- rekod ----------------
  if (!(m = p.match(/^\/api\/(demerit|merit)(?:\/([^/]+)(\/pulih)?)?$/))) return null;
  const [, jenis, id, pulih] = m;
  const peranan = pulih ? ADMIN : kaedah === 'GET' ? null : id ? BOLEH_UBAH : BOLEH_CIPTA;
  const a = await perlu(c, peranan);
  if (a.res) return a.res;
  const pengguna = a.pengguna;
  const jadual = 'rekod_' + jenis;
  const audit = (tindakan, rid, detail) => auditBaru(c, pengguna, tindakan, { jenis: jadual, id: rid, detail });

  if (!id) {
    if (kaedah === 'GET') {
      const sesi = await repo.sesiAktif();
      if (!sesi) return json({ sesi: null, senarai: [], jumlah: 0 });
      const q = url.searchParams;
      const tarikh = (k) => sahTarikh(q.get(k)).nilai ?? null;
      return json({ sesi, ...(await repo.senaraiRekod(jenis, sesi.id, {
        dari: tarikh('dari'), hingga: tarikh('hingga'), tingkatan: sahTingkatan(q.get('tingkatan')).nilai ?? null,
        homeroom: idDari(q.get('homeroom')), pelajar: idDari(q.get('pelajar')), q: (q.get('q') || '').trim().slice(0, 60) || null,
        had: 25, lepas: Math.min(Math.max(Number.parseInt(q.get('lepas'), 10) || 0, 0), 100000),
      })) });
    }
    if (kaedah !== 'POST') return kaedahSalah();
  } else {
    if (!sahUuid(id)) return tidakDijumpai();
    if (pulih ? kaedah !== 'POST' : !['GET', 'PUT', 'DELETE'].includes(kaedah)) return kaedahSalah();
  }

  let lama = null;
  if (id) {
    lama = await repo.rekodDariId(jenis, id);
    // Rekod tidak wujud dan rekod dipadam memberi jawapan sama (kecuali untuk pulih).
    if (!lama || (pulih ? !lama.dipadam_pada : lama.dipadam_pada)) return tidakDijumpai();
    if (kaedah === 'GET') {
      const bolehGambar = lama.sesi_status !== 'TUTUP' && (BOLEH_UBAH.includes(pengguna.role) || (pengguna.role === ROLE.KEYIN && lama.dikeyin_oleh === pengguna.id));
      return json({ ...(await butiran(repo, jenis, lama)), boleh_gambar: bolehGambar });
    }
    if (lama.sesi_status === 'TUTUP') return ralat('sesi-ditutup', 409);
  }

  if (pulih) {
    await repo.pulihRekod(jenis, id, audit('REKOD_PULIH', id));
    return json({ ok: true });
  }
  if (kaedah === 'DELETE') {
    await repo.padamRekod(jenis, id, pengguna.id, masa, audit('REKOD_PADAM', id, { mata: lama.jumlah_mata }));
    return json({ ok: true });
  }

  const { b, res } = await bacaBadan(req); if (res) return res;
  const asas = await sahRekod(c, b, pengguna, lama);
  if (asas.ralat) return ralat(asas.ralat, asas.ralat === 'tiada-sesi-aktif' ? 409 : 400);
  const rid = id || crypto.randomUUID();
  const rekod = { ...asas.nilai, id: rid, masa, dikeyin_oleh: pengguna.id, dikemas_oleh: pengguna.id };

  if (jenis === 'demerit') {
    const item = await sahItem(repo, b.kesalahan, lama ? await repo.itemDemerit(lama.id) : []);
    if (item.ralat) return ralat(item.ralat);
    if (item.wajibCatatan && !rekod.catatan) return ralat('catatan-wajib');
    rekod.jumlah_mata = item.jumlah;
    const au = audit(lama ? 'REKOD_EDIT' : 'REKOD_CIPTA', rid, { pelajar_id: rekod.pelajar_id, mata: item.jumlah, ...(lama ? { mata_lama: lama.jumlah_mata } : {}) });
    if (lama) await repo.kemaskiniDemerit(rekod, item.nilai, au);
    else await repo.ciptaDemerit(rekod, item.nilai, au);
  } else {
    const aktiviti = sahTeks(b.aktiviti, 'aktiviti-tidak-sah', 200);
    if (aktiviti.ralat) return ralat(aktiviti.ralat);
    const tahapId = idDari(b.jenis_merit_id);
    let tahap;
    if (lama && lama.jenis_merit_id === tahapId) tahap = { id: tahapId, nama: lama.tahap_snap, mata: lama.jumlah_mata };
    else {
      tahap = tahapId && (await repo.meritDariId(tahapId));
      if (!tahap || !tahap.aktif) return ralat('tahap-tidak-sah');
    }
    Object.assign(rekod, { aktiviti: aktiviti.nilai, jenis_merit_id: tahap.id, tahap_snap: tahap.nama, jumlah_mata: tahap.mata });
    const au = audit(lama ? 'REKOD_EDIT' : 'REKOD_CIPTA', rid, { pelajar_id: rekod.pelajar_id, mata: tahap.mata, ...(lama ? { mata_lama: lama.jumlah_mata } : {}) });
    if (lama) await repo.kemaskiniMerit(rekod, au);
    else await repo.ciptaMerit(rekod, au);
  }
  return json({ id: rid, jumlah_mata: rekod.jumlah_mata }, lama ? 200 : 201);
}
