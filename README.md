# Student Merit Demerit Management System (Unit Asrama MRSM Parit)

Sistem rekod merit dan demerit pelajar. Cloudflare Worker + D1 (SQLite) + fail statik (PWA), tanpa langkah build.
Dokumen rujukan penuh ada dalam `docs/` (PRD, TRD, AFD, DBD, BSD, IPD).

## Google Drive (gambar bukti)

1. Google Cloud (projek yang sama dengan Client ID): hidupkan **Google Drive API**.
2. OAuth consent screen: tambah skop `.../auth/drive.file`, dan **Publish app** (dalam mod Testing, sambungan tamat selepas 7 hari).
3. Credentials, OAuth client: tambah **Authorized redirect URI** `https://demomerit.demoruzprompt.workers.dev/auth/drive/callback`.
4. Cloudflare, Worker `demomerit`, Settings, Variables and Secrets: tambah **Secret** bernama `GOOGLE_CLIENT_SECRET`. Jangan letak nilainya dalam kod, Git atau chat.
5. Dalam sistem: Drive dan Backup, **Sambung Google Drive**.

## Status pembinaan (mengikut IPD)

| Fasa | Kandungan | Status |
|---|---|---|
| 0 | Asas: Worker, skema D1 yang dipasang sendiri, log masuk Google, sesi, audit, Semakan Setup (S-14), PWA | Siap dan diuji (kod). Langkah akaun (0.3, 0.4, 0.7, 0.8) menunggu Dr. Ruz |
| 1 | Role (R-01 hingga R-04), shell dan menu mengikut role, Urus Pengguna (S-13) | Siap dan diuji |
| 2 | Sesi, pelajar, import | Belum (menunggu arahan) |
| 3 hingga 6 | Rekod, analisis, Drive dan gambar, audit, privasi | Belum |

## Asal kod

Asas diambil daripada templat `lms-percuma` (log masuk Google, sesi, skema D1 yang memasang diri, PWA, struktur ujian).
Modul LMS (kursus, kuliah, sijil, dan lain-lain) dibuang; modul merit/demerit ditambah.

## Menjalankan ujian

```powershell
npm install
npm test            # 60 ujian unit (repo dalam memori, tiada rangkaian)
npm run test:d1     # 20 ujian SQL dan API sebenar melalui D1 tempatan (wrangler getPlatformProxy)
node tools/semak-konfig.mjs   # semak wrangler.toml sebelum deploy
```

## Menjalankan secara tempatan

```powershell
$env:MD_LOKAL = "C:/Users/User/AppData/Local/Temp/md-lokal"
npx wrangler dev --config wrangler.uji.toml --persist-to $env:MD_LOKAL --port 8791
node tools/semai-dev.mjs     # (terminal lain) semai 4 pengguna role dan token sesi ke .wrangler/tokens.json
```

- `wrangler.uji.toml` memakai Client ID palsu dan admin `admin@contoh.my`: log masuk Google sebenar tidak berfungsi
  tempatan. Untuk melihat skrin sebagai role tertentu, letakkan token daripada `.wrangler/tokens.json` dalam kuki `md_sesi`
  (Console pelayar: `document.cookie = "md_sesi=<token>; path=/"`, kemudian muat semula).
- **Laluan pendek untuk `MD_LOKAL`**: laluan projek ini di Windows boleh melebihi 260 aksara, lalu D1 tempatan gagal
  dengan `SQLITE_CANTOPEN`. Guna folder pendek seperti di atas.
- `.wrangler/` mengandungi token sesi ujian: jangan commit (sudah dalam `.gitignore`).

## Konfigurasi (`wrangler.toml`)

Tiga nilai perlu diisi sebelum deploy (bukan rahsia): `database_id` (D1), `GOOGLE_CLIENT_ID`, `ADMIN_EMELS`.
`GOOGLE_CLIENT_SECRET` hanya diperlukan untuk Drive (Fasa 4) dan **ditampal sendiri oleh Dr. Ruz di dashboard
Cloudflare** sebagai Secret; ia tidak pernah ditulis dalam fail atau chat.

## Keputusan reka bentuk yang perlu diketahui

- **Role dibaca daripada pangkalan data pada setiap permintaan**, bukan daripada sesi: perubahan role atau nyahaktif
  berkuat kuasa serta-merta. Pengguna tidak berdaftar dan yang dinyahaktifkan mendapat 403 `tidak-berdaftar` yang sama.
- **Admin pertama** dicipta daripada `ADMIN_EMELS` semasa log masuk pertama. Admin aktif terakhir tidak boleh
  dinyahaktifkan atau diturunkan (409 `admin-terakhir`).
- **Kuki `md_sesi`**: HttpOnly, Secure, SameSite=Lax, 7 hari; hanya cincangan SHA-256 disimpan dalam `sesi_login`.
- **CSRF**: semua tulis (POST/PUT/DELETE) menyemak header `Origin` (tiada Origin = ditolak). Susunan semakan: sesi (401), Origin (403), role (403).
- **Had percubaan** `/auth/*`: 60 setiap 10 minit setiap IP (dicincang), kemudian 429.
- **Audit** ditulis dalam batch D1 yang sama dengan perubahan. Kegagalan audit tidak menghalang log masuk.
- **Skema memasang diri** (`src/skema.js`) dalam empat langkah supaya muat dalam had 50 pertanyaan D1 pelan percuma. Pada deploy
  pertama, permintaan API menerima 503 `sedang-disediakan` (frontend mencuba semula sendiri) sehingga siap. Untuk jadual baharu,
  tambah langkah baharu di hujung `LANGKAH`; jangan sunting langkah sedia ada.
- **CSP** (`public/_headers`): skrip ketat. `style-src` memerlukan `'unsafe-inline'` kerana butang Google menyuntik gaya sebaris
  (disahkan dalam pelayar).
- `HAD_AUTH` berada dalam `src/lib/had.js`, bukan `worker.js`: runtime Workers menolak eksport bernama yang bukan fungsi.

## Peta fail

- `src/worker.js` penghala dan log masuk; `src/pengguna-api.js` API S-13; `src/repo.js` semua SQL; `src/skema.js`, `src/seed.js`
- `src/lib/` pembantu: auth, audit, sahih, peranan, sesi, http, google, tarikh, had
- `public/` frontend modul ES biasa: `app.js` (shell dan penghala), `menu.js` (skrin dan role), `skrin-*.js`, `sw.js`, `gaya.css`
- `tools/` skrip bantu: ikon PNG, tukar nama, semak konfigurasi, semai data dev
- `test/` ujian unit (`*.test.js`) dan integrasi D1 (`*.integ.js`)

## Had yang diketahui

- Service worker dan pemasangan PWA belum disahkan dalam pelayar sebenar (pane terbenam tidak mendaftar service worker). Uji di Chrome sebenar atau telefon selepas deploy.
- Pautan `/privasi` dalam kaki halaman belum ada (Fasa 6).
- `google_sub` tidak disimpan kerana BSD tidak mempunyai lajur itu.
