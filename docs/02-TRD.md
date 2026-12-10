# TRD: Student Merit Demerit Management System (Unit Asrama MRSM Parit)
Tarikh: 09/12/2026 | Versi: 1.0

## 1. Overview
Satu aplikasi di Cloudflare Workers: fail frontend (HTML/CSS/JS biasa, PWA) dihidang sebagai static assets, API ditulis sebagai Worker JavaScript, data rekod disimpan dalam Cloudflare D1 (SQLite), dan gambar bukti disimpan dalam Google Drive akaun guru melalui Drive API (Worker sebagai proksi yang menyemak log masuk). Log masuk menggunakan Google Identity Services; Worker mengesahkan ID token, semak emel dalam jadual `pengguna`, kemudian beri kuki sesi sendiri. Semua semakan role dibuat di server. Tiada build step dan kos RM0.

Pendekatan: guna semula asas templat `lms-percuma` (log masuk Google, sesi, skema D1 yang memasang sendiri, PWA, struktur ujian dan panduan pemasangan), buang modul LMS, dan tambah modul merit demerit. Nama fail dan fungsi yang dipakai semula disahkan semasa Fasa 0 IPD.

## 2. Technical Goals
- Muat awal kurang 2 saat pada 4G; respons API biasa kurang 500 ms (sasaran cadangan).
- Telefon (lebar 390px) dan desktop; boleh dipasang sebagai PWA.
- Pengguna serentak: 20 hingga 40 warden dan guru. Roster 465 pelajar, boleh sampai kira-kira 800.
- Kos platform RM0 (pelan percuma Cloudflare, Google Drive sedia ada) dan bertahan 5 tahun maksimum dengan backup yang boleh dipindahkan.
- Tiada kebergantungan CDN luar untuk kod aplikasi (semua fail dihidang dari domain sendiri), kecuali skrip Google Identity Services untuk log masuk.

## 3. Technology Stack
| Layer | Teknologi | Fungsi | Sebab dipilih |
|-------|-----------|--------|---------------|
| Frontend | HTML, CSS, JavaScript biasa (tiada build), PWA (manifest + service worker) | Skrin, borang, carta bar SVG ringkas | Laju, senang diubah suai, tiada kebergantungan yang akan lapuk dalam 5 tahun |
| Backend | Cloudflare Worker (JavaScript modules) | API, semakan role, proksi gambar, sambungan Drive | Edge, laju, 100,000 request sehari percuma, sama stack dengan LMS percuma sedia ada |
| Database | Cloudflare D1 (SQLite) | Pelajar, penempatan, rekod, pengguna, audit | SQL sebenar untuk analisis (kira, kumpul, tapis); 5 GB percuma |
| Auth | Google Identity Services (ID token) + kuki sesi dalam D1 | Log masuk tanpa kata laluan | Semua pengguna ada akaun Google; tiada kata laluan untuk dijaga |
| Hosting | Cloudflare Workers (static assets + Worker), disambung ke GitHub | Hos frontend dan API pada satu domain | Request static assets percuma dan tanpa had; satu tempat urus; tiada isu CORS atau kuki merentas domain |
| Storan fail | Google Drive (akaun guru), Drive API v3, skop `drive.file` | Gambar bukti | R2 memerlukan kad; Drive guru sedia ada dan ruang besar. Dibalut dalam modul storan supaya boleh tukar kemudian |
| Notifikasi/Integrasi | Tiada | - | Di luar skop |

## 4. Seni Bina
```mermaid
flowchart LR
  B[Browser / PWA\nmobile dan desktop] -->|HTTPS| W[Cloudflare Worker\nstatic assets + API]
  W --> D[(D1 database)]
  W -->|Drive API\nrefresh token disulitkan| G[Google Drive\nakaun guru]
  B -->|Google Identity Services\nID token| GA[accounts.google.com]
  GA --> B
  B -->|POST ID token| W
```

Aliran gambar: browser kecilkan gambar (kanvas), hantar ke Worker (`POST /api/gambar`), Worker semak sesi dan role, sahkan jenis fail, upload ke folder Drive, simpan `drive_file_id` dalam D1. Untuk papar, browser panggil `/api/gambar/:id`; Worker semak sesi, ambil fail dari Drive dan hantar dengan `Cache-Control: private`. Pautan Drive tidak pernah didedahkan dan folder tidak dikongsi awam.

## 5. Authentication & Authorization
**Log masuk**
1. Browser paparkan butang Google; Google beri ID token.
2. `POST /auth/google` dengan ID token. Worker sahkan tandatangan, `aud` (Client ID), `iss`, tamat tempoh dan `email_verified`.
3. Cari emel dalam `pengguna` (`aktif = 1`). Jika tiada atau dinyahaktifkan: tolak dengan mesej "Akaun belum didaftarkan. Hubungi Admin Unit Asrama".
4. Jana token sesi rawak 256-bit, simpan hash SHA-256 dalam `sesi_login` bersama tarikh tamat, hantar token dalam kuki `HttpOnly; Secure; SameSite=Lax`.
5. Admin pertama diambil daripada pemboleh ubah `ADMIN_EMELS` (bukan rahsia) pada log masuk pertama.

**Sesi**: tempoh 7 hari mutlak (tetapan boleh ubah), disemak pada setiap request. Log keluar memadam sesi di server. Admin boleh "log keluar semua peranti" dan menyahaktifkan pengguna (semua sesi dipadam serta-merta).

**Authorization**: satu fungsi pusat `perlu(sesi, [role...])` dipanggil pada setiap laluan API. Role dibaca daripada pangkalan data pada setiap request, bukan daripada kuki atau client. Matriks laluan dan role ada dalam BSD seksyen 4. Butang yang disembunyikan di frontend ialah UX sahaja.

**CSRF**: kuki `SameSite=Lax`, semua API tulis guna `POST/PUT/DELETE` dengan `Content-Type: application/json` dan semakan header `Origin` sepadan dengan domain sistem; permintaan lain ditolak.

## 6. Keselamatan
Dipetakan kepada 7 Teknik Sekuriti (skill `cybersecurity-pdpa-checklist`):

| Teknik | Status dalam sistem ini |
|--------|-------------------------|
| 1. Tiada Publish to Web | Tiada Google Sheets digunakan sebagai pangkalan data. Folder Drive tidak dikongsi awam; gambar hanya melalui proksi Worker |
| 2. Hash kata laluan | Tidak berkenaan: tiada kata laluan disimpan (log masuk Google) |
| 3. Session token | Token rawak, hash disimpan, TTL jelas, disemak setiap request, log keluar memadam di server |
| 4. Role check di server | `perlu()` pada setiap laluan; ujian akses langsung (curl) wajib dalam IPD Fasa 7 |
| 5. Rate limiting | Tiada tekaan kata laluan, tetapi had percubaan `/auth/*` dan upload gambar per pengguna dilaksanakan menggunakan kaunter D1 (contoh 30 upload gambar per 10 minit per pengguna) |
| 6. XSS dan formula injection | Paparan guna `textContent`; CSP ketat melalui fail `_headers`; export CSV mengawalkan nilai bermula `=`, `+`, `-`, `@` dengan `'` |
| 7. PDPA | Lihat bawah |

Kawalan lain:
- Semua SQL guna parameter (bind), tiada penyambungan string.
- Validasi input di server: panjang teks, enum, tingkatan 1 hingga 5, tarikh `YYYY-MM-DD` dan bukan masa depan, mata integer, had 10 kesalahan setiap rekod, had 3 gambar setiap rekod.
- Upload gambar: semak magic bytes (JPEG, PNG, WebP), saiz maksimum 1.5 MB selepas pemampatan, nama fail Drive tidak mengandungi nama pelajar (`demerit_<id>_<n>.jpg`).
- Rahsia: hanya satu rahsia, `GOOGLE_CLIENT_SECRET`, disimpan sebagai Secret di Cloudflare (bukan dalam kod atau repo). Refresh token Drive disimpan dalam D1 dalam bentuk disulitkan (AES-GCM, kunci diterbitkan daripada rahsia di atas). Jika rahsia ditukar, Admin perlu sambung semula Drive.
- Skop Drive `drive.file`: aplikasi hanya boleh mengakses fail yang ia cipta sendiri.
- Mesej ralat umum kepada pengguna; butiran hanya dalam log pelayan. Token, refresh token dan data pelajar tidak dilog.
- Audit log untuk tindakan penting (F-19).
- Sebelum go-live: jalankan skill `cybersecurity-pdpa-checklist` dan `pentest-checklist`.

**PDPA dan data peribadi**
- Data disimpan: nama pelajar, No Maktab, tingkatan, homeroom, kelas, rekod kesalahan dan merit, gambar bukti, nama pelapor, emel dan nama staf.
- Data tidak disimpan: No IC, alamat, telefon, maklumat ibu bapa, maklumat kesihatan.
- Akses: hanya pengguna berdaftar mengikut role. Pelajar dan ibu bapa tiada akses.
- Pelajar bawah umur: sistem menggunakan data untuk tujuan disiplin asrama; notis privasi `/privasi` dipaparkan (F-22). Sama ada kelulusan atau notis tambahan daripada ibu bapa diperlukan perlu disahkan dengan pihak MRSM.
- Retention dicadang: semasa pelajar di MRSM Parit dan 1 tahun selepas tamat atau keluar; selepas itu Admin guna alat padam kekal (termasuk fail gambar dalam Drive).
- Pindahan merentas sempadan: data diproses oleh Cloudflare dan Google yang mungkin di luar Malaysia. Pihak sekolah dinyatakan membenarkan penyimpanan data pelajar (Dr. Ruz, 09/12/2026); kelulusan bertulis disarankan. Status pemakaian PDPA 2010 kepada MRSM (di bawah MARA) perlu disahkan; sistem direka mengikut prinsip PDPA sebagai amalan baik.
- Insiden data: jika akaun pengguna atau Drive disyaki bocor, Admin nyahaktifkan pengguna, log keluar semua peranti dan putuskan sambungan Drive (F-20).

**Backup**: D1 Time Travel (pemulihan titik masa) pada pelan percuma ialah 7 hari. Selain itu F-21 memberi export penuh dan sandaran ke Drive. Cadangan: Admin buat backup sekurang-kurangnya sebulan sekali dan sebelum setiap tukar sesi.

## 7. Had & Kuota Platform
Rujukan: dokumentasi Cloudflare dan Google (disemak 09/12/2026). Angka boleh berubah; semak semula semasa serahan.

| Platform | Had percuma | Kesan pada sistem ini |
|----------|-------------|-----------------------|
| D1 | 5 juta rows read sehari, 100,000 rows written sehari, 5 GB storan akaun, 500 MB setiap database | Jauh melebihi keperluan. Kuota dikuatkuasakan: query gagal bila melebihi had harian. Guna index dan elak scan penuh |
| D1 Time Travel | 7 hari | Sebab backup berkala diperlukan |
| Workers | 100,000 request sehari, CPU 10 ms setiap request, 50 subrequest setiap request | 20 hingga 40 pengguna tidak mendekati had. Kerja berat (import, backup) dipecahkan kepada kelompok kecil |
| Static assets | Request percuma dan tanpa had | Frontend tidak menggunakan kuota Worker |
| Google Drive API | Digunakan tanpa caj tambahan untuk penggunaan standard | Anggaran 2 hingga 3 GB gambar dalam 5 tahun (andaian: 150 hingga 300 KB setiap gambar, ~3,000 rekod setahun) |
| Google OAuth | Skrin persetujuan mesti berstatus Production (atau Internal untuk Workspace) supaya refresh token tidak tamat selepas 7 hari | Perlu disahkan semasa setup. Mod Testing sesuai untuk demo sahaja |
| Cloudflare R2 | Tidak digunakan (memerlukan kad) | - |

**Risiko pentadbiran Workspace**: jika akaun guru ialah akaun Workspace sekolah atau MARA, admin domain boleh menyekat akses API aplikasi pihak ketiga. Jika disekat, minta admin membenarkan OAuth Client ID sistem ini, atau tukar modul storan ke R2 atau penyedia lain (modul storan dibina berasingan sebab ini).

## 8. Integrasi
- Google Identity Services (log masuk).
- Google Drive API v3 (storan gambar dan backup).
- Tiada WhatsApp, emel, payment gateway atau sistem MARA.

## 9. Deployment & Environment
- Kod disimpan dalam repo GitHub peribadi (private), dihubungkan ke Cloudflare (Workers Builds) supaya `git push` menghasilkan deploy. Pemilik repo dan akaun Cloudflare perlu dijelaskan semasa serahan (lihat IPD).
- Konfigurasi `wrangler.toml`: `GOOGLE_CLIENT_ID`, `ADMIN_EMELS`, `SITE_URL`, binding D1 (`DB`), `run_worker_first` untuk laluan `/api/*`, `/auth/*`, `/privasi`.
- Rahsia (Cloudflare dashboard, Variables and Secrets): `GOOGLE_CLIENT_SECRET`.
- Persekitaran: **Demo** pada akaun Dr. Ruz (Google, Cloudflare, Drive); **Produksi** pada akaun guru. Produksi dibina semula (Worker baharu, D1 baharu, OAuth Client baharu, Drive baharu) dan data sebenar diimport; data demo tidak dibawa. Langkah terperinci dalam IPD Fasa 8.
- Domain: alamat `*.workers.dev` secukupnya; domain sendiri pilihan (perlu didaftarkan berasingan, di luar skop kos RM0).
- Skema D1 memasang diri sendiri pada request pertama (`skema.js` dengan senarai langkah). Perubahan skema masa depan: tambah langkah baharu di hujung senarai, jangan sunting langkah lama.
- Frontend dihidang oleh Cloudflare, bukan Netlify. Jika Dr. Ruz tetap mahu Netlify untuk frontend, seksyen 5 (kuki dan CSRF) dan seksyen 9 perlu diubah kepada token header dan CORS.

## 10. Andaian & Soalan Terbuka
Andaian:
1. Skop Drive `drive.file` tidak memerlukan pengesahan aplikasi oleh Google (perlu disahkan semasa setup).
2. Cloudflare GitHub integration boleh digunakan pada akaun guru dengan repo milik akaun GitHub lain (perlu disahkan semasa deploy).
3. Templat `lms-percuma` sesuai sebagai asas (log masuk, sesi, PWA, skema, ujian).
4. Anggaran penggunaan: kurang 1% daripada had percuma D1 dan Workers pada skala sekolah ini.

Soalan terbuka:
1. Jenis akaun guru (Workspace atau Gmail) dan sama ada admin domain menyekat OAuth pihak ketiga.
2. Siapa pemilik akaun GitHub dan Cloudflare selepas serahan dan siapa yang menyelenggara untuk 5 tahun.
3. Adakah pihak sekolah mahu domain sendiri.
4. Perlu kelulusan bertulis penyimpanan data di Cloudflare dan Google atau tidak.
