# PRD: Student Merit Demerit Management System (Unit Asrama MRSM Parit)
Tarikh: 09/12/2026 | Versi: 1.0 | Pemilik: Unit Asrama MRSM Parit | Pembangun: Dr. Ruz (AnnurPro Solutions)

## 1. Overview
Sistem web (PWA) untuk Unit Asrama MRSM Parit merekod sahsiah terpuji (merit) dan kesalahan (demerit) pelajar, kemudian menganalisis kesalahan terbanyak mengikut minggu, bulan dan tingkatan, serta mengira jumlah merit dan demerit secara automatik untuk setiap pelajar dan setiap homeroom. Warden dan guru log masuk dengan akaun Google, key-in rekod dari telefon atau komputer, dan boleh lampirkan gambar bukti yang disimpan dalam Google Drive. Sistem direka supaya data boleh bertukar setiap tahun (naik tingkatan, pelajar baharu, homeroom bertukar) tanpa bina semula.

Nama paparan sistem: **STUDENT MERIT DEMERIT MANAGEMENT SYSTEM (UNIT ASRAMA MRSM PARIT)**.

## 2. Masalah Semasa
Berdasarkan fail Excel draf: senarai kesalahan (27 jenis), senarai merit dan roster pelajar (Ting 2, 3, 4) disimpan dalam Excel. Cara rekod semasa tidak diterangkan secara terperinci (andaian: manual atau Excel, perlu disahkan). Masalah yang sistem ini mahu selesaikan:
- Rekod kesalahan dan merit tidak terkumpul di satu tempat yang boleh dicari ikut pelajar, homeroom atau tingkatan.
- Jumlah mata perlu dikira manual.
- Sukar melihat kesalahan paling kerap dalam seminggu atau sebulan.
- Gambar bukti tidak terikat dengan rekod.
- Saiz data: kira-kira 465 pelajar dalam fail sampel (Ting 2: 170, Ting 3: 155, Ting 4: 140), 27 jenis kesalahan.

## 3. Product Goal
Sasaran cadangan (boleh dilaras dengan Unit Asrama):
1. Warden boleh key-in satu rekod demerit (cari pelajar, pilih satu atau lebih kesalahan) dalam kurang 30 saat dari telefon.
2. Kesalahan terbanyak mengikut minggu, bulan dan tingkatan boleh dilihat dalam tidak lebih 3 klik, tanpa kerja Excel.
3. Jumlah merit dan demerit dikira 100% automatik untuk pelajar dipilih dan setiap homeroom.
4. Penukaran sesi (naik tingkatan dan senarai pelajar baharu) siap dalam kurang 30 minit melalui import.
5. Kos hosting RM0 dan boleh beroperasi sekurang-kurangnya 5 tahun tanpa bayaran platform.

## 4. Pengguna & Role
| ID | Role | Siapa | Apa yang mereka perlu buat |
|----|------|-------|----------------------------|
| R-01 | Admin | Pentadbir sistem Unit Asrama (dan pembangun semasa fasa serahan) | Urus pengguna, pelajar, homeroom, sesi, senarai kesalahan dan merit, sambung Drive, backup. Semua kuasa R-02 |
| R-02 | Pengkey-in & Padam | Warden kanan / ketua unit | Key-in, edit dan padam rekod merit dan demerit. Semua kuasa R-03 dan R-04 |
| R-03 | Pengkey-in | Warden / guru bertugas | Key-in rekod merit dan demerit baharu. Semua kuasa R-04 |
| R-04 | Pemerhati (View) | Pengetua, GPK HEM, pihak pengurusan | Lihat rekod, gambar, analisis dan ringkasan. Tidak boleh ubah apa-apa |

Pelajar dan ibu bapa bukan pengguna sistem dalam versi ini.

## 5. Features
| ID | Feature | Penerangan | Role | Keutamaan | Hasil yang dijangka |
|----|---------|-----------|------|-----------|--------------------|
| F-01 | Log masuk Google | Log masuk dengan akaun Google. Hanya emel yang didaftarkan Admin boleh masuk. Role disemak di server | R-01 hingga R-04 | Wajib | Emel tak berdaftar ditolak dengan mesej jelas; sesi tamat bila log keluar atau akaun dinyahaktifkan |
| F-02 | Urus pengguna dan role | Admin tambah, ubah role, nyahaktif pengguna; log keluar semua peranti | R-01 | Wajib | Tiga jenis akses (View, Key-in, Key-in dan Padam) tambah Admin berfungsi |
| F-03 | Halaman utama dua tab | Halaman utama ada tab **Merit** dan **Demerit** (senarai rekod terkini, penapis tarikh dan pelajar) dan kad ringkasan (jumlah demerit bulan ini, bilangan pelajar direkodkan) | R-01 hingga R-04 | Wajib | Dua tab senarai rekod dengan carian dan penapis |
| F-04 | Carian pelajar bertapis | Pilih pelajar melalui dropdown Tingkatan, Homeroom dan Kelas (boleh digabung) dan carian nama atau No Maktab | R-01 hingga R-04 | Wajib | Pelajar dijumpai dalam beberapa ketukan, termasuk Ting 4 di mana homeroom merentas kelas |
| F-05 | Rekod Demerit | Nama pelajar, tingkatan, homeroom (auto), tarikh, satu atau lebih kesalahan (dropdown pilih banyak), gambar, catatan, nama pelapor. Mata dikira auto | R-01 hingga R-03 | Wajib | Satu key-in boleh ada beberapa kesalahan; jumlah mata betul |
| F-06 | Rekod Merit | Nama pelajar, tingkatan, homeroom (auto), tarikh, aktiviti, tahap (Ringan, Sederhana, dan tahap lain yang Admin tambah), gambar, nama pelapor. Jumlah merit auto daripada tahap | R-01 hingga R-03 | Wajib | Jumlah merit auto ikut tahap |
| F-07 | Gambar bukti | Lampir sehingga 3 gambar setiap rekod (merit atau demerit). Gambar dikecilkan di telefon sebelum upload dan disimpan dalam Google Drive. Gambar hanya boleh dilihat oleh pengguna log masuk | R-01 hingga R-03 (upload), R-01 hingga R-04 (lihat) | Wajib | Gambar dimuat naik dan dipaparkan dalam butiran rekod |
| F-08 | Edit dan padam rekod | R-02 dan R-01 boleh edit dan padam rekod. Padam ialah soft delete (boleh dipulih Admin) | R-01, R-02 | Wajib | Rekod dipadam hilang daripada senarai dan jumlah; Admin boleh pulih |
| F-09 | Profil pelajar | Pilih pelajar untuk lihat jumlah merit, jumlah demerit (auto), baki bersih dan sejarah rekod; pilihan sesi semasa atau sepanjang pengajian | R-01 hingga R-04 | Wajib | Jumlah tepat dan sejarah lengkap |
| F-10 | Analisis kesalahan terbanyak | Ranking jenis kesalahan mengikut minggu, bulan atau julat tarikh, boleh ditapis ikut tingkatan; paparan jadual dan carta bar | R-01 hingga R-04 | Wajib | Ranking betul bagi tempoh dan tingkatan dipilih |
| F-11 | Ringkasan homeroom | Jumlah merit dan demerit auto bagi setiap homeroom, boleh tapis tingkatan dan tempoh | R-01 hingga R-04 | Wajib | Jadual homeroom dengan jumlah auto |
| F-12 | Urus data induk pelajar | Tambah pelajar baharu, edit nama, tukar homeroom atau kelas, tandakan keluar atau pindah, urus senarai homeroom | R-01 | Wajib | Pelajar baharu muncul dalam carian; pelajar keluar tidak muncul untuk key-in tetapi sejarah kekal |
| F-13 | Import pelajar dan penempatan | Tampal dari Excel atau muat naik CSV (Tingkatan, No Maktab, Nama, Homeroom, Kelas). Sistem padan ikut No Maktab: tambah yang baharu, kemas kini yang sedia ada | R-01 | Wajib | 465 baris diimport dengan laporan: berapa baharu, dikemas kini, ralat |
| F-14 | Urus sesi dan naik tingkatan | Cipta sesi baharu, jalankan naik tingkatan (Ting n ke n+1, Ting 5 ke Tamat), semak pelajar tanpa penempatan, tutup sesi lama | R-01 | Wajib | Tahun baharu bermula dengan data baharu; rekod lama kekal dan boleh dilihat |
| F-15 | Urus senarai kesalahan dan merit | Admin tambah, ubah nama, ubah mata dan nyahaktif jenis kesalahan dan tahap merit. Rekod lama kekal dengan mata asal | R-01 | Wajib | Perubahan mata tidak mengubah rekod lama |
| F-16 | Tutorial ringkas | Halaman Panduan dalam sistem: tambah pelajar baharu, tandakan pelajar keluar, ubah jenis kesalahan, mula sesi baharu, tambah pengguna | R-01, R-02 | Wajib | Admin baharu boleh ikut panduan tanpa bantuan |
| F-17 | Export dan cetak | Export CSV (boleh buka di Excel) bagi rekod, analisis dan ringkasan homeroom; cetak atau simpan PDF melalui pelayar | R-01 hingga R-04 | Penting | Fail CSV betul dan paparan cetak kemas |
| F-18 | PWA | Boleh dipasang di telefon dan komputer, responsif mobile dan desktop, shell aplikasi dimuat laju dan dicache | Semua | Wajib | Lulus ujian pasang di Android Chrome, iPhone Safari dan desktop Chrome |
| F-19 | Audit log | Rekod siapa buat apa dan bila (log masuk, cipta, edit, padam, ubah role, export, import) | R-01 | Penting | Admin boleh tapis log mengikut pengguna dan tindakan |
| F-20 | Sambungan Google Drive | Admin sambungkan akaun Google (akaun guru) sebagai storan gambar; paparan status sambungan; tukar akaun apabila migrasi | R-01 | Wajib | Gambar mula disimpan dalam Drive akaun yang disambung |
| F-21 | Backup data | Export penuh data (CSV mengikut jadual) dan butang Backup ke Drive | R-01 | Penting | Fail backup boleh dibuka dan lengkap |
| F-22 | Notis privasi dan retention | Halaman `/privasi`, dan alat padam kekal pelajar yang sudah tamat atau keluar melebihi tempoh simpan | R-01 | Penting | Halaman privasi hidup; padam kekal berfungsi dengan pengesahan |
| F-23 | Key-in offline berbaris | Simpan rekod semasa tiada rangkaian dan hantar bila ada rangkaian | R-02, R-03 | Tambahan | Add-on, tidak dalam skop asas |
| F-24 | Key-in kumpulan | Satu kesalahan untuk beberapa pelajar sekali (contoh satu bilik) | R-02, R-03 | Tambahan | Add-on, tidak dalam skop asas |
| F-25 | Surat amaran dan ambang tindakan | Highlight pelajar melepasi mata tertentu dan jana surat rasmi | R-01, R-02 | Tambahan | Add-on, perlu peraturan ambang daripada Unit Asrama |

## 6. Di Luar Skop
- Akses atau portal untuk pelajar dan ibu bapa.
- Notifikasi WhatsApp atau emel kepada ibu bapa atau pelajar.
- F-23, F-24 dan F-25 (add-on berasingan).
- Ambang tindakan disiplin dan pengiraan hukuman (Unit Asrama kata tiada ambang buat masa ini).
- Aplikasi native Android atau iOS (PWA sahaja).
- Penyimpanan IC, alamat, telefon, maklumat ibu bapa dan maklumat kesihatan pelajar.
- Integrasi dengan sistem MARA atau sistem sekolah lain.
- Pelbagai sekolah dalam satu sistem (SaaS).
- Import sejarah rekod lama daripada tahun-tahun sebelum ini (hanya roster dan senarai kesalahan).

## 7. Kriteria Penerimaan
- **F-01** siap bila akaun Google yang didaftarkan boleh masuk, emel tak berdaftar atau dinyahaktifkan ditolak, dan log keluar menamatkan sesi di server.
- **F-02** siap bila Admin boleh tambah empat jenis pengguna dan setiap role hanya boleh buat tindakan yang dibenarkan, disahkan dengan cuba panggil API terus.
- **F-03** siap bila dua tab memaparkan senarai 25 rekod terkini dengan penapis tarikh dan pelajar, dan kad ringkasan betul.
- **F-04** siap bila pelajar boleh dicari melalui kombinasi Tingkatan, Homeroom, Kelas dan taip nama atau No Maktab.
- **F-05** siap bila satu rekod boleh ada 1 hingga 10 kesalahan, jumlah mata betul, kesalahan generik (JDM dan Lain-lain) wajib catatan, dan tarikh masa depan ditolak.
- **F-06** siap bila tahap merit menentukan jumlah merit auto dan rekod disimpan dengan nama pelapor.
- **F-07** siap bila 3 gambar boleh dimuat naik dari telefon, saiz selepas dikecilkan tidak lebih 1.5 MB setiap satu, dan pengguna tidak log masuk tidak boleh membuka pautan gambar.
- **F-08** siap bila R-03 tidak boleh edit atau padam walaupun panggil API terus, R-02 boleh, dan Admin boleh pulih rekod dipadam.
- **F-09** siap bila jumlah demerit dan merit pelajar sama dengan jumlah yang dikira manual daripada rekod.
- **F-10** siap bila keputusan minggu (Isnin hingga Ahad), bulan dan tapis tingkatan sama dengan kiraan manual pada data ujian 50 rekod.
- **F-11** siap bila jumlah setiap homeroom sama dengan jumlah rekod pelajar dalam homeroom itu bagi tempoh dipilih.
- **F-12** siap bila pelajar baharu, edit dan tanda keluar berfungsi dan pelajar keluar tidak muncul dalam dropdown key-in.
- **F-13** siap bila fail sampel 465 pelajar diimport dalam satu kali dan import kali kedua tidak mencipta pendua.
- **F-14** siap bila sesi baharu boleh dicipta, naik tingkatan dijalankan, rekod sesi lama masih boleh dilihat, dan senarai pelajar tanpa penempatan dipaparkan.
- **F-15** siap bila mata diubah tidak mengubah jumlah rekod lama dan jenis dinyahaktif tidak muncul dalam borang baharu.
- **F-16** siap bila setiap senario dalam tutorial boleh diikuti langkah demi langkah dan menghasilkan hasil yang dijanjikan.
- **F-17** siap bila CSV dibuka dengan betul di Excel (teks Melayu tidak rosak) dan nilai bermula `=`, `+`, `-`, `@` tidak menjadi formula.
- **F-18** siap bila sistem boleh dipasang di Android Chrome, iPhone Safari dan desktop Chrome, tiada skrol mendatar pada lebar 390px.
- **F-20** siap bila Admin menyambung Drive, gambar baharu muncul dalam folder sistem dalam Drive akaun itu, dan status sambungan dipaparkan.

## 8. Andaian
1. Sesi aktif ialah tahun akademik semasa; data sampel dalam Excel dianggap roster sesi akan datang dan hanya untuk demo (Unit Asrama sahkan data Ting 4 hanya sampel).
2. Empat role: tiga jenis yang diminta (View, Key-in, Key-in dan Padam) ditambah Admin untuk urus data induk.
3. R-03 (Key-in) hanya boleh cipta rekod. Edit dan padam hanya R-02 dan R-01. Pembetulan kesilapan taip dibuat oleh R-02.
4. Semua pengguna boleh melihat semua rekod semua pelajar (tiada sekatan ikut homeroom atau tingkatan).
5. Hubungan Homeroom dan Kelas tidak dianggap hierarki. Kedua-duanya medan bebas pada penempatan pelajar.
6. Kategori kesalahan diterbitkan daripada mata: 20 = Ringan, 30 = Sederhana, 50 = Berat, 100 = Amat Berat.
7. Merit dan demerit dipaparkan berasingan; baki bersih (merit tolak demerit) dipaparkan sebagai maklumat tambahan sahaja.
8. Jumlah mata dikira bagi sesi aktif secara lalai; profil pelajar boleh tukar kepada sepanjang pengajian.
9. Minggu ialah Isnin hingga Ahad, zon masa Asia/Kuala_Lumpur, tarikh disimpan sebagai tarikh tempatan.
10. Gambar adalah pilihan, maksimum 3 setiap rekod, bukan wajib.
11. Tempoh simpan data dicadang: semasa pelajar di MRSM Parit dan 1 tahun selepas tamat atau keluar, kemudian padam kekal. Perlu disahkan.
12. Fasa demo dibuat menggunakan akaun Google, Cloudflare dan Drive Dr. Ruz; produksi dibuat pada akaun guru yang dipegang Dr. Ruz (lihat IPD seksyen Migrasi).
13. Hosting menggunakan Cloudflare (frontend dan API sekali). Netlify tidak digunakan.
14. Tiada ambang tindakan; sistem hanya mengira dan memaparkan mata.

## 9. Soalan Terbuka
1. Adakah akaun Google guru ialah akaun Workspace sekolah atau MARA (admin domain mungkin menyekat aplikasi pihak ketiga) atau akaun Gmail individu?
2. Logo rasmi MRSM Parit dan Unit Asrama untuk digunakan dalam sistem.
3. Tempoh simpan data yang dikehendaki pihak sekolah, dan sama ada kelulusan bertulis untuk simpan data pelajar di Cloudflare dan Google diperlukan.
4. Senarai merit penuh (Excel hanya ada Ringan 20 dan Sederhana 40). Adakah ada tahap Berat atau lain-lain?
5. Bilangan pengguna kira-kira dan siapa Admin selepas serahan.
6. Adakah kesalahan Ting 4 sampel menunjukkan homeroom memang merentas kelas?

## 10. Changelog
| Tarikh | Perubahan |
|--------|-----------|
| 09/12/2026 | Versi 1.0, dokumen pertama berdasarkan Excel draf, dua screenshot rujukan dan jawapan Dr. Ruz |
