// Jana ikon PWA ("MP" putih atas navy) tanpa pustaka luar atau pelayar. Jalankan: node tools/jana-ikon.mjs
// Gantikan dengan logo rasmi apabila dibekalkan (Fasa 7). Menghasilkan public/ikon/*.png.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const NAVY = [0x16, 0x36, 0x5c];
// Garis huruf M dan P dalam kotak 1.0 x 0.7 (lebar tulisan ~1.0). Ketebalan garis w.
const M = [[[0, 0.7], [0, 0], [0.25, 0.4], [0.5, 0], [0.5, 0.7]]];
const P = [[[0.74, 0.7], [0.74, 0], [0.94, 0], [1.07, 0.06], [1.12, 0.19], [1.07, 0.32], [0.94, 0.38], [0.74, 0.38]]];
const SEGMEN = [...M, ...P].flatMap((l) => l.slice(1).map((b, i) => [l[i], b]));
const TEBAL = 0.11;

const jarakKeSegmen = (px, py, [[ax, ay], [bx, by]]) => {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

const crc = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return (b) => { let c = -1; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }; })();
const bahagian = (jenis, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(jenis, 4, 'ascii'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
function png(saiz, rgba) {
  const ih = Buffer.alloc(13); ih.writeUInt32BE(saiz, 0); ih.writeUInt32BE(saiz, 4); ih[8] = 8; ih[9] = 6;
  const mentah = Buffer.alloc((saiz * 4 + 1) * saiz);
  for (let y = 0; y < saiz; y++) { mentah[y * (saiz * 4 + 1)] = 0; rgba.copy(mentah, y * (saiz * 4 + 1) + 1, y * saiz * 4, (y + 1) * saiz * 4); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bahagian('IHDR', ih), bahagian('IDAT', deflateSync(mentah, { level: 9 })), bahagian('IEND', Buffer.alloc(0))]);
}

// jejari = peratus sudut bulat (0 = penuh); tanda = lebar tulisan sebagai peratus saiz ikon.
function lukis(saiz, jejari, tanda) {
  const px = Buffer.alloc(saiz * saiz * 4);
  const skala = (saiz * tanda / 100) / 1.23; // 1.23 = lebar tulisan termasuk ketebalan
  const ox = (saiz - 1.12 * skala) / 2, oy = (saiz - 0.7 * skala) / 2;
  const r = saiz * jejari / 100;
  const SS = 3;
  for (let y = 0; y < saiz; y++) for (let x = 0; x < saiz; x++) {
    let tulisan = 0, dalam = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const fx = x + (sx + 0.5) / SS, fy = y + (sy + 0.5) / SS;
      // bentuk segi empat bersudut bulat
      const cx = Math.max(r, Math.min(saiz - r, fx)), cy = Math.max(r, Math.min(saiz - r, fy));
      if (Math.hypot(fx - cx, fy - cy) <= r + 1e-6) {
        dalam++;
        const ux = (fx - ox) / skala, uy = (fy - oy) / skala;
        if (SEGMEN.some((s) => jarakKeSegmen(ux, uy, s) <= TEBAL / 2)) tulisan++;
      }
    }
    const i = (y * saiz + x) * 4, n = SS * SS;
    const a = dalam / n, tw = dalam ? tulisan / dalam : 0;
    px[i] = Math.round(NAVY[0] * (1 - tw) + 255 * tw); px[i + 1] = Math.round(NAVY[1] * (1 - tw) + 255 * tw); px[i + 2] = Math.round(NAVY[2] * (1 - tw) + 255 * tw);
    px[i + 3] = Math.round(255 * a);
  }
  return png(saiz, px);
}

mkdirSync('public/ikon', { recursive: true });
// [fail, saiz, jejari sudut %, lebar tulisan %]: maskable perlu zon selamat (tulisan lebih kecil, tiada sudut).
for (const [fail, s, j, t] of [['ikon-192.png', 192, 22, 56], ['ikon-512.png', 512, 22, 56], ['ikon-maskable-512.png', 512, 0, 42], ['apple-touch-icon.png', 180, 0, 54]]) {
  writeFileSync(`public/ikon/${fail}`, lukis(s, j, t));
  console.log('dijana: public/ikon/' + fail);
}
