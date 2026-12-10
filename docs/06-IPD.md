# IPD: Student Merit Demerit Management System (Unit Asrama MRSM Parit)
Tarikh: 09/12/2026 | Versi: 1.0

## 1. Overview
Build dibuat berfasa tetapi setiap fasa menghasilkan sistem yang boleh dibuka dan diuji. Asas kod diambil daripada templat `lms-percuma` (log masuk Google, sesi, skema D1 yang memasang sendiri, PWA, ujian) kemudian modul LMS dibuang dan modul merit demerit ditambah. Demo dibina dahulu pada akaun Dr. Ruz (Cloudflare, Google, Drive) menggunakan data sampel Excel. Selepas Unit Asrama meluluskan demo, sistem dibina semula pada akaun guru (Fasa 8) dan data sebenar diimport. Anggaran masa ialah hari kerja vibe coding; kebanyakan masa pergi pada semakan keperluan, ujian dan UAT, bukan pada menulis kod.

## 2. Goals
"Siap" bermaksud:
- Semua feature Wajib dan Penting (F-01 hingga F-22) berfungsi dan lulus kriteria PRD seksyen 7.
- Berjalan pada akaun guru di alamat sebenar, dengan Drive guru bersambung, roster sebenar diimport dan pengguna sebenar didaftarkan.
- Lulus ujian keselamatan (role, akses langsung API, gambar tanpa log masuk) dan ujian mobile.
- Admin boleh mengurus tahun baharu menggunakan Panduan tanpa bantuan.
- Unit Asrama menerima serahan: alamat, akaun, panduan dan sesi latihan.

## 3. Prasyarat
| Perkara | Siapa sediakan | Bila diperlukan |
|---------|----------------|-----------------|
| Akaun Cloudflare (demo: akaun Dr. Ruz) | Dr. Ruz | Fasa 0 |
| Akaun GitHub dan repo private | Dr. Ruz | Fasa 0 |
| Google Cloud project dan OAuth Client (demo: akaun Dr. Ruz) | Dr. Ruz (Claude pandu klik demi klik) | Fasa 0 |
| Fail Excel sampel dan `import-sample-pelajar.csv` | Dikemukakan (sudah ada) | Fasa 2 |
| Senarai merit penuh daripada Unit Asrama | Unit Asrama | Fasa 3 (boleh ditambah kemudian di S-12) |
| Logo rasmi MRSM Parit / Unit Asrama | Unit Asrama | Fasa 7 (sementara guna pemegang tempat) |
| Emel pengguna sebenar dan role masing-masing | Unit Asrama | Fasa 8 |
| Akses emel dan Google guru (sudah dipegang Dr. Ruz) | Dr. Ruz | Fasa 8 |
| Jawapan soalan terbuka PRD (akaun Workspace atau Gmail, kelulusan data, tempoh simpan) | Unit Asrama | Sebelum Fasa 8 |

Peraturan: jangan hantar Client Secret, kata laluan atau token dalam chat. Client Secret ditampal sendiri oleh Dr. Ruz dalam dashboard Cloudflare.

## 4. Fasa Pelaksanaan
| Fasa | Kerja | Feature | Hasil yang boleh diuji | Anggaran |
|------|-------|---------|------------------------|----------|
| 0 | Setup: akaun, D1, Google OAuth, repo, salin templat, deploy pertama, Semakan Setup | F-01 (asas), F-18 (asas) | Alamat `workers.dev` hidup; Admin boleh log masuk Google; S-14 Semakan Setup hijau (skema dan seed wujud) | 0.5 hingga 1 hari |
| 1 | Auth penuh, role, urus pengguna, shell PWA | F-01, F-02, F-18 | Empat role boleh login dan menu mengikut role; emel tak berdaftar ditolak; PWA boleh dipasang | 1 hingga 1.5 hari |
| 2 | Sesi, pelajar, homeroom, import | F-12, F-13, F-14 (cipta sesi) | 465 pelajar sampel diimport; carian dan edit di S-09; import kali kedua tiada pendua | 1.5 hingga 2 hari |
| 3 | Senarai kesalahan dan merit, borang demerit dan merit (tanpa gambar), halaman utama dua tab, butiran, edit, padam, pulih | F-15, F-03, F-04, F-05, F-06, F-08 | Key-in demerit berbilang kesalahan dan merit; jumlah mata auto; R-03 tidak boleh edit; padam dan pulih berfungsi | 2 hingga 2.5 hari |
| 4 | Sambungan Drive dan gambar bukti | F-20, F-07 | Admin sambung Drive; 3 gambar dimuat naik dari telefon dan dipaparkan; gambar tidak boleh dibuka tanpa log masuk | 1.5 hingga 2 hari |
| 5 | Profil pelajar, analisis kesalahan, ringkasan homeroom | F-09, F-10, F-11 | Jumlah auto betul; ranking minggu, bulan, tingkatan sama dengan kiraan manual | 1.5 hari |
| 6 | Naik tingkatan lengkap, export dan cetak, audit, backup, privasi dan padam kekal, panduan | F-14, F-17, F-19, F-21, F-22, F-16 | Sesi baharu daripada sesi lama berfungsi; CSV dan cetak; backup ke Drive; `/privasi` hidup; tutorial boleh diikuti | 2 hari |
| 7 | Ujian keselamatan, QA mobile dan desktop, UAT dengan Unit Asrama, baiki bug, logo | Semua | Semua ujian seksyen 6 lulus; senarai bug UAT selesai | 1.5 hingga 2 hari |
| 8 | Migrasi ke akaun guru, import data sebenar, daftar pengguna, serahan dan latihan | Semua | Sistem live pada akaun guru; Unit Asrama berjaya key-in dan analisis sendiri | 1 hari |

Jumlah anggaran: kira-kira 13 hingga 15 hari kerja. Add-on F-23, F-24 dan F-25 tidak termasuk.

## 5. Senarai Task Terperinci

### Fasa 0: Setup
- [ ] 0.1 Salin asas templat `lms-percuma` ke repo baharu; jalankan `node tools/tukar-nama.mjs` dengan nama "Merit Demerit MRSM Parit" dan nama Worker; jalankan `npm install` dan `npm test`; semua mesti lulus.
- [ ] 0.2 Senaraikan fail templat: kekalkan (`skema.js`, `lib/sesi.js`, `lib/google.js`, `worker.js` laluan auth, `repo.js` pola, PWA `public/`, `tools/`, struktur ujian); buang modul LMS (kuliah, siri, sijil, artikel, soalan, golongan, nota, laporan, guru). Rekod senarai dalam README.
- [ ] 0.3 Pandu Dr. Ruz mencipta akaun Cloudflare dan D1 `merit-demerit`; tampal Database ID dalam `wrangler.toml`.
- [ ] 0.4 Pandu Dr. Ruz mencipta Google Cloud project, skrin persetujuan (skop `openid`, `email`, `profile`, `drive.file`), dan OAuth Client jenis Web (Authorized JavaScript origin dan redirect URI `/auth/drive/callback` selepas alamat diketahui). Tampal `GOOGLE_CLIENT_ID` dan `ADMIN_EMELS` dalam `wrangler.toml`.
- [ ] 0.5 Tulis `skema.js` untuk semua jadual dan index dalam BSD seksyen 3, dan seed seksyen 6 (idempoten). Tambah ujian D1 tempatan yang menjalankan skema dua kali.
- [ ] 0.6 Tambah `public/_headers` (CSP ketat, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors none`); uji log masuk Google masih berfungsi di bawah CSP.
- [ ] 0.7 Bina S-14 versi awal (hanya kad Semakan Setup). Push ke GitHub, sambung ke Cloudflare, deploy. Dr. Ruz tampal `GOOGLE_CLIENT_SECRET` sebagai Secret.
- [ ] 0.8 Sahkan: Admin log masuk dan Semakan Setup menunjukkan skema, 27 kesalahan, 2 tahap merit dan Admin wujud.

### Fasa 1: Auth, role dan PWA (F-01, F-02, F-18)
- [ ] 1.1 Bina S-01 mengikut AFD dan DBD: butang Google, mesej "Akaun belum didaftarkan. Hubungi Admin Unit Asrama", keadaan loading dan ralat.
- [ ] 1.2 Laksanakan `POST /auth/google` mengikut TRD seksyen 5: semak emel dalam `pengguna` aktif, cipta sesi (hash), kuki `HttpOnly; Secure; SameSite=Lax`, audit `LOG_MASUK` dan `LOG_MASUK_DITOLAK`, had percubaan.
- [ ] 1.3 Laksanakan `perlu(sesi, [role])` pusat dan gunakan pada setiap laluan; semakan `Origin` untuk laluan tulis; log keluar dan log keluar semua peranti.
- [ ] 1.4 Bina S-13 Urus Pengguna (tambah emel, role, nyahaktif); peraturan Admin terakhir tidak boleh diturunkan; nyahaktif memadam semua sesi pengguna itu.
- [ ] 1.5 Bina shell aplikasi: header, navigasi role (sidebar desktop dan bar bawah mobile) mengikut AFD seksyen 5; skrin "tiada kebenaran".
- [ ] 1.6 PWA: manifest, ikon (pemegang tempat "MP"), service worker yang cache shell sahaja (bukan `/api/*` atau gambar), skrin offline, naikkan `VERSI` setiap perubahan `public/`.

### Fasa 2: Sesi, pelajar, import (F-12, F-13, F-14)
- [ ] 2.1 Bina API dan S-11 untuk cipta sesi (status RANCANG) dan aktifkan sesi pertama; peraturan satu sesi aktif.
- [ ] 2.2 Bina S-09 Urus Pelajar: carian, tambah, edit nama, tukar homeroom dan kelas (semakan tingkatan homeroom), tanda Keluar dengan tarikh dan sebab, urus senarai homeroom.
- [ ] 2.3 Bina S-10 Import: tampal dari Excel atau muat naik CSV (lajur `tingkatan, no_maktab, nama, homeroom, kelas`), pratonton 20 baris, ralat dengan nombor baris, import berkelompok 100 baris, laporan baharu atau dikemas kini atau dilangkau atau ralat; mengikut BSD seksyen 7.
- [ ] 2.4 Jana `import-sample-pelajar.csv` daripada Excel sampel (jika belum ada) dan uji: 465 baris, 14 homeroom bagi setiap tingkatan, import dua kali tidak mencipta pendua.
- [ ] 2.5 Ujian unit untuk padanan No Maktab, pelajar KELUAR dilangkau, homeroom dicipta sekali sahaja.

### Fasa 3: Rekod merit dan demerit (F-15, F-03, F-04, F-05, F-06, F-08)
- [ ] 3.1 Bina S-12 Tetapan Senarai: tambah, ubah nama dan mata, nyahaktif jenis kesalahan dan tahap merit; mata baharu tidak mengubah rekod lama.
- [ ] 3.2 Bina combobox carian pelajar (roster dimuat sekali): dropdown Tingkatan, Homeroom, Kelas (boleh digabung) dan carian nama atau No Maktab. Uji data Ting 4 sampel di mana homeroom merentas kelas.
- [ ] 3.3 Bina S-03 Borang Rekod Demerit mengikut AFD: pilih banyak kesalahan, jumlah auto, catatan wajib bagi kesalahan generik, pelapor lalai nama pengguna, validasi tarikh. API simpan header dan item dalam satu `batch`; semua nilai mata dan nama dikira server.
- [ ] 3.4 Bina S-04 Borang Rekod Merit (aktiviti, tahap, jumlah auto).
- [ ] 3.5 Bina S-02 Halaman Utama: kad ringkasan, dua tab Demerit dan Merit, penapis tarikh, pelajar, tingkatan, homeroom, "Muat lagi" 25 baris.
- [ ] 3.6 Bina S-05 Butiran Rekod; Edit (R-01, R-02), soft delete dengan pengesahan, S-15 bahagian Rekod Dipadam dan Pulih (R-01); audit untuk setiap tindakan.
- [ ] 3.7 Uji matriks role pada API (BSD seksyen 4), terutamanya R-03 tidak boleh edit atau padam dan R-04 tidak boleh cipta.

### Fasa 4: Drive dan gambar (F-20, F-07)
- [ ] 4.1 Bina aliran sambungan Drive pada S-14: `/auth/drive/mula` (state disimpan dalam `oauth_state`), `/auth/drive/callback` (tukar kod, sulitkan dan simpan refresh token dalam `tetapan`, cipta folder `MeritDemeritMRSMParit` dan `Backup`), status dan putus sambungan.
- [ ] 4.2 Bina modul storan (`simpan`, `baca`, `padam`) untuk Drive dengan cache access token dalam memori; mengikut BSD seksyen 5.
- [ ] 4.3 Bina kompres gambar di browser (sisi terpanjang 1280px, JPEG), pilihan kamera atau galeri, maksimum 3, bar kemajuan, ulang cuba.
- [ ] 4.4 Laksanakan `POST /api/gambar` (semak sesi, role, R-03 hanya rekod sendiri, magic bytes, saiz, had 3, had upload per pengguna) dan `GET /api/gambar/:id` (proksi dengan semakan sesi, `Cache-Control: private`).
- [ ] 4.5 Integrasi pada S-03, S-04 dan S-05: simpan rekod dahulu, upload kemudian, kendalikan kegagalan dengan butang Cuba lagi; mesej jelas jika Drive tidak bersambung.
- [ ] 4.6 Uji Drive: gambar muncul dalam folder sistem, nama fail tiada nama pelajar, pautan `/api/gambar/:id` tanpa log masuk ditolak, token dibatalkan memberi mesej Admin sambung semula.

### Fasa 5: Profil, analisis, ringkasan (F-09, F-10, F-11)
- [ ] 5.1 Bina S-06 Profil Pelajar (sesi semasa atau sepanjang pengajian, jumlah merit, demerit, baki bersih, sejarah).
- [ ] 5.2 Bina S-07 Analisis: pilihan tempoh (minggu ini, minggu lepas, bulan ini, bulan lepas, julat), tapis tingkatan, jadual dan carta bar SVG tanpa pustaka luar, klik baris untuk lihat rekod. Isnin hingga Ahad, zon Asia/Kuala_Lumpur.
- [ ] 5.3 Bina S-08 Ringkasan Homeroom mengikut BSD pertanyaan utama.
- [ ] 5.4 Sediakan skrip data ujian 50 rekod dan bandingkan hasil dengan kiraan manual dalam Excel.
- [ ] 5.5 Optimumkan: pastikan semua pertanyaan guna index (semak rows read pada respons D1) supaya kekal jauh di bawah kuota.

### Fasa 6: Sesi lengkap, export, audit, backup, privasi, panduan
- [ ] 6.1 Lengkapkan S-11: naik tingkatan (Ting 1 hingga 4 ke seterusnya, Ting 5 menjadi TAMAT), pelajar tanpa penempatan, aktifkan sesi baharu dan tutup sesi lama (baca sahaja). Uji dengan sesi sampel dua tahun.
- [ ] 6.2 Bina export CSV (rekod, analisis, homeroom) dengan BOM UTF-8 dan perlindungan formula injection (`'` di hadapan nilai bermula `=`, `+`, `-`, `@`); stylesheet cetak.
- [ ] 6.3 Bina S-15 Audit Log dengan tapis pengguna, tindakan dan tarikh.
- [ ] 6.4 Bina backup pada S-14: export penuh dan Backup ke Drive yang dikendalikan browser, halaman 2,000 baris; simpan 12 backup terkini.
- [ ] 6.5 Bina S-17 `/privasi` dari pelayan (emel hubungan daripada `tetapan`) dan alat padam kekal pelajar tamat atau keluar mengikut BSD seksyen 8 (pengesahan menaip `PADAM`, kelompok 40 fail Drive).
- [ ] 6.6 Bina S-16 Panduan: lima tutorial (tambah pelajar baharu, tandakan pelajar keluar, ubah jenis kesalahan dan mata, mula sesi baharu, tambah pengguna) dengan langkah bernombor; Admin kemas kini.
- [ ] 6.7 Pembersihan berkala `sesi_login` tamat, `kaunter_had`, dan log audit lebih 24 bulan.

### Fasa 7: Keselamatan, QA, UAT
- [ ] 7.1 Jalankan skill `cybersecurity-pdpa-checklist` dan `pentest-checklist` terhadap sistem demo; baiki semua isu kritikal.
- [ ] 7.2 Jalankan pelan testing seksyen 6 secara penuh; ambil tangkapan skrin telefon 390px bagi S-02, S-03, S-07.
- [ ] 7.3 Sediakan sesi UAT dengan Unit Asrama menggunakan data sampel; kumpul senarai bug dan permintaan, tandakan yang di luar skop sebagai add-on.
- [ ] 7.4 Pasang logo rasmi dan kemas kini ikon PWA jika sudah dibekalkan.
- [ ] 7.5 Baiki bug UAT (satu pusingan revisi termasuk).

### Fasa 8: Migrasi dan serahan
- [ ] 8.1 Dapatkan jawapan soalan terbuka PRD seksyen 9 dan kelulusan data.
- [ ] 8.2 Ikuti prosedur migrasi seksyen 7 (Bahagian B) pada akaun guru.
- [ ] 8.3 Import roster sebenar, daftar pengguna sebenar, semak senarai kesalahan dan tahap merit.
- [ ] 8.4 Smoke test pada produksi: login semua role, key-in demerit dengan gambar, analisis, export, backup ke Drive.
- [ ] 8.5 Latihan Admin (1 hingga 2 jam) menggunakan S-16; serah dokumen akaun dan pemulihan (seksyen 9).
- [ ] 8.6 Padam data demo dan gambar demo daripada Drive Dr. Ruz dan batalkan kebenaran aplikasi demo pada akaun Google Dr. Ruz.

## 6. Pelan Testing
| Ujian | Cara | Lulus bila |
|-------|------|-----------|
| Login setiap role | Log masuk dengan satu akaun bagi R-01 hingga R-04 | Masuk ke S-02; menu betul mengikut AFD seksyen 5 |
| Emel tak berdaftar | Log masuk dengan Gmail lain | Ditolak dengan mesej jelas; tiada sesi dicipta |
| Pengguna dinyahaktifkan | Nyahaktif pengguna semasa dia sedang log masuk | Request seterusnya ditolak dan sesi dipadam |
| Akses tanpa kebenaran (API) | Panggil API Admin, edit dan padam rekod dengan `curl` menggunakan kuki R-03 dan R-04 | 403 atau tidak dijumpai; tiada perubahan data |
| Akses tanpa login | Panggil semua laluan `/api/*` tanpa kuki; buka `/api/gambar/:id` | 401; gambar tidak boleh dilihat |
| Manipulasi nilai | Hantar mata, nama kesalahan atau jumlah palsu dalam request demerit | Server mengabaikan dan guna nilai sendiri |
| Tarikh masa depan | Key-in rekod esok | Ditolak |
| Berbilang kesalahan | Pilih 3 kesalahan (20 + 50 + 30) | Jumlah 100; 3 item direkod; analisis kira 3 kejadian |
| Kesalahan generik | Pilih K27 tanpa catatan | Ditolak sehingga catatan diisi |
| Gambar | Upload 3 gambar dari telefon; cuba gambar ke-4, fail bukan gambar, fail lebih 1.5 MB | 3 berjaya; selebihnya ditolak server; gambar kelihatan dalam S-05 |
| Drive terputus | Putuskan sambungan Drive dan simpan rekod dengan gambar | Rekod tersimpan; mesej gambar tidak dapat disimpan; Cuba lagi berfungsi selepas sambung semula |
| Data besar | Import 465 pelajar dan jana 3,000 rekod ujian | Senarai dan analisis laju (kurang 1 saat) dan rows read berpatutan |
| Kiraan analisis | Bandingkan analisis minggu, bulan, tingkatan dengan kiraan Excel pada 50 rekod | Sama 100% |
| Jumlah pelajar dan homeroom | Bandingkan S-06 dan S-08 dengan jumlah manual | Sama |
| Edit dan padam | R-02 padam rekod, Admin pulih | Jumlah berubah dan kembali; audit log betul |
| Import berulang | Import fail sampel dua kali | Tiada pendua; laporan kali kedua semua "dikemas kini" |
| Naik tingkatan | Jalankan pada sesi sampel; tamatkan Ting 5 | Penempatan baharu dicipta; Ting 5 menjadi TAMAT; rekod lama masih boleh dilihat |
| Pelajar keluar | Tanda keluar | Tidak muncul dalam carian key-in; sejarah kekal |
| Perubahan mata | Ubah mata kesalahan selepas ada rekod | Jumlah rekod lama tidak berubah |
| Padam kekal | Padam kekal pelajar tamat | Rekod, gambar dan fail Drive dipadam; audit hanya bilangan |
| Export CSV | Export dan buka di Excel; sertakan catatan bermula `=` | Aksara Melayu betul; nilai tidak menjadi formula |
| XSS | Masukkan `<script>` dan `<img onerror>` dalam nama pelapor, catatan, aktiviti | Dipaparkan sebagai teks biasa |
| CSRF dan Origin | Hantar POST dari halaman luar | Ditolak |
| Mobile | Buka pada telefon 390px (Android Chrome dan iPhone Safari) | Tiada skrol mendatar halaman; butang 44px boleh ditekan; kamera berfungsi |
| PWA | Pasang di Android Chrome, iPhone Safari dan desktop Chrome | Ikon dan skrin penuh betul; shell dimuat laju; kemas kini `VERSI` sampai ke peranti |
| Offline | Matikan rangkaian dan buka aplikasi | Skrin "Tiada rangkaian"; draf borang tidak hilang |
| Had platform | Semak penggunaan D1 dan Workers selepas UAT | Jauh di bawah had percuma |
| Sesi tamat | Buang kuki atau tunggu tamat | Kembali ke S-01 dan halaman asal diingat |

## 7. Deployment
Sasaran: orang bukan IT boleh ikut. Satu langkah, satu tindakan. Claude memandu satu langkah setiap mesej dan meminta tangkapan skrin jika menu berbeza. Langkah klik terperinci dan tangkapan skrin tambahan ada dalam `references/panduan-pemasangan.md` skill `lms-percuma`.

### Bahagian A: Deploy demo (Fasa 0) pada akaun Dr. Ruz
1. Buka dash.cloudflare.com, daftar atau log masuk, sahkan emel.
2. **Workers & Pages**, kemudian **D1 SQL Database**, **Create**, nama `merit-demerit`. Salin **Database ID** (bukan rahsia) dan beri kepada Claude.
3. Buka console.cloud.google.com, buat **New Project** "Merit Demerit MRSM Parit".
4. **APIs & Services**, kemudian **OAuth consent screen**. Jika akaun ialah Workspace dalam organisasi, pilih **Internal**; jika Gmail biasa, pilih **External**. Isi nama aplikasi dan emel sokongan. Tambah skop `openid`, `email`, `profile` dan `.../auth/drive.file`. Bagi External: tekan **Publish app** supaya token tidak tamat selepas 7 hari (untuk demo pendek, mod Testing dan tambah emel ujian juga boleh).
5. **Credentials**, **Create Credentials**, **OAuth client ID**, jenis **Web application**. Tambah **Authorized JavaScript origins** dan **Authorized redirect URIs** (`https://<nama-worker>.<akaun>.workers.dev` dan `.../auth/drive/callback`) selepas alamat Worker diketahui. Salin **Client ID** (beri kepada Claude).
6. **Client Secret**: salin tetapi **jangan tampal dalam chat**. Tampal terus pada langkah 9.
7. Claude isi `wrangler.toml` (nama Worker, Database ID, Client ID, emel Admin) dan menolak kod ke GitHub.
8. Cloudflare, **Workers & Pages**, **Create**, **Import a repository**, pilih repo, **Deploy**. Catat alamat Worker dan tambah alamat itu pada Google (langkah 5).
9. Pada Worker, **Settings**, **Variables and Secrets**, **Add**, jenis **Secret**, nama `GOOGLE_CLIENT_SECRET`, tampal nilai, **Deploy**.
10. Buka alamat Worker, log masuk dengan emel Admin, buka S-14 dan semak Semakan Setup, kemudian **Sambung Google Drive**.

### Bahagian B: Migrasi ke akaun guru (Fasa 8)
Pendekatan: bina semula bersih pada akaun guru; data demo tidak dibawa. Sebab: akaun Cloudflare, Google Cloud dan Drive berbeza, dan data demo hanyalah sampel.
1. Log masuk Cloudflare dengan emel guru (dipegang Dr. Ruz). Ulang Bahagian A langkah 1 hingga 2 (D1 baharu).
2. Google Cloud: ulang langkah 3 hingga 6 menggunakan akaun guru supaya projek dan OAuth Client milik akaun guru. Jika akaun guru ialah Workspace sekolah, pilih **Internal**. Jika organisasi menyekat aplikasi, minta admin domain membenarkan Client ID ini (lihat risiko 3).
3. Worker baharu dengan nama baharu; `ADMIN_EMELS` = emel guru dan emel Admin sistem (pisah dengan koma). Sambung repo GitHub ke Cloudflare akaun guru (perlu kebenaran akaun GitHub pemilik repo; disahkan semasa deploy).
4. Tambah Secret `GOOGLE_CLIENT_SECRET` (nilai baharu daripada OAuth Client akaun guru).
5. Log masuk Admin, **Sambung Google Drive** dengan akaun guru (folder sistem dicipta dalam Drive guru).
6. Import roster sebenar (S-10), daftar pengguna sebenar (S-13), semak senarai kesalahan dan tahap merit (S-12), isi emel hubungan untuk `/privasi`.
7. Smoke test (task 8.4). Selepas lulus, umumkan alamat baharu kepada pengguna dan minta mereka pasang PWA daripada alamat produksi.
8. Padam Worker dan D1 demo (atau simpan sebagai persekitaran latihan), padam fail Drive demo, dan batalkan akses aplikasi pada akaun Google Dr. Ruz.

## 8. Milestone
Tarikh sasaran perlu ditetapkan Dr. Ruz bersama Unit Asrama; di bawah ialah hari relatif (T = hari mula).

| Milestone | Tarikh sasaran (DD/MM/YYYY) | Pemilik | Status |
|-----------|-----------------------------|---------|--------|
| M0: Demo hidup, log masuk Admin dan Semakan Setup (Fasa 0) | T + 1 hari, tarikh ditetapkan | Dr. Ruz | Belum mula |
| M1: Role dan pengguna dan PWA (Fasa 1) | T + 3 hari | Dr. Ruz | Belum mula |
| M2: Roster sampel diimport (Fasa 2) | T + 5 hari | Dr. Ruz | Belum mula |
| M3: Key-in merit dan demerit berfungsi (Fasa 3) | T + 8 hari | Dr. Ruz | Belum mula |
| M4: Gambar ke Drive (Fasa 4) | T + 10 hari | Dr. Ruz | Belum mula |
| M5: Analisis dan ringkasan (Fasa 5) | T + 12 hari | Dr. Ruz | Belum mula |
| M6: Fungsi lengkap (Fasa 6) | T + 14 hari | Dr. Ruz | Belum mula |
| M7: UAT Unit Asrama selesai (Fasa 7) | T + 16 hari | Dr. Ruz dan Unit Asrama | Belum mula |
| M8: Live pada akaun guru dan serahan (Fasa 8) | T + 17 hari | Dr. Ruz | Belum mula |

## 9. Serahan & Revisi
Diserahkan:
- Alamat sistem dan pautan pasang PWA.
- Akaun Admin untuk Unit Asrama dan senarai akaun platform: Cloudflare (D1 dan Worker), Google Cloud (OAuth Client), Google Drive (storan gambar dan backup), GitHub (kod). Dokumen pemulihan satu muka: cara log masuk ke setiap akaun, di mana Client Secret disimpan, cara sambung semula Drive jika rahsia ditukar atau akaun guru bertukar.
- Panduan dalam sistem (S-16) dan satu sesi latihan 1 hingga 2 jam untuk Admin.
- Cadangan penyelenggaraan 5 tahun: backup sebulan sekali, semak kuota dan polisi percuma Cloudflare dan Google setahun sekali, naik tingkatan setiap Januari, semak status akaun guru yang menyimpan Drive.
- Tukar pemilik repo GitHub dan akaun Cloudflare kepada akaun milik sekolah jika dikehendaki (perlu dirancang berasingan).

Revisi: satu pusingan revisi termasuk (selepas UAT). Revisi tambahan dan add-on dikuotkan berasingan: F-23 key-in offline berbaris, F-24 key-in kumpulan, F-25 surat amaran dan ambang tindakan, paparan ibu bapa atau pelajar, notifikasi WhatsApp atau emel, domain sendiri, integrasi sistem lain.

## 10. Risiko
| Risiko | Kesan | Cara kurangkan |
|--------|-------|----------------|
| 1. Data sampel Ting 4 menunjukkan homeroom merentas kelas | Salah tafsir model data | Homeroom dan kelas direka sebagai medan bebas; sahkan dengan Unit Asrama semasa UAT |
| 2. Gambar bergantung pada satu akaun Drive guru; akaun bertukar atau dipadam | Gambar hilang dan sistem tak boleh upload | Modul storan boleh ditukar; backup bulanan ke Drive dan export; dokumen pemulihan; cadangkan akaun organisasi atau Shared Drive jika tersedia |
| 3. Admin Workspace sekolah atau MARA menyekat aplikasi pihak ketiga | Sambungan Drive gagal | Semak lebih awal (soalan terbuka PRD no. 1); minta admin domain benarkan Client ID; sandaran: tukar modul storan |
| 4. Skrin persetujuan Google berstatus Testing | Refresh token tamat selepas 7 hari | Gunakan Production atau Internal pada produksi; semak semasa Fasa 8 |
| 5. Polisi percuma Cloudflare atau Google berubah dalam 5 tahun | Kuota atau kos berubah | Backup dan export boleh dipindahkan; guna SQL piawai (SQLite); semak setahun sekali |
| 6. Data pelajar bawah umur dan status PDPA atau polisi MARA tidak jelas | Isu pematuhan | Minimum data, notis privasi, akses ikut role, audit log, retention; dapatkan kelulusan bertulis sekolah |
| 7. Warden mengambil gambar yang tidak sesuai atau berlebihan | Risiko privasi | Panduan guna gambar dalam S-16; had 3 gambar; Admin boleh padam |
| 8. Pengguna lupa backup | Kehilangan data selepas 7 hari Time Travel | Peringatan dalam Panduan dan S-14 papar tarikh backup terakhir |
| 9. Unit Asrama lambat beri kelulusan atau maklumat | Jadual tertangguh | Demo guna data sampel; senarai merit dan pengguna boleh ditambah kemudian melalui S-12 dan S-13 |
| 10. Skop bertambah (ambang tindakan, portal ibu bapa) | Revisi percuma tak terkawal | Rujuk PRD seksyen 6 dan F-23 hingga F-25 sebagai add-on |

## Arahan penutup untuk AI coding tool
> Baca 01-PRD.md hingga 06-IPD.md. Bina sistem mengikut IPD, mulakan dengan Fasa 0. Selepas setiap fasa, berhenti, ringkaskan apa yang siap dan cara untuk test, dan tunggu saya sahkan sebelum sambung fasa seterusnya. Jangan ubah skop atau skema tanpa tanya. Guna asas templat `lms-percuma` untuk auth, sesi, skema dan PWA. Jangan minta atau tulis rahsia dalam chat.
