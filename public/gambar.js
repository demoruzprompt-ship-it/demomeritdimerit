// Gambar bukti: ambil dari kamera atau galeri, mampatkan dalam pelayar (sisi terpanjang 1280px, JPEG), muat naik satu per satu.
import { h, kosongkan, toast } from './ui.js';
import { muatNaikFail, RalatApi } from './api.js';
import { mesejRalat, tamatSesi } from './bantu.js';

export const MAKS_GAMBAR = 3;
const SISI = 1280;
const MAKS_BAIT = 1572864;

export async function mampat(fail) {
  const bmp = await createImageBitmap(fail, { imageOrientation: 'from-image' });
  const skala = Math.min(1, SISI / Math.max(bmp.width, bmp.height));
  const kanvas = h('canvas');
  kanvas.width = Math.round(bmp.width * skala);
  kanvas.height = Math.round(bmp.height * skala);
  const ctx = kanvas.getContext('2d');
  ctx.fillStyle = '#fff'; // PNG lut sinar menjadi putih, bukan hitam
  ctx.fillRect(0, 0, kanvas.width, kanvas.height);
  ctx.drawImage(bmp, 0, 0, kanvas.width, kanvas.height);
  bmp.close();
  for (const mutu of [0.8, 0.65, 0.5]) {
    const blob = await new Promise((r) => kanvas.toBlob(r, 'image/jpeg', mutu));
    if (blob && blob.size <= MAKS_BAIT) return blob;
  }
  throw new RalatApi(413, 'gambar-terlalu-besar');
}

// Pemilih gambar dengan pratonton. `baki()` = bilangan yang masih boleh ditambah.
export function pemilihGambar({ baki = () => MAKS_GAMBAR, apabilaUbah = () => {} } = {}) {
  let senarai = []; // { blob, url }
  const pratonton = h('div', { kelas: 'grid-gambar' });
  const input = (props) => {
    const x = h('input', { type: 'file', accept: 'image/*', kelas: 'sr-sahaja', tabindex: -1, ...props });
    x.addEventListener('change', async () => {
      for (const fail of [...x.files]) {
        if (senarai.length >= baki()) { toast(`Maksimum ${MAKS_GAMBAR} gambar setiap rekod.`, 'ralat'); break; }
        try { const blob = await mampat(fail); senarai.push({ blob, url: URL.createObjectURL(blob) }); }
        catch { toast('Gambar ini tidak dapat dibaca. Cuba gambar lain.', 'ralat'); }
      }
      x.value = '';
      lukis(); apabilaUbah();
    });
    return x;
  };
  const kamera = input({ capture: 'environment' });
  const galeri = input({ multiple: true });
  const butang = [h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => kamera.click() }, 'Ambil gambar'),
    h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => galeri.click() }, 'Pilih dari galeri')];
  function lukis() {
    kosongkan(pratonton).append(...senarai.map((g, i) => h('figure', {}, h('img', { src: g.url, alt: `Gambar ${i + 1}` }),
      h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => { URL.revokeObjectURL(g.url); senarai.splice(i, 1); lukis(); apabilaUbah(); } }, 'Buang'))));
    for (const b of butang) b.disabled = senarai.length >= baki();
  }
  lukis();
  return {
    el: h('div', { kelas: 'medan' }, h('p', { kelas: 'label', teks: `Gambar bukti (maksimum ${MAKS_GAMBAR})` }), h('div', { kelas: 'baris' }, butang), kamera, galeri, pratonton),
    blob: () => senarai.map((g) => g.blob),
  };
}

// Muat naik ke rekod yang sudah disimpan. Kegagalan tidak menjejaskan rekod; gambar yang gagal boleh dicuba lagi.
export async function muatNaikGambar(el, jenis, rekodId, blobs, apabilaSiap = () => {}) {
  const status = h('p', { role: 'status' });
  const kemajuan = h('progress', { max: blobs.length, value: 0 });
  kosongkan(el).append(status, kemajuan);
  for (let i = 0; i < blobs.length; i++) {
    status.textContent = `Memuat naik gambar ${i + 1} daripada ${blobs.length}...`;
    try { await muatNaikFail(`/api/gambar?jenis=${jenis}&rekod=${rekodId}`, blobs[i]); }
    catch (e) {
      if (tamatSesi(e)) return;
      const tinggal = blobs.slice(i);
      const tiadaDrive = ['drive-tidak-bersambung', 'drive-sambung-semula'].includes(e.kod);
      kosongkan(el).append(h('div', { kelas: 'mesej amaran', role: 'alert' },
        h('p', { teks: tiadaDrive ? 'Gambar tidak dapat disimpan buat masa ini, hubungi Admin. Rekod sudah disimpan.' : `${tinggal.length} gambar tidak berjaya dimuat naik. ${mesejRalat(e)}` }),
        h('button', { kelas: 'btn sekunder kecil', type: 'button', onclick: () => muatNaikGambar(el, jenis, rekodId, tinggal, apabilaSiap) }, 'Cuba lagi')));
      return;
    }
    kemajuan.value = i + 1;
  }
  kosongkan(el).append(h('p', { kelas: 'kecil', role: 'status', teks: `${blobs.length} gambar dimuat naik.` }));
  apabilaSiap();
}
