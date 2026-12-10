# AFD: Student Merit Demerit Management System (Unit Asrama MRSM Parit)
Tarikh: 09/12/2026 | Versi: 1.0

## 1. Overview
Pengguna buka alamat sistem (atau ikon PWA di telefon). Jika belum log masuk, mereka nampak S-01 Log Masuk dan masuk dengan Google. Selepas masuk, semua role mendarat di S-02 Halaman Utama yang ada kad ringkasan dan dua tab **Demerit** dan **Merit**. Dari situ pengguna cari pelajar, tambah rekod (R-01 hingga R-03), buka butiran, lihat profil pelajar, analisis kesalahan atau ringkasan homeroom. Admin (R-01) mempunyai menu tambahan untuk data induk, sesi, senarai kesalahan, pengguna, Drive dan backup. Rujuk BSD untuk nama table pada setiap skrin. Add-on F-23, F-24 dan F-25 belum mempunyai skrin dan akan ditambah dalam dokumen ini jika dikuotkan.

## 2. Senarai Skrin
| ID | Skrin | Role | Feature | Tujuan | Data dipaparkan (rujuk BSD) |
|----|-------|------|---------|--------|-----------------------------|
| S-01 | Log Masuk | semua (belum login) | F-01, F-18 | Log masuk Google, mesej jika emel tak berdaftar atau dinyahaktifkan | `pengguna` (semakan emel sahaja) |
| S-02 | Halaman Utama (tab Demerit dan Merit) | R-01 hingga R-04 | F-03, F-04, F-17 | Kad ringkasan, senarai rekod terkini, penapis tarikh, pelajar, tingkatan, homeroom; butang Rekod Baharu | `rekod_demerit`, `rekod_demerit_item`, `rekod_merit`, `pelajar`, `penempatan`, `homeroom`, `sesi_akademik` |
| S-03 | Borang Rekod Demerit | R-01 hingga R-03 (edit: R-01, R-02) | F-04, F-05, F-07 | Cari pelajar, pilih tarikh, pilih satu atau lebih kesalahan, catatan, pelapor, gambar | `pelajar`, `penempatan`, `homeroom`, `jenis_kesalahan`, `rekod_demerit`, `rekod_demerit_item`, `gambar` |
| S-04 | Borang Rekod Merit | R-01 hingga R-03 (edit: R-01, R-02) | F-04, F-06, F-07 | Cari pelajar, tarikh, aktiviti, tahap (mata auto), pelapor, gambar | `pelajar`, `penempatan`, `homeroom`, `jenis_merit`, `rekod_merit`, `gambar` |
| S-05 | Butiran Rekod | R-01 hingga R-04 (edit dan padam: R-01, R-02) | F-05, F-06, F-07, F-08 | Lihat satu rekod penuh, gambar, butang Edit, Padam, ulang upload gambar yang gagal | `rekod_demerit`, `rekod_demerit_item`, `rekod_merit`, `gambar`, `pengguna` |
| S-06 | Profil Pelajar | R-01 hingga R-04 | F-04, F-09, F-17 | Jumlah merit, demerit, baki bersih, sejarah rekod; pilih sesi semasa atau sepanjang pengajian | `pelajar`, `penempatan`, `rekod_demerit`, `rekod_merit` |
| S-07 | Analisis Kesalahan | R-01 hingga R-04 | F-10, F-17 | Ranking kesalahan terbanyak ikut minggu, bulan atau julat tarikh dan tapis tingkatan; jadual dan carta bar | `rekod_demerit`, `rekod_demerit_item`, `jenis_kesalahan` |
| S-08 | Ringkasan Homeroom | R-01 hingga R-04 | F-11, F-17 | Jumlah merit dan demerit auto bagi setiap homeroom, tapis tingkatan dan tempoh | `homeroom`, `rekod_demerit`, `rekod_merit`, `penempatan` |
| S-09 | Urus Pelajar | R-01 | F-12, F-22 | Cari, tambah, edit pelajar, tukar homeroom atau kelas, tanda keluar atau pindah, urus senarai homeroom, padam kekal | `pelajar`, `penempatan`, `homeroom` |
| S-10 | Import Pelajar dan Penempatan | R-01 | F-13 | Tampal dari Excel atau muat naik CSV, pratonton, laporan hasil | `pelajar`, `penempatan`, `homeroom` |
| S-11 | Urus Sesi | R-01 | F-14 | Cipta sesi baharu, naik tingkatan, senarai pelajar tanpa penempatan, tutup sesi lama | `sesi_akademik`, `penempatan`, `pelajar` |
| S-12 | Tetapan Senarai | R-01 | F-15 | Urus jenis kesalahan (nama, mata, kategori, wajib catatan, aktif) dan jenis merit | `jenis_kesalahan`, `jenis_merit` |
| S-13 | Urus Pengguna | R-01 | F-02 | Tambah emel, tetapkan role, nyahaktif, log keluar semua peranti | `pengguna`, `sesi_login` |
| S-14 | Drive dan Backup | R-01 | F-20, F-21 | Sambung atau tukar akaun Drive, status sambungan, semakan setup, export penuh, backup ke Drive | `tetapan`, semua jadual (export) |
| S-15 | Audit Log dan Rekod Dipadam | R-01 | F-19, F-08 | Tapis log tindakan; senarai rekod dipadam dengan butang Pulih | `log_audit`, `rekod_demerit`, `rekod_merit` |
| S-16 | Panduan | R-01, R-02 | F-16 | Tutorial ringkas langkah demi langkah | Tiada data (kandungan statik) |
| S-17 | Privasi | awam | F-22 | Notis privasi dan hubungan Admin | `tetapan` (emel hubungan) |

PWA (F-18) meliputi semua skrin: manifest, ikon, service worker, ketika offline paparkan skrin "Tiada rangkaian" dan simpan draf borang yang sedang diisi.

## 3. Key User Journeys

### Journey: Key-in demerit dari telefon (R-03 atau R-02)
1. Buka ikon PWA. Sesi masih sah, mendarat di S-02 tab Demerit. Jika sesi tamat, S-01 dan log masuk Google.
2. Tekan **+ Rekod Demerit**, S-03 dibuka.
3. Pilih Tingkatan, Homeroom dan Kelas (pilihan) atau taip sebahagian nama atau No Maktab. Senarai pelajar mengecil. Pilih pelajar; tingkatan, homeroom dan kelas dipaparkan auto.
4. Tarikh lalai hari ini (tarikh masa depan ditolak). Pilih satu atau lebih kesalahan (checklist yang boleh dicari). Mata dan jumlah dipaparkan auto. Jika pilih kesalahan generik (JDM atau Lain-lain), catatan wajib.
5. Nama pelapor diisi nama pengguna (boleh ditukar jika key-in bagi pihak orang lain). Lampir sehingga 3 gambar (kamera atau galeri).
6. Tekan **Simpan**. Rekod disimpan dahulu; gambar dimuat naik kemudian dengan bar kemajuan. Jika gambar gagal, rekod kekal dan S-05 menawarkan **Cuba lagi**.
7. Kembali ke S-02 dengan mesej "Rekod disimpan, jumlah mata 70". Pilihan **Tambah lagi untuk pelajar ini** atau **Rekod baharu**.

### Journey: Key-in merit (R-03 atau R-02)
1. S-02 tab Merit, tekan **+ Rekod Merit**, S-04 dibuka.
2. Cari pelajar (sama seperti di atas), isi aktiviti (teks), pilih tahap (Ringan atau Sederhana atau tahap tambahan Admin). Jumlah merit dipaparkan auto.
3. Pelapor, gambar (pilihan), tekan **Simpan**. Pulang ke S-02.

### Journey: Betulkan atau padam rekod (R-02)
1. Dari S-02 atau S-06, buka rekod ke S-05.
2. Tekan **Edit** (buka S-03 atau S-04 dengan data sedia ada) atau **Padam**. Padam meminta pengesahan "Padam rekod ini? Admin masih boleh memulihkannya."
3. Rekod hilang daripada senarai dan jumlah. Tindakan direkod dalam audit log. R-03 tidak nampak butang ini dan server menolak jika dipanggil terus.

### Journey: Lihat kesalahan terbanyak (R-04, atau semua role)
1. Menu **Analisis** (S-07).
2. Pilih tempoh: **Minggu ini**, **Minggu lepas**, **Bulan ini**, **Bulan lepas**, atau julat tarikh sendiri. Pilih Tingkatan (Semua atau 1 hingga 5).
3. Sistem paparkan jadual dan carta bar: jenis kesalahan, bilangan kejadian, jumlah mata, peratus. Tekan baris untuk melihat rekod berkaitan.
4. **Export CSV** atau **Cetak**.

### Journey: Semak pelajar dan homeroom (semua role)
1. S-06: cari pelajar; paparan jumlah merit, demerit, baki bersih dan sejarah. Tukar **Sesi ini** kepada **Sepanjang pengajian** jika perlu.
2. S-08: pilih tingkatan dan tempoh; jadual homeroom menunjukkan bilangan pelajar direkodkan, jumlah merit, jumlah demerit.

### Journey: Persediaan awal oleh Admin (R-01)
1. Log masuk dengan emel dalam `ADMIN_EMELS`. Sistem memasang jadual dan seed (senarai kesalahan, tahap merit) secara auto.
2. S-14: tekan **Sambung Google Drive**, log masuk akaun guru, beri kebenaran. Status bertukar Bersambung dan folder sistem dicipta dalam Drive.
3. S-13: tambah emel warden dan guru dengan role.
4. S-11: cipta sesi pertama (contoh 2027). S-10: tampal roster Excel, semak pratonton, import. Semak laporan hasil.
5. S-12: semak senarai kesalahan dan mata; tambah tahap merit jika perlu.

### Journey: Tahun baharu (R-01)
1. S-14: **Export penuh** (backup) dahulu.
2. S-11: **Mula sesi baharu**. Pilih sesi lama; sistem jalankan naik tingkatan (Ting 1 ke 2, 2 ke 3, 3 ke 4, 4 ke 5; Ting 5 ditanda Tamat) dan cipta penempatan sementara tanpa homeroom.
3. S-10: import fail baharu (pelajar Ting 1 dan penetapan homeroom dan kelas semua pelajar). Sistem padan ikut No Maktab.
4. S-11: semak senarai **Pelajar tanpa penempatan** dan tandakan Keluar atau tetapkan homeroom. Tekan **Aktifkan sesi**. Sesi lama menjadi baca sahaja.

### Journey: Pelajar keluar atau pindah (R-01)
1. S-09 cari pelajar, **Tanda Keluar**, pilih tarikh dan sebab ringkas.
2. Pelajar tidak lagi muncul dalam dropdown key-in. Rekod lama kekal dan boleh dilihat di S-06.

## 4. App Flow Diagram
```mermaid
flowchart TD
  A[Buka sistem] --> B{Sesi sah?}
  B -- Tidak --> S01[S-01 Log Masuk]
  S01 --> G[Google Sign-In]
  G --> V{Emel berdaftar dan aktif?}
  V -- Tidak --> S01E[Mesej: Akaun belum didaftarkan]
  S01E --> S01
  V -- Ya --> S02
  B -- Ya --> S02[S-02 Halaman Utama\nTab Demerit dan Merit]
  S02 --> S03[S-03 Borang Demerit]
  S02 --> S04[S-04 Borang Merit]
  S02 --> S05[S-05 Butiran Rekod]
  S02 --> S06[S-06 Profil Pelajar]
  S02 --> S07[S-07 Analisis]
  S02 --> S08[S-08 Ringkasan Homeroom]
  S03 --> S05
  S04 --> S05
  S05 -->|Edit R-01 R-02| S03
  S05 -->|Edit R-01 R-02| S04
  S05 -->|Padam R-01 R-02| S02
  S02 --> ADM{Role Admin?}
  ADM -- Ya --> S09[S-09 Urus Pelajar]
  ADM -- Ya --> S10[S-10 Import]
  ADM -- Ya --> S11[S-11 Urus Sesi]
  ADM -- Ya --> S12[S-12 Tetapan Senarai]
  ADM -- Ya --> S13[S-13 Urus Pengguna]
  ADM -- Ya --> S14[S-14 Drive dan Backup]
  ADM -- Ya --> S15[S-15 Audit Log]
  S02 --> S16[S-16 Panduan]
  S01 --> S17[S-17 Privasi]
```

Aliran simpan rekod dengan gambar:
```mermaid
flowchart TD
  F[Isi borang S-03 atau S-04] --> VAL{Validasi OK?}
  VAL -- Tidak --> F
  VAL -- Ya --> SAVE[POST rekod]
  SAVE --> OK{Berjaya?}
  OK -- Tidak --> ERR[Ralat, borang kekal, cuba lagi]
  ERR --> F
  OK -- Ya --> IMG{Ada gambar?}
  IMG -- Tidak --> DONE[Kembali ke S-02]
  IMG -- Ya --> UP[Upload gambar satu demi satu ke Drive]
  UP --> UPOK{Semua berjaya?}
  UPOK -- Ya --> DONE
  UPOK -- Tidak --> S05[S-05 dengan butang Cuba lagi]
```

## 5. Navigasi
Mobile: bar tab di bawah (Utama, Analisis, Pelajar, Menu). Desktop: sidebar kiri. Item bertanda tidak dipaparkan jika role tidak dibenarkan (dan server tetap menolak).

| Menu | R-01 Admin | R-02 Key-in dan Padam | R-03 Key-in | R-04 View |
|------|-----------|-----------------------|-------------|-----------|
| Utama (S-02) | ya | ya | ya | ya |
| + Rekod Demerit (S-03) / + Rekod Merit (S-04) | ya | ya | ya | tidak |
| Profil Pelajar (S-06) | ya | ya | ya | ya |
| Analisis (S-07) | ya | ya | ya | ya |
| Ringkasan Homeroom (S-08) | ya | ya | ya | ya |
| Edit dan Padam dalam S-05 | ya | ya | tidak | tidak |
| Urus Pelajar, Import, Sesi, Tetapan Senarai (S-09 hingga S-12) | ya | tidak | tidak | tidak |
| Urus Pengguna, Drive dan Backup, Audit Log (S-13 hingga S-15) | ya | tidak | tidak | tidak |
| Panduan (S-16) | ya | ya | tidak | tidak |
| Privasi (S-17) | pautan di kaki halaman untuk semua | | | |

## 6. Keadaan Khas
**S-02 Halaman Utama**
- Empty: "Belum ada rekod dalam sesi ini" dengan butang Rekod Baharu (jika dibenarkan).
- Loading: kerangka kad (skeleton), tidak menyekat navigasi.
- Ralat rangkaian: bar merah "Tiada sambungan, cuba lagi" dan butang Muat semula.
- Mobile: senarai sebagai kad bertindan; desktop: jadual.

**S-03 dan S-04 Borang**
- Validasi: pelajar wajib, sekurang-kurangnya satu kesalahan (demerit), aktiviti wajib (merit), tarikh bukan masa depan, catatan wajib bagi kesalahan generik.
- Rangkaian putus semasa simpan: data borang dikekalkan dan mesej "Tidak berjaya disimpan, cuba lagi". Draf borang disimpan dalam sessionStorage.
- Gambar gagal: rekod kekal, tawar Cuba lagi. Drive tidak bersambung: mesej "Gambar tidak dapat disimpan buat masa ini, hubungi Admin" dan rekod tetap boleh disimpan tanpa gambar.
- Pelajar tidak aktif atau keluar tidak dipaparkan dalam carian.

**S-05 Butiran Rekod**: rekod dipadam tidak boleh dibuka oleh R-02 atau lebih rendah (tidak dijumpai); hanya S-15 untuk Admin.

**S-06, S-07, S-08**
- Empty: "Tiada rekod bagi tempoh ini".
- Tempoh minggu: Isnin hingga Ahad. Sesi lama dipaparkan dalam pilihan sesi.
- Mobile: jadual boleh skrol dalam bekas sendiri, bukan skrol halaman; carta bar menyusut ikut lebar.

**S-10 Import**: pratonton 20 baris pertama, ralat baris dipaparkan dengan nombor baris, import dalam kelompok 100 baris dengan bar kemajuan. Import boleh diulang tanpa pendua.

**S-14**: kad status Drive (Bersambung dengan emel akaun, atau Tidak bersambung dengan butang Sambung); butang Backup memaparkan kemajuan.

**Tiada kebenaran (semua skrin)**: skrin "Anda tiada kebenaran untuk halaman ini" dan pautan kembali ke S-02. Sesi tamat: kembali ke S-01 dengan mesej "Sesi tamat, sila log masuk semula" dan halaman asal diingat.

## 7. Notifikasi & Automasi
- Tiada emel atau WhatsApp dalam versi ini.
- Toast dalam aplikasi untuk simpan berjaya, ralat dan gambar gagal.
- Automasi: jumlah mata dikira auto semasa simpan; sesi login tamat dibersihkan auto; Admin boleh jadualkan peringatan backup bulanan pada kalendar sendiri (di luar sistem).
