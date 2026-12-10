// Semai pangkalan data TEMPATAN (bukan Cloudflare sebenar) untuk ujian manual: pengguna bagi empat role dan satu sesi log masuk setiap satu.
// Jalankan: npm run semai   (kemudian: npm run dev). Token dicetak sekali; letakkan dalam kuki `md_sesi` pelayar untuk masuk tanpa Google.
// Hanya untuk wrangler.uji.toml (D1 tempatan). Tidak menyentuh produksi.
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { LANGKAH } from '../src/skema.js';

const PENGGUNA = [
  ['admin@contoh.my', 'Admin Ujian', 'ADMIN'],
  ['padam@contoh.my', 'Warden Kanan Ujian', 'KEYIN_PADAM'],
  ['keyin@contoh.my', 'Warden Ujian', 'KEYIN'],
  ['pemerhati@contoh.my', 'Pengetua Ujian', 'PEMERHATI'],
];
const sha = (t) => createHash('sha256').update(t).digest('hex');
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const SIMPAN = process.env.MD_LOKAL || '.wrangler/lokal'; // laluan pendek jika laluan projek melebihi 260 aksara (Windows)
const tamat = new Date(Date.now() + 7 * 864e5).toISOString();

const tokens = {};
const sql = [
  ...LANGKAH.flat().map((s) => s.replace(/\s+/g, ' ') + ';'),
  `INSERT OR REPLACE INTO tetapan (kunci, nilai) VALUES ('skema_versi', '${LANGKAH.length}');`,
  ...PENGGUNA.map(([e, n, r]) => `INSERT OR IGNORE INTO pengguna (emel, nama, role) VALUES (${q(e)}, ${q(n)}, ${q(r)});`),
  `DELETE FROM sesi_login;`,
];
for (const [e, , r] of PENGGUNA) {
  tokens[r] = randomBytes(32).toString('base64url');
  sql.push(`INSERT INTO sesi_login (token_hash, pengguna_id, tamat_pada) VALUES (${q(sha(tokens[r]))}, (SELECT id FROM pengguna WHERE emel = ${q(e)}), ${q(tamat)});`);
}
mkdirSync(SIMPAN, { recursive: true }); mkdirSync('.wrangler', { recursive: true });
writeFileSync('.wrangler/semai.sql', sql.join('\n') + '\n');
execFileSync('npx', ['wrangler', 'd1', 'execute', 'DB', '--local', '--persist-to', SIMPAN, '--config', 'wrangler.uji.toml', '--file', '.wrangler/semai.sql'], { stdio: 'pipe', shell: process.platform === 'win32' });
console.log('Semai siap. Kuki md_sesi bagi setiap role (sah 7 hari, tempatan sahaja):');
for (const [r, t] of Object.entries(tokens)) console.log(`  ${r.padEnd(12)} ${t}`);
writeFileSync('.wrangler/tokens.json', JSON.stringify(tokens, null, 2));
