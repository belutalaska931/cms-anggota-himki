# CMS Anggota HIMKI (`anggota.himki.id`)

**National Association Intelligence, Member Portal & 18 DPD Governance Hub** milik **Himpunan Industri Mebel dan Kerajinan Indonesia (HIMKI)**.

Platform web terpadu untuk manajemen database 18 butir anggota, penerbitan Kartu Tanda Anggota (KTA) Digital terverifikasi QR, tata kelola 18 DPD beserta pengingat Musda, portal layanan mandiri perusahaan anggota, helpdesk advokasi berjenjang 3 lapis, direktori **Youth HIMKI** dengan ekspor PDF A4 resmi, personalisasi tema tampilan, hingga backup & restore penuh database khusus Superadmin.

---

## Arsitektur & Teknologi

| Lapisan | Teknologi |
| --- | --- |
| **Frontend Core** | [React 18](https://react.dev/) + [TypeScript 5](https://www.typescriptlang.org/) + [Vite 5](https://vitejs.dev/) (`React.lazy` code-splitting) |
| **Styling & Theming** | [Tailwind CSS 3](https://tailwindcss.com/) + CSS Custom Properties (`--accent-primary`, `--accent-hover`, dll.) untuk 5 Tema Warna Aksen + Mode Terang / Gelap / Otomatis + [Lucide Icons](https://lucide.dev/) |
| **Backend & Database** | [Supabase](https://supabase.com/) (PostgreSQL, Auth, Row Level Security / RLS, Private & Public Storage, RPC, dan Edge Functions) |
| **Visualisasi & Peta** | [Recharts](https://recharts.org/) & [`@svg-maps/indonesia`](https://www.npmjs.com/package/@svg-maps/indonesia) |
| **Dokumen PDF & QR** | [`jspdf`](https://github.com/parallax/jsPDF) (Vector A4 PDF untuk direktori Youth & PDF A5 Landscape untuk KTA), `html2canvas`, & [`qrcode.react`](https://www.npmjs.com/package/qrcode.react) |
| **Performa & Cache** | `sessionStorage` 0ms cache per sesi pengguna dengan *background auto-revalidation* otomatis saat reload halaman (`F5`) |
| **Deployment** | [Vercel](https://vercel.com/) (SPA rewrite & security headers via `vercel.json`) |

---

## Fitur Lengkap

### 1. Executive Dashboard & Peta Klaster 18 DPD (`/dashboard`)
- **4 Kartu KPI Utama**: Total Anggota Terdaftar, Total Anggota Aktif, Komposisi UMKM & UKM, serta antrean Menunggu Verifikasi.
- **Peta Interaktif 18 DPD**: Mendukung **Tampilan Klaster Nasional** (Aceh–Sulawesi Tengah) dan **Zoom Pulau Jawa (11 DPD)** yang tersinkronisasi dengan grafik batang DPD, donat komposisi (*Skala Usaha*, *Badan Usaha*, *Orientasi Pasar Ekspor vs Lokal*), grafik partisipasi program nasional, dan tabel rincian eksportir beserta nilai ekspor (USD/tahun).
- **Skor Kelengkapan Data**: Menghitung rata-rata kelengkapan profil 18 butir anggota secara otomatis.

### 2. Database 18 Butir Anggota HIMKI (`/anggota`)
- **Formulir Multi-Tab (18 Butir Resmi + Program & Iuran)**:
  1. Profil & Legalitas Dasar (termasuk *Smart Auto-Format* nama perusahaan & kompresi logo otomatis).
  2. Alamat Kantor, Pabrik, & Showroom.
  3. Pimpinan (Owner/PIC), Omset Tahunan (IDR), Orientasi Pasar, Negara Tujuan & Nilai Ekspor (USD).
  4. Bidang Usaha (Furniture, Kerajinan, Pendukung), Produk, Bahan Baku, Kapasitas Produksi, & Tenaga Kerja.
  5. Dokumen Legalitas (unggah ke *private bucket* `himki-dokumen` via *Signed URL*), Sertifikasi (`FSC`, `BSCI`, `SNI`, `ISO`, `Fair Trade`, `COC`, `SVLK`), & Galeri Foto Produk terkompresi.
  6. Keaktifan Organisasi, Status Iuran Tahunan, & Log Partisipasi Program Nasional (*IFEX*, *TEI*, *HIMKI Academy*, *Furniture Bootcamp*, *Kurasi / PKE LPEI*, *Misi Dagang*).
- **Operasional Massal**: Ubah Beberapa Data Sekaligus (*Floating Bulk Edit*), Unggah Data Massal Excel/CSV (*Upsert* & mode *Reset Total 1 DPD* khusus Superadmin), Export CSV/Excel aman anti *CSV Formula Injection*, serta Export JSON sinkronisasi website `himki.id`.

### 3. KTA Digital QR & Proteksi Verifikasi Publik (`/verify/:lookupKey`)
- Penerbitan **KTA Digital PDF (A5 Landscape)** resolusi tinggi siap cetak dengan masa berlaku otomatis +4 tahun dan **QR Code permanen berbasis UUIDv4**.
- Halaman verifikasi publik (`/verify` & `/verify/:lookupKey`) memanfaatkan Supabase RPC dengan perlindungan **anti-enumerasi** agar keaslian keanggotaan dapat dicek mitra/buyer tanpa membocorkan kontak pribadi perusahaan.
- Penghapusan permanen anggota dikhususkan bagi `superadmin_dpp` guna menjaga validitas permanen QR Code KTA.

### 4. Tata Kelola 18 DPD & Alert Musda (`/dpd-governance`)
- **Health Score DPD Otomatis (0–100%)**: Bobot `40%` kelengkapan data anggota, `30%` kelengkapan profil SK kepengurusan, dan `30%` keaktifan organisasi (anggota aktif & aset showroom/program daerah).
- **Tracker Masa Bakti SK & Alert Musda**: Indikator warna otomatis (**Merah** `< 90 hari` / habis, **Kuning** `90–180 hari`, **Hijau** `> 180 hari`, **Abu-abu** belum diinput).
- **Kokpit Terisolasi Admin DPD (`Tata Kelola DPD Saya`)**: Admin DPD dapat memperbarui langsung profil SK, daftar aset showroom/sentra IKM, dan program pembinaan daerah wilayahnya sendiri.

### 5. Portal Mandiri Anggota (`/activate-member` & `/my-company`)
- Aktivasi mandiri akun perusahaan menggunakan kombinasi **Nomor KTA** + **Email Perusahaan** terdaftar.
- Perusahaan anggota dapat melengkapi profil 18 butir (5 tab), memantau skor kelengkapan data, mengunduh KTA Digital PDF, serta mengakses layanan Helpdesk — sementara kolom administratif resmi tetap terkunci (*read-only*).

### 6. Helpdesk & Aspirasi Eskalasi 3 Jenjang (`/helpdesk`)
- Alur penanganan berjenjang: **Anggota → DPD Wilayah → DPP Pusat** dengan nomor tiket otomatis (`HMK-YYYY-XXXX`).
- Mendukung pelacakan status waktu nyata (`Menunggu Respon DPD`, `Ditangani DPD`, `Dieskalasi ke DPP`, `Ditangani DPP`, `Selesai`), tingkat prioritas (`Normal` / `Mendesak`), tanggapan resmi DPD & DPP, serta lencana jumlah tiket aktif di sidebar.

### 7. Direktori Youth HIMKI & Export PDF A4 Resmi (`/youth`)
- **4 Kartu KPI & Grafik Distribusi per DPD**: Total Anggota Youth, Wilayah DPD Aktif, Pengusaha / Owner Muda, dan Generasi Penerus & Perintis, lengkap dengan grafik batang horizontal (`recharts`) interaktif untuk Pusat dan banner ringkasan wilayah untuk Admin DPD.
- **Kontak Cepat & Filter Instan**: Pencarian nama/usaha/afiliasi, filter DPD & 6 Kategori Peran, tombol klik langsung **WhatsApp** (`08...` → `wa.me/628...`) dan **Instagram** (`@username`).
- **Import CSV Massal, Export CSV, & Export PDF (A4 Portrait)**: Generator PDF vector native (`jspdf`) dengan logo HIMKI proporsional resolusi tinggi (render `<canvas>` anti distorsi), kop resmi HIMKI, pengurutan 2 tingkat (*DPD A→Z*, lalu *Nama A→Z*), header tabel berulang tiap halaman, *zebra striping*, *page-break* bersih, serta footer timestamp WIB dan penomoran halaman otomatis (`Halaman X dari Y`).

### 8. Pengaturan Tampilan, Tema Warna Aksen & Privacy Mode (`/profil`)
- **Mode Tampilan**: Pilihan kartu interaktif **Terang**, **Gelap**, dan **Otomatis (Ikuti Jam 18.00–05.59 / Sistem)** tersimpan di `localStorage`.
- **5 Tema Warna Aksen Global**: **Hijau HIMKI** (`#064E3B`, default), **Biru Korporat** (`#1E3A8A`), **Emas Kriya** (`#B45309`), **Teal Modern** (`#0F766E`), dan **Ungu Elegan** (`#4C1D95`) yang langsung diterapkan ke seluruh tombol utama, sidebar, border fokus, dan lencana.
- **Privacy Mode**: Menyamarkan email dan nomor telepon secara instan saat presentasi atau berbagi layar.

### 9. Full Backup & Restore Data (Khusus Superadmin)
- Tersedia pada tab **Backup & Restore** di `/profil` khusus peran Superadmin (`superadmin_dpp`).
- **Export Full Backup (JSON)**: Mengunduh arsip lengkap `HIMKI_Full_Backup_YYYY-MM-DD_HHmm.json` berisi metadata waktu ekspor dan seluruh baris dari 4 tabel utama (`dpd`, `anggota`, `youth_members`, `tiket_aspirasi`).
- **Import / Restore Aman**: Menampilkan pratinjau jumlah data per tabel dan mewajibkan **konfirmasi ganda** (centang persetujuan + ketik `RESTORE`) sebelum menjalankan *batch upsert* berurutan sesuai relasi *foreign key*.

### 10. Manajemen Admin DPD, Edge Function & Panduan Berbasis Peran (`/admin-dpd`, `/petunjuk`)
- Pembuatan akun pengurus baru secara aman melalui **Supabase Edge Function `create-admin-user`** (verifikasi token Superadmin + pembuatan user Auth & profil tanpa keluar dari sesi aktif), reset password via email, dan panel **Audit Log** 50 aktivitas terbaru.
- **RBAC 4 Peran**: `superadmin_dpp` (Superadmin IT), `admin_pusat` (Admin Sekretariat DPP), `admin_dpd` (Admin DPD Wilayah), dan `member` (Anggota HIMKI) dengan isolasi PostgreSQL RLS serta **Petunjuk Penggunaan** yang tersaring otomatis sesuai peran dan ditulis dengan bahasa non-teknis.

---

## Struktur Direktori

```text
src/
├── components/
│   ├── admin/        # Modal tambah user (Edge Function) & panel Audit Log
│   ├── dashboard/    # KPI Cards, Peta 18 DPD, Donat Komposisi, Partisipasi Program, Eksportir
│   ├── dpd/          # Kokpit DPD Saya & Modal Tata Kelola 18 DPD
│   ├── helpdesk/     # Modal buat tiket, detail eskalasi DPD/DPP, portal helpdesk anggota
│   ├── members/      # Form 6-Tab (18 Butir), Detail Anggota, KTA PDF, Bulk Edit, Import CSV
│   ├── profile/      # Panel Full Backup & Restore JSON khusus Superadmin
│   └── youth/        # Grafik DPD Youth, Form Youth, Import CSV Youth, Badge & Kontak WA/IG
├── context/          # AuthContext, DataCacheContext (0ms cache + F5 revalidate), ThemeContext, UIContext, ToastContext
├── lib/              # Supabase client, exportYouthPdf, youthCsv, backupRestore, import/export anggota, KTA, kompresi gambar
├── pages/            # Dashboard, Members, Youth, DpdGovernance, Helpdesk, AdminDpd, Profile, Help, MemberPortal, MemberClaim, Verify
├── types/            # Tipe TypeScript (Anggota, Youth, Helpdesk, DPD Governance, Profile)
└── utils/            # Kalkulator Completeness Anggota & Health Score / Alert Musda 18 DPD
supabase/
└── migrations/       # Script migrasi SQL skema, RLS, dan RPC Supabase
```

---

## Panduan Instalasi Lokal

### Prasyarat
- **Node.js** versi `18+` (disarankan LTS `20+`)
- **npm** versi `9+`
- Proyek **Supabase** aktif (PostgreSQL, Auth, Storage, & Edge Functions)

### 1. Clone Repository & Pasang Dependensi
```bash
git clone <url-repository-anda>
cd cms-anggota-himki
npm install
```

### 2. Konfigurasi Variabel Lingkungan (`.env`)
Buat file `.env` di root proyek (jangan pernah melakukan *commit* kunci produksi/service role ke repositori):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-public-key
```

| Variabel | Wajib | Keterangan |
| --- | :---: | --- |
| `VITE_SUPABASE_URL` | Ya | URL endpoint proyek Supabase Anda |
| `VITE_SUPABASE_ANON_KEY` | Ya | Kunci publik (`anon` / `publishable`) Supabase untuk klien frontend |

> **Catatan Edge Function (`create-admin-user`):** Pastikan Edge Function `create-admin-user` telah dideploy di proyek Supabase Anda dengan secret bawaan `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` agar fitur **Tambah User** pada halaman Manajemen Admin DPD berjalan optimal.

### 3. Migrasi Database Supabase
Jalankan script SQL di folder `supabase/migrations/` melalui **Supabase SQL Editor** sesuai urutan berikut:
1. `supabase/migrations/2026_kta_admin.sql`
2. `supabase/migrations/2026_ekspor.sql`
3. `supabase/migrations/2026_verify_rpc.sql`
4. `supabase/migrations/2026_formulir_18_butir.sql`
5. `supabase/migrations/2026_governance_phase1.sql`
6. `supabase/migrations/2026_member_portal_phase2.sql`
7. `supabase/migrations/2026_helpdesk_tiket.sql`
8. Pastikan tabel `public.youth_members` beserta kebijakan RLS pengurus aktif di database Supabase.

### 4. Menjalankan Aplikasi

```bash
# Server pengembangan lokal (Vite HMR)
npm run dev

# Pemeriksaan tipe TypeScript
npm run typecheck

# Build produksi (TypeScript check + Vite bundle)
npm run build

# Pratinjau hasil build produksi secara lokal
npm run preview
```

---

## Lisensi & Kepemilikan

Dikembangkan untuk keperluan operasional resmi **Himpunan Industri Mebel dan Kerajinan Indonesia (HIMKI)** — `anggota.himki.id`.
