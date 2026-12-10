# BSD: Student Merit Demerit Management System (Unit Asrama MRSM Parit)
Tarikh: 09/12/2026 | Versi: 1.0

## 1. Overview
Pangkalan data: **Cloudflare D1 (SQLite)**. Sebab: analisis memerlukan kiraan, kumpulan dan tapis (kesalahan terbanyak, jumlah per homeroom, jumlah per pelajar) yang sesuai dengan SQL dan index; D1 percuma, laju di edge, dan boleh dieksport. D1 tiada Row Level Security, jadi semua kawalan akses dibuat dalam Worker (seksyen 4). Fail gambar tidak disimpan dalam D1; hanya `drive_file_id` disimpan (seksyen 5).

Nota skop: F-23 (offline berbaris), F-24 (key-in kumpulan) dan F-25 (surat amaran dan ambang) ialah add-on dan belum mempunyai jadual. Jika dikuotkan, jadual tambahan ditambah sebagai langkah skema baharu.

Konvensyen: nama table dan medan dalam Bahasa Melayu huruf kecil dengan garis bawah. Table induk guna `INTEGER PRIMARY KEY AUTOINCREMENT`; table rekod guna `id TEXT` (UUID dijana aplikasi supaya satu rekod dan item-itemnya boleh disimpan dalam satu `batch` atomik). Semua tarikh `tarikh` ialah teks `YYYY-MM-DD` (waktu Malaysia); cap masa `*_pada` ialah ISO 8601 UTC.

## 2. Data Model
```mermaid
erDiagram
  sesi_akademik ||--o{ homeroom : "ada"
  sesi_akademik ||--o{ penempatan : "ada"
  pelajar ||--o{ penempatan : "ditempatkan"
  homeroom ||--o{ penempatan : "mengandungi"
  pelajar ||--o{ rekod_demerit : "melakukan"
  pelajar ||--o{ rekod_merit : "menerima"
  sesi_akademik ||--o{ rekod_demerit : "dalam"
  sesi_akademik ||--o{ rekod_merit : "dalam"
  rekod_demerit ||--|{ rekod_demerit_item : "mengandungi"
  jenis_kesalahan ||--o{ rekod_demerit_item : "jenis"
  jenis_merit ||--o{ rekod_merit : "tahap"
  rekod_demerit ||--o{ gambar : "bukti"
  rekod_merit ||--o{ gambar : "bukti"
  pengguna ||--o{ sesi_login : "mempunyai"
  pengguna ||--o{ rekod_demerit : "dikeyin_oleh"
  pengguna ||--o{ rekod_merit : "dikeyin_oleh"
  pengguna ||--o{ log_audit : "melakukan"
```

Relationship penting:
- Seorang `pelajar` mempunyai satu `penempatan` bagi setiap `sesi_akademik` (tingkatan, homeroom, kelas). Pelajar kekal sama merentas tahun (ID dan No Maktab sama), jadi sejarah rekod kekal selepas naik tingkatan.
- `homeroom` milik satu sesi dan satu tingkatan, supaya nama homeroom yang bertukar setiap tahun tidak mengganggu rekod lama.
- Homeroom dan kelas ialah dua medan bebas pada `penempatan` (Ting 4 sampel menunjukkan homeroom merentas kelas).
- Rekod menyimpan salinan (snapshot) tingkatan, homeroom dan kelas pada masa key-in, serta nama dan mata kesalahan, supaya analisis tidak berubah bila pelajar bertukar homeroom atau Admin mengubah mata.

## 3. Jadual / Sheet

### `sesi_akademik` (Feature: F-14, F-03, F-09, F-10, F-11)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| id | integer | ya | ya | auto | Primary key |
| nama | text | ya | ya | - | Contoh `2027`; 1 hingga 30 aksara |
| tarikh_mula | text | tidak | tidak | null | `YYYY-MM-DD` |
| tarikh_tamat | text | tidak | tidak | null | `YYYY-MM-DD`, tidak kurang daripada tarikh_mula |
| status | text | ya | tidak | `RANCANG` | `RANCANG`, `AKTIF`, `TUTUP` |
| dicipta_pada | text | ya | tidak | now | ISO UTC |

Index: unik separa `CREATE UNIQUE INDEX ux_sesi_aktif ON sesi_akademik(status) WHERE status = 'AKTIF'` (hanya satu sesi aktif). Peraturan: sesi `TUTUP` baca sahaja; rekod baharu sentiasa masuk sesi `AKTIF`.

### `pengguna` (Feature: F-01, F-02)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| id | integer | ya | ya | auto | Primary key |
| emel | text | ya | ya | - | Huruf kecil, format emel, maksimum 120 |
| nama | text | ya | tidak | - | 1 hingga 80 aksara (dipaparkan sebagai pelapor lalai) |
| role | text | ya | tidak | `PEMERHATI` | `ADMIN` (R-01), `KEYIN_PADAM` (R-02), `KEYIN` (R-03), `PEMERHATI` (R-04) |
| aktif | integer | ya | tidak | 1 | 0 = disekat; semua sesi dipadam bila ditukar kepada 0 |
| hari_sesi | integer | tidak | tidak | null | Tempoh sesi khas (hari); kosong = tetapan lalai (7) |
| dicipta_pada | text | ya | tidak | now | ISO UTC |
| dicipta_oleh | integer | tidak | tidak | null | rujuk `pengguna.id` |
| log_masuk_terakhir | text | tidak | tidak | null | ISO UTC |

Peraturan: Admin tidak boleh menyahaktifkan atau menurunkan role dirinya sendiri jika dia Admin aktif terakhir. Emel dalam `ADMIN_EMELS` dicipta sebagai `ADMIN` pada log masuk pertama.

### `sesi_login` (Feature: F-01)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| token_hash | text | ya | ya | - | SHA-256 token sesi (token asal hanya dalam kuki). Primary key |
| pengguna_id | integer | ya | tidak | - | rujuk `pengguna.id` |
| dicipta_pada | text | ya | tidak | now | ISO UTC |
| tamat_pada | text | ya | tidak | - | ISO UTC |

Index: `(pengguna_id)`, `(tamat_pada)`. Baris tamat dibersihkan secara berkala.

### `pelajar` (Feature: F-12, F-13, F-09, F-22)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| id | integer | ya | ya | auto | Primary key |
| no_maktab | text | ya | ya | - | Contoh `AR000001`. Huruf besar, trim, 3 hingga 20 aksara. Kunci padanan import |
| nama | text | ya | tidak | - | 1 hingga 120 aksara |
| status | text | ya | tidak | `AKTIF` | `AKTIF`, `KELUAR`, `TAMAT` |
| tarikh_keluar | text | tidak | tidak | null | `YYYY-MM-DD` (wajib jika KELUAR atau TAMAT) |
| sebab_keluar | text | tidak | tidak | null | Maksimum 200 aksara |
| dicipta_pada | text | ya | tidak | now | ISO UTC |
| dikemas_pada | text | ya | tidak | now | ISO UTC |

Tiada medan IC, alamat, telefon atau maklumat ibu bapa (sengaja). Format No Maktab tidak dikunci kerana sampel ada awalan berbeza (AR, KL, NK, KP).

### `homeroom` (Feature: F-12, F-13, F-11)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| id | integer | ya | ya | auto | Primary key |
| sesi_id | integer | ya | tidak | - | rujuk `sesi_akademik.id` |
| tingkatan | integer | ya | tidak | - | 1 hingga 5 |
| nama | text | ya | tidak | - | Contoh `CG CONTOH`, 1 hingga 60 aksara |
| aktif | integer | ya | tidak | 1 | 0 = tidak dipaparkan dalam borang baharu |

Unik: `(sesi_id, tingkatan, nama)`. Index: `(sesi_id, tingkatan)`.

### `penempatan` (Feature: F-12, F-13, F-14, F-04)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| id | integer | ya | ya | auto | Primary key |
| pelajar_id | integer | ya | tidak | - | rujuk `pelajar.id` |
| sesi_id | integer | ya | tidak | - | rujuk `sesi_akademik.id` |
| tingkatan | integer | ya | tidak | - | 1 hingga 5 |
| homeroom_id | integer | tidak | tidak | null | rujuk `homeroom.id`; null = belum ditetapkan (selepas naik tingkatan). Tingkatan homeroom mesti sama dengan `tingkatan` |
| kelas | text | tidak | tidak | null | Contoh `1` hingga `7`, maksimum 20 aksara |
| dicipta_pada | text | ya | tidak | now | ISO UTC |
| dikemas_pada | text | ya | tidak | now | ISO UTC |

Unik: `(pelajar_id, sesi_id)`. Index: `(sesi_id, tingkatan)`, `(sesi_id, homeroom_id)`.

### `jenis_kesalahan` (Feature: F-15, F-05, F-10)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| id | integer | ya | ya | auto | Primary key |
| kod | text | ya | ya | - | `K01`, `K02`, ... untuk seed; Admin tambah kod baharu auto (`K28`, ...) |
| nama | text | ya | tidak | - | 1 hingga 120 aksara |
| kategori | text | ya | tidak | - | `RINGAN`, `SEDERHANA`, `BERAT`, `AMAT BERAT` |
| mata | integer | ya | tidak | - | Integer 1 hingga 500 |
| wajib_catatan | integer | ya | tidak | 0 | 1 = catatan wajib bila dipilih |
| aktif | integer | ya | tidak | 1 | 0 = tidak muncul dalam borang baharu; rekod lama kekal |
| susunan | integer | ya | tidak | 0 | Susunan paparan |

### `jenis_merit` (Feature: F-15, F-06)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| id | integer | ya | ya | auto | Primary key |
| nama | text | ya | ya | - | Contoh `RINGAN`, `SEDERHANA` |
| mata | integer | ya | tidak | - | Integer 1 hingga 500 |
| aktif | integer | ya | tidak | 1 | 0 = tidak muncul dalam borang baharu |
| susunan | integer | ya | tidak | 0 | Susunan paparan |

### `rekod_demerit` (Feature: F-05, F-08, F-09, F-10, F-11, F-03)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| id | text | ya | ya | UUID | Primary key |
| pelajar_id | integer | ya | tidak | - | rujuk `pelajar.id`; pelajar mesti `AKTIF` dan ada penempatan dalam sesi aktif |
| sesi_id | integer | ya | tidak | sesi aktif | rujuk `sesi_akademik.id` |
| tingkatan | integer | ya | tidak | auto | Snapshot daripada `penempatan` |
| homeroom_id | integer | tidak | tidak | auto | Snapshot |
| kelas | text | tidak | tidak | auto | Snapshot |
| tarikh | text | ya | tidak | hari ini | `YYYY-MM-DD`, tidak boleh masa depan |
| catatan | text | tidak | tidak | null | Maksimum 500 aksara; wajib jika ada item `wajib_catatan = 1` |
| pelapor_nama | text | ya | tidak | nama pengguna | Boleh ditukar semasa key-in; 1 hingga 80 aksara |
| dikeyin_oleh | integer | ya | tidak | pengguna semasa | rujuk `pengguna.id`; tidak boleh diubah |
| jumlah_mata | integer | ya | tidak | auto | Jumlah `mata_snap` item; dikira server |
| dicipta_pada | text | ya | tidak | now | ISO UTC |
| dikemas_pada | text | ya | tidak | now | ISO UTC |
| dikemas_oleh | integer | tidak | tidak | null | rujuk `pengguna.id` |
| dipadam_pada | text | tidak | tidak | null | Soft delete (ISO UTC) |
| dipadam_oleh | integer | tidak | tidak | null | rujuk `pengguna.id` |

Index: `(sesi_id, tarikh)`, `(pelajar_id, sesi_id)`, `(homeroom_id, tarikh)`, `(tingkatan, tarikh)`, `(dipadam_pada)`.

### `rekod_demerit_item` (Feature: F-05, F-10)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| id | integer | ya | ya | auto | Primary key |
| rekod_id | text | ya | tidak | - | rujuk `rekod_demerit.id` |
| jenis_kesalahan_id | integer | ya | tidak | - | rujuk `jenis_kesalahan.id` (mesti aktif pada masa key-in) |
| nama_snap | text | ya | tidak | auto | Salinan nama kesalahan |
| kategori_snap | text | ya | tidak | auto | Salinan kategori |
| mata_snap | integer | ya | tidak | auto | Salinan mata semasa key-in |

Unik: `(rekod_id, jenis_kesalahan_id)` (satu jenis tidak boleh dipilih dua kali dalam satu rekod). Index: `(jenis_kesalahan_id)`. Had 1 hingga 10 item setiap rekod.

### `rekod_merit` (Feature: F-06, F-08, F-09, F-11, F-03)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| id | text | ya | ya | UUID | Primary key |
| pelajar_id | integer | ya | tidak | - | rujuk `pelajar.id` |
| sesi_id | integer | ya | tidak | sesi aktif | rujuk `sesi_akademik.id` |
| tingkatan | integer | ya | tidak | auto | Snapshot |
| homeroom_id | integer | tidak | tidak | auto | Snapshot |
| kelas | text | tidak | tidak | auto | Snapshot |
| tarikh | text | ya | tidak | hari ini | `YYYY-MM-DD`, tidak boleh masa depan |
| aktiviti | text | ya | tidak | - | 1 hingga 200 aksara |
| jenis_merit_id | integer | ya | tidak | - | rujuk `jenis_merit.id` |
| tahap_snap | text | ya | tidak | auto | Salinan nama tahap |
| jumlah_mata | integer | ya | tidak | auto | Salinan mata tahap semasa key-in |
| catatan | text | tidak | tidak | null | Maksimum 500 aksara |
| pelapor_nama | text | ya | tidak | nama pengguna | 1 hingga 80 aksara |
| dikeyin_oleh | integer | ya | tidak | pengguna semasa | rujuk `pengguna.id` |
| dicipta_pada | text | ya | tidak | now | ISO UTC |
| dikemas_pada | text | ya | tidak | now | ISO UTC |
| dikemas_oleh | integer | tidak | tidak | null | rujuk `pengguna.id` |
| dipadam_pada | text | tidak | tidak | null | Soft delete |
| dipadam_oleh | integer | tidak | tidak | null | rujuk `pengguna.id` |

Index: `(sesi_id, tarikh)`, `(pelajar_id, sesi_id)`, `(homeroom_id, tarikh)`, `(tingkatan, tarikh)`.

### `gambar` (Feature: F-07)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| id | text | ya | ya | UUID | Primary key (digunakan dalam `/api/gambar/:id`) |
| demerit_id | text | tidak | tidak | null | rujuk `rekod_demerit.id` |
| merit_id | text | tidak | tidak | null | rujuk `rekod_merit.id` |
| drive_file_id | text | ya | ya | - | ID fail dalam Drive. Pautan Drive tidak disimpan atau didedahkan |
| mime | text | ya | tidak | - | `image/jpeg`, `image/png` atau `image/webp` |
| saiz | integer | ya | tidak | - | Bait, maksimum 1,572,864 (1.5 MB) |
| dimuat_oleh | integer | ya | tidak | pengguna semasa | rujuk `pengguna.id` |
| dicipta_pada | text | ya | tidak | now | ISO UTC |
| dipadam_pada | text | tidak | tidak | null | Soft delete |

Peraturan: tepat satu daripada `demerit_id` atau `merit_id` ada nilai (`CHECK`). Maksimum 3 gambar aktif setiap rekod. Index: `(demerit_id)`, `(merit_id)`.

### `tetapan` (Feature: F-20, F-21, F-22, F-14)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| kunci | text | ya | ya | - | Primary key |
| nilai | text | tidak | tidak | null | Nilai (rahsia disulitkan) |
| dikemas_pada | text | ya | tidak | now | ISO UTC |

Kunci yang digunakan: `skema_versi`, `nama_sistem`, `emel_hubungan`, `hari_sesi_lalai` (7), `tempoh_simpan_bulan` (12), `drive_refresh_token_enc` (disulitkan AES-GCM), `drive_emel`, `drive_folder_id`, `drive_folder_sesi_<sesi_id>`, `drive_folder_backup`, `drive_terakhir_ok`.

### `log_audit` (Feature: F-19)
| Field | Jenis | Wajib | Unik | Default | Penerangan / Validasi |
|-------|-------|-------|------|---------|-----------------------|
| id | integer | ya | ya | auto | Primary key |
| masa | text | ya | tidak | now | ISO UTC |
| pengguna_id | integer | tidak | tidak | null | rujuk `pengguna.id` (null untuk log masuk gagal) |
| pengguna_emel | text | tidak | tidak | null | Salinan emel |
| tindakan | text | ya | tidak | - | Contoh `LOG_MASUK`, `LOG_MASUK_DITOLAK`, `REKOD_CIPTA`, `REKOD_EDIT`, `REKOD_PADAM`, `REKOD_PULIH`, `PENGGUNA_UBAH`, `IMPORT`, `SESI_NAIK_TINGKATAN`, `SESI_AKTIF`, `DRIVE_SAMBUNG`, `EXPORT`, `BACKUP`, `PADAM_KEKAL` |
| sasaran_jenis | text | tidak | tidak | null | Contoh `rekod_demerit`, `pengguna` |
| sasaran_id | text | tidak | tidak | null | ID sasaran |
| butiran | text | tidak | tidak | null | JSON ringkas, maksimum 1,000 aksara. Tiada token atau kandungan gambar; tiada nama pelajar penuh |

Index: `(masa)`, `(pengguna_id, masa)`, `(tindakan, masa)`. Retention 24 bulan.

### `kaunter_had` (Feature: F-01, F-07) dan `oauth_state` (Feature: F-20)
`kaunter_had`: `kunci` text, `tetingkap` integer (bucket 10 minit), `bilangan` integer; primary key `(kunci, tetingkap)`; digunakan untuk had percubaan `/auth/*` dan had upload gambar per pengguna.
`oauth_state`: `state_hash` text primary key, `pengguna_id` integer, `tamat_pada` text (5 minit); mencegah CSRF pada sambungan Drive.

### Pemetaan Feature ke Jadual
| Feature | Jadual |
|---------|--------|
| F-01 | `pengguna`, `sesi_login`, `kaunter_had` |
| F-02 | `pengguna`, `sesi_login` |
| F-03 | `rekod_demerit`, `rekod_merit`, `penempatan`, `sesi_akademik` |
| F-04 | `pelajar`, `penempatan`, `homeroom` |
| F-05 | `rekod_demerit`, `rekod_demerit_item`, `jenis_kesalahan` |
| F-06 | `rekod_merit`, `jenis_merit` |
| F-07 | `gambar`, `tetapan`, `kaunter_had` |
| F-08 | `rekod_demerit`, `rekod_merit`, `gambar`, `log_audit` |
| F-09 | `pelajar`, `penempatan`, `rekod_demerit`, `rekod_merit` |
| F-10 | `rekod_demerit`, `rekod_demerit_item`, `jenis_kesalahan` |
| F-11 | `homeroom`, `penempatan`, `rekod_demerit`, `rekod_merit` |
| F-12 | `pelajar`, `penempatan`, `homeroom` |
| F-13 | `pelajar`, `penempatan`, `homeroom` |
| F-14 | `sesi_akademik`, `penempatan`, `pelajar` |
| F-15 | `jenis_kesalahan`, `jenis_merit` |
| F-16 | Tiada jadual (kandungan statik) |
| F-17 | Tiada jadual baharu (export daripada jadual sedia ada) |
| F-18 | Tiada jadual (fail PWA statik) |
| F-19 | `log_audit` |
| F-20 | `tetapan`, `oauth_state` |
| F-21 | Semua jadual (export), `tetapan` |
| F-22 | `tetapan`, `pelajar` dan semua jadual rekod (padam kekal) |

### Pertanyaan utama
Kesalahan terbanyak (F-10):
```sql
SELECT j.id, j.nama, j.kategori,
       COUNT(*) AS bilangan, SUM(i.mata_snap) AS jumlah_mata,
       COUNT(DISTINCT r.pelajar_id) AS bil_pelajar
FROM rekod_demerit_item i
JOIN rekod_demerit r   ON r.id = i.rekod_id
JOIN jenis_kesalahan j ON j.id = i.jenis_kesalahan_id
WHERE r.sesi_id = ?1 AND r.tarikh BETWEEN ?2 AND ?3
  AND r.dipadam_pada IS NULL
  AND (?4 IS NULL OR r.tingkatan = ?4)
GROUP BY j.id, j.nama, j.kategori
ORDER BY bilangan DESC, jumlah_mata DESC;
```
Ringkasan homeroom (F-11):
```sql
SELECT h.id, h.tingkatan, h.nama,
  (SELECT COUNT(*) FROM penempatan p WHERE p.homeroom_id = h.id AND p.sesi_id = ?1) AS bil_pelajar,
  COALESCE((SELECT SUM(d.jumlah_mata) FROM rekod_demerit d
            WHERE d.homeroom_id = h.id AND d.sesi_id = ?1
              AND d.tarikh BETWEEN ?2 AND ?3 AND d.dipadam_pada IS NULL), 0) AS demerit,
  COALESCE((SELECT SUM(m.jumlah_mata) FROM rekod_merit m
            WHERE m.homeroom_id = h.id AND m.sesi_id = ?1
              AND m.tarikh BETWEEN ?2 AND ?3 AND m.dipadam_pada IS NULL), 0) AS merit
FROM homeroom h
WHERE h.sesi_id = ?1 AND (?4 IS NULL OR h.tingkatan = ?4)
ORDER BY h.tingkatan, h.nama;
```
Jumlah satu pelajar (F-09): `SELECT COALESCE(SUM(jumlah_mata),0) FROM rekod_demerit WHERE pelajar_id = ? AND sesi_id = ? AND dipadam_pada IS NULL` (dan yang sama untuk `rekod_merit`; tanpa `sesi_id` untuk sepanjang pengajian).

Peraturan kiraan: rekod dengan `dipadam_pada` tidak dikira dalam mana-mana jumlah. Minggu dikira di aplikasi (Isnin hingga Ahad) dan dihantar sebagai `tarikh` mula dan akhir.

## 4. Access Control
D1 tiada RLS. Semua semakan dibuat dalam Worker melalui `perlu(sesi, [role])` yang membaca role semasa daripada `pengguna` (aktif = 1) pada setiap request. Setiap laluan selain yang ditanda "awam" memerlukan kuki sesi yang sah.

Akses ke jadual (apa yang boleh dibuat melalui API):
| Jadual | R-01 Admin | R-02 Key-in dan Padam | R-03 Key-in | R-04 View |
|--------|-----------|-----------------------|-------------|-----------|
| pengguna, sesi_login | CRUD | - (hanya profil sendiri) | - (profil sendiri) | - (profil sendiri) |
| pelajar, penempatan, homeroom | CRUD | R (roster dan profil) | R | R |
| sesi_akademik | CRUD | R | R | R |
| jenis_kesalahan, jenis_merit | CRUD | R | R | R |
| rekod_demerit, rekod_demerit_item, rekod_merit | CRUD, pulih | CRU, soft delete | C (dan lihat) | R |
| gambar | CRUD | CRU, padam | C (pada rekod sendiri), R | R |
| tetapan | CRUD | - | - | - |
| log_audit | R | - | - | - |
| kaunter_had, oauth_state | dalaman | dalaman | dalaman | dalaman |

Laluan API dan role (kolum: R-01 / R-02 / R-03 / R-04):
| Laluan | Fungsi | R-01 | R-02 | R-03 | R-04 |
|--------|--------|:---:|:---:|:---:|:---:|
| `GET /api/konfig` | Nama sistem, Client ID (awam) | awam | awam | awam | awam |
| `GET /privasi` | Halaman privasi (awam) | awam | awam | awam | awam |
| `POST /auth/google` | Log masuk (awam, tertakluk had percubaan) | awam | awam | awam | awam |
| `POST /auth/keluar`, `POST /auth/keluar-semua` | Log keluar | ya | ya | ya | ya |
| `GET /api/saya` | Profil dan role sendiri | ya | ya | ya | ya |
| `GET /api/pelajar/roster` | Roster sesi aktif untuk carian | ya | ya | ya | ya |
| `GET /api/pelajar/:id/profil` | Profil dan jumlah | ya | ya | ya | ya |
| `GET /api/homeroom`, `GET /api/sesi`, `GET /api/jenis-kesalahan`, `GET /api/jenis-merit` | Senarai rujukan (R-01 nampak yang tidak aktif juga) | ya | ya | ya | ya |
| `GET /api/ringkasan/utama`, `GET /api/analisis/kesalahan`, `GET /api/ringkasan/homeroom` | Kad ringkasan dan analisis | ya | ya | ya | ya |
| `GET /api/demerit`, `GET /api/merit`, `GET /api/demerit/:id`, `GET /api/merit/:id` | Senarai dan butiran rekod | ya | ya | ya | ya |
| `POST /api/demerit`, `POST /api/merit` | Cipta rekod | ya | ya | ya | tidak |
| `PUT /api/demerit/:id`, `PUT /api/merit/:id` | Edit rekod | ya | ya | tidak | tidak |
| `DELETE /api/demerit/:id`, `DELETE /api/merit/:id` | Soft delete | ya | ya | tidak | tidak |
| `POST /api/demerit/:id/pulih`, `POST /api/merit/:id/pulih` | Pulih rekod dipadam | ya | tidak | tidak | tidak |
| `POST /api/gambar` | Upload gambar (R-03 hanya pada rekod yang dia key-in) | ya | ya | terhad | tidak |
| `GET /api/gambar/:id` | Papar gambar melalui proksi | ya | ya | ya | ya |
| `DELETE /api/gambar/:id` | Padam gambar | ya | ya | tidak | tidak |
| `GET /api/export/rekod`, `/analisis`, `/homeroom` | Export CSV | ya | ya | ya | ya |
| `GET /api/export/penuh`, `GET /api/backup/jadual/:nama`, `POST /api/backup/drive` | Backup penuh | ya | tidak | tidak | tidak |
| `GET/POST/PUT /api/pelajar`, `POST /api/pelajar/:id/keluar`, `DELETE /api/pelajar/:id/kekal` | Urus pelajar dan padam kekal | ya | tidak | tidak | tidak |
| `PUT /api/penempatan/:id`, `POST/PUT /api/homeroom` | Tukar homeroom dan kelas | ya | tidak | tidak | tidak |
| `POST /api/import/pratonton`, `POST /api/import/jalan` | Import | ya | tidak | tidak | tidak |
| `POST /api/sesi`, `POST /api/sesi/:id/naik-tingkatan`, `POST /api/sesi/:id/aktifkan`, `GET /api/sesi/:id/tanpa-penempatan` | Urus sesi | ya | tidak | tidak | tidak |
| `POST/PUT /api/jenis-kesalahan`, `POST/PUT /api/jenis-merit` | Tetapan senarai | ya | tidak | tidak | tidak |
| `GET/POST/PUT /api/pengguna`, `POST /api/pengguna/:id/log-keluar` | Urus pengguna | ya | tidak | tidak | tidak |
| `GET /auth/drive/mula`, `GET /auth/drive/callback`, `GET /api/drive/status`, `POST /api/drive/putus` | Sambungan Drive | ya | tidak | tidak | tidak |
| `GET /api/audit`, `GET /api/dipadam`, `GET /api/setup/status` | Audit, rekod dipadam, semakan setup | ya | tidak | tidak | tidak |

Peraturan tambahan yang dikuatkuasakan di server:
1. Rekod baharu hanya untuk pelajar `AKTIF` dengan penempatan dalam sesi `AKTIF`.
2. Edit atau padam rekod daripada sesi `TUTUP` ditolak.
3. Tarikh masa depan ditolak (berdasarkan tarikh Asia/Kuala_Lumpur).
4. Mata, nama dan kategori kesalahan, dan jumlah mata ialah nilai server (nilai daripada client diabaikan).
5. Jenis kesalahan atau merit yang `aktif = 0` ditolak untuk rekod baharu.
6. Semua parameter ID divalidasi (format UUID atau integer); ID yang tidak wujud atau rekod dipadam memberi respons "tidak dijumpai" yang sama.
7. Semua tindakan tulis penting menambah baris `log_audit` dalam `batch` yang sama.
8. Pindah homeroom: `tingkatan` homeroom mesti sama dengan tingkatan penempatan.

## 5. Storan Fail
- Lokasi: Google Drive akaun yang disambungkan Admin (akaun guru pada produksi; akaun Dr. Ruz pada demo).
- Struktur: folder induk `MeritDemeritMRSMParit` (dicipta sistem dengan skop `drive.file`) berisi sub-folder `Gambar-<nama sesi>` dan `Backup`. Folder tidak dikongsi dengan sesiapa dan tiada pautan awam.
- Nama fail: `demerit_<id rekod>_<n>.jpg` atau `merit_<id rekod>_<n>.jpg`. Tidak mengandungi nama atau No Maktab.
- Had: dikecilkan di browser sebelum upload (sisi terpanjang maksimum 1280px, JPEG kualiti kira-kira 0.8); had pelayan 1.5 MB; format JPEG, PNG, WebP disahkan dengan magic bytes; maksimum 3 setiap rekod.
- Akses: hanya melalui `GET /api/gambar/:id` yang menyemak sesi. Respons `Cache-Control: private`. Service worker tidak menyimpan gambar.
- Padam: padam gambar atau rekod ialah soft delete. Fail dalam Drive dipadam hanya melalui padam kekal (F-22) atau bila gambar dipadam kekal oleh Admin.
- Modul storan (`simpan`, `baca`, `padam`) dibina sebagai antara muka supaya Drive boleh ditukar kepada R2 atau penyedia lain tanpa mengubah jadual `gambar` (medan `drive_file_id` menyimpan ID fail penyedia semasa).

## 6. Setup Function
Stack ini bukan Apps Script, jadi tiada `setupSystem()` yang dijalankan manual. Setara dengannya: **setup auto pada request pertama**, supaya orang bukan IT tidak perlu menjalankan SQL.
- `pastikanSkema(db)` (dalam `skema.js`) mencipta semua jadual dan index di atas jika belum wujud dan mencatat `skema_versi` dalam `tetapan`. Perubahan skema masa depan ditambah sebagai langkah baharu di hujung senarai langkah.
- Seed idempoten (`INSERT OR IGNORE` pada kunci unik, selamat dijalankan berulang tanpa memadam data):
  - 27 jenis kesalahan (seksyen 7 di bawah).
  - Jenis merit: `RINGAN` 20, `SEDERHANA` 40.
  - Tetapan lalai: `nama_sistem` = "Student Merit Demerit Management System (Unit Asrama MRSM Parit)", `hari_sesi_lalai` = 7, `tempoh_simpan_bulan` = 12.
  - Admin pertama: emel dalam `ADMIN_EMELS` dicipta sebagai `ADMIN` pada log masuk pertama.
- Skrin S-14 mempunyai kad **Semakan Setup**: versi skema, bilangan seed, kewujudan Admin, tetapan OAuth, status Drive, status backup terakhir. Ia hanya membaca dan tidak mengubah data.

Seed `jenis_kesalahan` (diambil terus daripada sheet LIST DEMERIT; kategori diterbitkan daripada mata: 20 RINGAN, 30 SEDERHANA, 50 BERAT, 100 AMAT BERAT; `wajib_catatan` = 1 untuk entri generik):
| kod | nama | kategori | mata | wajib_catatan |
|-----|------|----------|------|---------------|
| K01 | BERADA DI KAWASAN LARANGAN | RINGAN | 20 | 0 |
| K02 | JDM KESALAHAN AMAT BERAT | AMAT BERAT | 100 | 1 |
| K03 | JDM KESALAHAN BERAT | BERAT | 50 | 1 |
| K04 | JDM KESALAHAN SEDERHANA | SEDERHANA | 30 | 1 |
| K05 | KUKU PANJANG / WARNA / INAI / KUKU PALSU | RINGAN | 20 | 0 |
| K06 | LEWAT CLEAR ASRAMA | RINGAN | 20 | 0 |
| K07 | LEWAT KE KELAS / PREP | RINGAN | 20 | 0 |
| K08 | LEWAT KE SURAU | RINGAN | 20 | 0 |
| K09 | MEMAKAI AKSESORI (GELANG/CINCIN/RANTAI/DLL) | RINGAN | 20 | 0 |
| K10 | MEMAKAI ALAT SOLEK | RINGAN | 20 | 0 |
| K11 | MEMAKAI SELUAR FIT | RINGAN | 20 | 0 |
| K12 | MEMAKAI TUDUNG COTTON | RINGAN | 20 | 0 |
| K13 | MEMAKAI TUDUNG PENDEK | RINGAN | 20 | 0 |
| K14 | MEMBAWA BARANG LARANGAN | BERAT | 50 | 0 |
| K15 | MEMBAWA SMARTPHONE | BERAT | 50 | 0 |
| K16 | OUTING TANPA KEBENARAN | BERAT | 50 | 0 |
| K17 | PENYALAHGUNAAN PERANTI | BERAT | 50 | 0 |
| K18 | PONTENG AKTIVITI | RINGAN | 20 | 0 |
| K19 | RAMBUT PANJANG / TIDAK MENGIKUT STANDARD | RINGAN | 20 | 0 |
| K20 | TEMPAT TIDAK BERSIH / KOTOR | RINGAN | 20 | 0 |
| K21 | TIADA TAG LOCKER YANG LENGKAP | RINGAN | 20 | 0 |
| K22 | TIDAK MEMAKAI STOKIN | RINGAN | 20 | 0 |
| K23 | TIDAK MEMAKAI TUDUNG KELUAR DARI BILIK | RINGAN | 20 | 0 |
| K24 | TIDAK MEMATUHI ETIKA PEMAKAIAN | RINGAN | 20 | 0 |
| K25 | LAIN-LAIN KESALAHAN : RINGAN | RINGAN | 20 | 1 |
| K26 | LAIN-LAIN KESALAHAN : SEDERHANA | SEDERHANA | 30 | 1 |
| K27 | LAIN-LAIN KESALAHAN : BERAT | BERAT | 50 | 1 |

## 7. Migrasi Data Sedia Ada
Sumber: `MERIT_DEMERIT_SISTEM.xlsx` (sheet `TING 2`, `TING 3`, `TING 4`, `LIST DEMERIT`, `LIST MERIT`).

Pemetaan roster ke format import (CSV atau tampal dari Excel):
| Lajur Excel | Lajur import | Medan |
|-------------|--------------|-------|
| nama sheet (`TING 2`, `TING 3`, `TING 4`) | `tingkatan` (2, 3, 4) | `penempatan.tingkatan`, `homeroom.tingkatan` |
| NO MAKTAB | `no_maktab` | `pelajar.no_maktab` |
| NAMA | `nama` | `pelajar.nama` |
| HOMEROOM | `homeroom` | `homeroom.nama` |
| KELAS | `kelas` | `penempatan.kelas` |
| lajur nombor bersiri (kolum B) | dibuang | - |

Pembersihan: trim dan ruang berganda dijadikan satu, `no_maktab` huruf besar, baris kosong dibuang, `kelas` dijadikan teks. Padanan: ikut `no_maktab`. Pelajar baharu dicipta, pelajar sedia ada dikemas kini nama, homeroom dicipta jika belum ada untuk (sesi, tingkatan, nama), penempatan dicipta atau dikemas kini. Pelajar berstatus `KELUAR` atau `TAMAT` yang muncul dalam fail dilangkau dengan amaran (Admin aktifkan semula secara manual). No Maktab pendua dalam fail: baris pertama dipakai, baris selebihnya dilaporkan.

Data sampel: sistem akan melaporkan 465 baris (Ting 2: 170, Ting 3: 155, Ting 4: 140), 14 homeroom bagi setiap tingkatan, tiada No Maktab pendua. Fail `import-sample-pelajar.csv` (dijana daripada Excel) disediakan untuk demo. Selepas import, semak: jumlah setiap tingkatan sama dengan Excel, bilangan homeroom setiap tingkatan sama, dan carian 5 pelajar secara rawak muncul dengan homeroom dan kelas betul.

Senarai kesalahan dan merit: dimasukkan melalui seed (seksyen 6), bukan import. Senarai merit penuh daripada Unit Asrama ditambah melalui S-12.

Tiada import rekod merit atau demerit lama (di luar skop).

Selepas import, semak S-11 "Pelajar tanpa penempatan" untuk memastikan tiada pelajar aktif tertinggal.

## 8. Backup & Retention
- **Pemulihan titik masa**: D1 Time Travel, 7 hari pada pelan percuma.
- **Backup Admin (F-21)**: butang Export penuh (satu fail CSV bagi setiap jadual, tanpa pustaka tambahan) dan **Backup ke Drive** yang meletakkan fail CSV dalam `Backup/<YYYY-MM-DD>`. Dikendalikan oleh browser dengan mengambil data halaman demi halaman (2,000 baris sekali) supaya Worker tidak melebihi had CPU. Cadangan: sebulan sekali dan sebelum tukar sesi. Simpan 12 backup terkini.
- **Retention pelajar (F-22)**: selepas `tempoh_simpan_bulan` (lalai 12) sejak `tarikh_keluar`, pelajar `KELUAR` atau `TAMAT` layak dipadam kekal. Alat padam kekal menyenaraikan calon, meminta pengesahan menaip `PADAM`, memadam fail gambar dalam Drive (maksimum 40 fail setiap request kerana had subrequest), kemudian memadam `gambar`, `rekod_demerit_item`, `rekod_demerit`, `rekod_merit`, `penempatan` dan `pelajar` dalam satu `batch`. Audit hanya mencatat bilangan, bukan nama.
- **Log audit**: simpan 24 bulan. **`sesi_login` tamat dan `kaunter_had`**: dibersihkan berkala.
- **Rekod dipadam (soft delete)**: kekal untuk dipulihkan Admin; dipadam kekal hanya melalui F-22.
