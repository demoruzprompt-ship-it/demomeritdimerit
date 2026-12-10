# DBD: Student Merit Demerit Management System (Unit Asrama MRSM Parit)
Tarikh: 09/12/2026 | Versi: 1.0

## 1. Overview
Rasa keseluruhan: rasmi, bersih dan tenang, sesuai untuk sistem pengurusan sekolah berasrama. Mobile-first sebab warden key-in dari telefon di asrama. Kandungan padat tetapi mudah dibaca. Merit menggunakan hijau dan demerit menggunakan merah supaya pengguna tahu jenis rekod dalam sekelip mata, tetapi maklumat tidak bergantung pada warna sahaja (ada label teks dan ikon).

## 2. Brand Identity
- Nama: STUDENT MERIT DEMERIT MANAGEMENT SYSTEM, Unit Asrama MRSM Parit. Nama pendek di header mobile: "Merit Demerit MRSM Parit".
- Logo: belum ada. Pemegang tempat teks "MRSM PARIT" dengan ikon topi graduasi (seperti dalam screenshot rujukan) sehingga logo rasmi dibekalkan.
- Nada: formal, tegas tetapi tidak menghukum. Bahasa Melayu pada semua label; istilah teknikal minimum.
- Pengguna sasaran: warden dan guru (mungkin tidak mahir IT), digunakan di telefon sambil berdiri, di pejabat pada desktop.
- Cadangan (belum diluluskan): palet navy diambil daripada screenshot rujukan.

## 3. Color Palette
| Peranan | Nama | Hex | Guna untuk |
|---------|------|-----|-----------|
| Primary | Navy MRSM | #16365C | header, butang utama, pautan menu aktif |
| Primary tinggi | Navy cerah | #25517A | kad ringkasan pada header, hover butang utama |
| Secondary | Biru aksen | #2563A6 | pautan, fokus input, carta analisis |
| Background | Kelabu muda | #F4F6FA | latar halaman |
| Surface | Putih | #FFFFFF | kad, jadual, borang |
| Border | Kelabu sempadan | #D5DBE6 | garis jadual dan input |
| Text | Arang | #1F2937 | teks utama |
| Text sekunder | Kelabu teks | #4B5563 | label, caption |
| Merit | Hijau | #1E7B4F | tab dan lencana merit, butang Simpan Merit |
| Demerit | Merah | #B3261E | tab dan lencana demerit, butang Padam |
| Warning | Ambar | #8A5A00 | amaran (contoh Drive tidak bersambung) pada latar #FFF4D6 |
| Success | Hijau | #1E7B4F | toast berjaya |
| Danger | Merah | #B3261E | ralat dan padam |

Kontras teks (disemak sebelum penghantaran, sasaran 4.5:1 atau lebih): putih atas #16365C, putih atas #1E7B4F, putih atas #B3261E, #1F2937 atas #F4F6FA dan #FFFFFF, #4B5563 atas #FFFFFF, #8A5A00 atas #FFF4D6.

## 4. Typography
- Font: system font stack, tanpa muat turun font: `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`. Sebab: laju, tiada kebergantungan luar, berfungsi offline.
- Saiz: H1 24px/700 (mobile 20px), H2 20px/600, H3 16px/600, body 16px/400 (minimum 16px pada input supaya iOS tidak zoom), caption 13px/400.
- Angka jadual dan jumlah mata: `font-variant-numeric: tabular-nums`.

## 5. Spacing & Layout
- Skala jarak: 4, 8, 12, 16, 24, 32px.
- Lebar kandungan maksimum: 1200px desktop; borang maksimum 720px.
- Breakpoint: mobile sehingga 640px (bar tab bawah, kad bertindan), tablet 641 hingga 1024px, desktop lebih 1024px (sidebar kiri 240px, jadual penuh).
- Sasaran sentuh minimum 44 x 44px. Tiada skrol mendatar pada halaman pada lebar 390px; jadual lebar skrol di dalam bekas sendiri.
- Radius: 12px kad, 8px butang dan input. Bayang halus untuk kad (0 1px 3px rgba(0,0,0,.08)).

## 6. UI Components
- **Header**: gradien navy (#16365C ke #25517A), nama sistem, ikon pengguna dan log keluar. Pada halaman utama, kad ringkasan (2 kad: Jumlah demerit bulan ini, Pelajar direkodkan) di dalam header seperti rujukan.
- **Tab Merit dan Demerit**: dua tab besar di bawah header; tab aktif ada garis bawah tebal 3px berwarna merit atau demerit dan label teks.
- **Butang**: Primary (navy, teks putih), Secondary (garis navy, latar putih), Merit (hijau), Danger (merah), Disabled (kelabu #E5E7EB, teks #6B7280). Tinggi 44px. Butang aksi utama (+ Rekod Baharu) sebagai butang terapung di bawah kanan pada mobile.
- **Input dan borang**: label di atas input, ralat di bawah input berwarna merah dengan ikon, medan wajib bertanda `*`. Dropdown pilih pelajar ialah combobox boleh dicari; pilih kesalahan menggunakan senarai kotak semak yang boleh dicari dengan lencana mata di kanan dan jumlah di bawah.
- **Jadual**: header kelabu muda, baris berselang-seli halus, hover baris, carian di atas, "Muat lagi" untuk 25 baris seterusnya; pada mobile bertukar menjadi kad.
- **Kad rekod (mobile)**: nama pelajar (tebal), tingkatan dan homeroom, tarikh, lencana mata (hijau atau merah), ikon gambar jika ada, nama pelapor.
- **Lencana kategori kesalahan**: Ringan (kelabu), Sederhana (ambar), Berat (jingga tua), Amat Berat (merah), semua dengan label teks.
- **Carta bar (analisis)**: bar mendatar SVG, label di kiri, nilai di hujung bar, warna biru aksen; bar teratas ditandakan tebal. Tiada pustaka carta luar.
- **Modal pengesahan**: tajuk jelas, penerangan akibat, butang Batal dan butang tindakan (Padam berwarna merah).
- **Toast**: kanan atas (desktop), bawah (mobile), hilang selepas 4 saat, ralat kekal sehingga ditutup.
- **Navigasi**: sidebar desktop, bar tab bawah pada mobile (Utama, Analisis, Pelajar, Menu); item aktif berwarna navy dengan label.
- **Galeri gambar**: thumbnail petak, ketuk untuk buka besar dalam modal, muat malas (lazy).
- **Keadaan kosong dan loading**: ilustrasi ikon ringkas dengan satu ayat; skeleton kad semasa memuat.
- **Cetak**: stylesheet cetak menyembunyikan menu dan butang, latar putih, header jadual berulang pada setiap muka.
- **PWA**: warna tema #16365C, ikon 192 dan 512 (termasuk maskable) dengan teks "MP" pada latar navy sehingga logo rasmi ada, skrin pemuat ringkas.

## 7. Ikon & Imej
- Ikon SVG sebaris yang ringkas (garis 1.75px): rekod, pelajar, analisis, senarai, jam, kamera, padam, edit, muat turun, cetak. Tiada pustaka ikon luar.
- Imej: hanya gambar bukti yang dimuat naik pengguna. Tiada gambar hiasan.
- Mod gelap tidak dalam skop.

## 8. Rujukan
Dua screenshot ChatGPT dalam Excel draf (dashboard "MRSM PARIT / STUDENT DEMERIT SYSTEM" dan "MERIT & DEMERIT / SISTEM PENGURUSAN PELAJAR"). Diambil: header navy dengan dua kad ringkasan, ikon topi graduasi, kad menu bernombor dengan ikon, label "Dashboard Pengurusan Disiplin". Tidak diambil: angka contoh (1,250 rekod, 85 pelajar) dan menu "Data Guru" (tidak dalam skop; pengguna staf diurus di S-13). Rujukan dipermudah supaya dua tab Merit dan Demerit menjadi pusat halaman utama seperti dalam idea asal.
