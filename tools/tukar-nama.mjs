// Tukar nama sistem dan nama Worker dalam satu arahan (Fasa 0.1):
//   node tools/tukar-nama.mjs "Merit Demerit MRSM Parit" "Merit Demerit" "merit-demerit-mrsm-parit"
// Argumen: 1) nama penuh  2) nama pendek untuk ikon telefon (maks 14 aksara, pilihan)  3) nama Worker (pilihan)
import { readFileSync, writeFileSync } from 'node:fs';

const [nama, pendekMentah, worker] = process.argv.slice(2);
if (!nama || nama.length > 80) { console.error('Beri nama sistem (maksimum 80 aksara). Contoh: node tools/tukar-nama.mjs "Merit Demerit MRSM Parit" "Merit Demerit"'); process.exit(1); }
const pendek = (pendekMentah || nama).slice(0, 14);
if (worker && !/^[a-z0-9][a-z0-9-]{1,50}$/.test(worker)) { console.error('Nama Worker: huruf kecil, nombor dan sempang sahaja. Contoh: merit-demerit-mrsm-parit'); process.exit(1); }
const html = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const ubah = (fail, fn) => { const lama = readFileSync(fail, 'utf8'); const baru = fn(lama); if (baru !== lama) { writeFileSync(fail, baru); console.log('dikemas kini:', fail); } };

ubah('public/manifest.webmanifest', (s) => { const m = JSON.parse(s); m.short_name = pendek; return JSON.stringify(m, null, 2) + '\n'; });
ubah('public/index.html', (s) => s.replace(/<title>[^<]*<\/title>/, `<title>${html(nama)}</title>`).replace(/(<meta name="apple-mobile-web-app-title" content=")[^"]*(">)/, `$1${html(pendek)}$2`));
if (worker) ubah('wrangler.toml', (s) => s.replace(/^name = "[^"]*"/m, `name = "${worker}"`));
console.log(`Siap. Nama: ${nama} | nama pendek: ${pendek}${worker ? ' | Worker: ' + worker : ''}`);
