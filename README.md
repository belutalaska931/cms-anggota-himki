# CMS Anggota & Tata Kelola 18 DPD HIMKI (`anggota.himki.id`)

**National Association Intelligence & DPD Governance Hub** milik **Dewan Pengurus Pusat Himpunan Industri Mebel dan Kerajinan Indonesia (DPP HIMKI)**.

Platform ini dirancang sebagai pusat kendali data keanggotaan nasional, pemantauan kesehatan tata kelola 18 Dewan Pengurus Daerah (DPD), penerbitan Kartu Tanda Anggota (KTA) digital terverifikasi QR, serta analitik potensi ekspor dan keaktifan program asosiasi secara *real-time*.

---

## Tech Stack Utama

- **Frontend**: [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) + [Vite](https://vitejs.dev/)
- **Styling & UI**: [Tailwind CSS](https://tailwindcss.com/) (identitas visual resmi HIMKI Deep Teal `#0D6E62` & Warm Teak Gold `#D4A338`, dukungan penuh *Dark Mode* & *Privacy Mode*) + [Lucide Icons](https://lucide.dev/)
- **Backend & Database**: [Supabase](https://supabase.com/) (PostgreSQL, Auth, Row Level Security / RLS, Private & Public Storage, dan RPC)
- **Visualisasi & Peta**: [Recharts](https://recharts.org/) & [`@svg-maps/indonesia`](https://www.npmjs.com/package/@svg-maps/indonesia)
- **KTA Digital & PDF**: [`qrcode.react`](https://www.npmjs.com/package/qrcode.react), `html2canvas`, & `jspdf`
- **Deployment**: [Vercel](https://vercel.com/) (SPA routing via `vercel.json`)

---

## Fitur Utama

### 1. Executive Dashboard & Peta Klaster 18 DPD
- **Peta Sebaran Interaktif 18 DPD**: Mendukung tampilan **Klaster Nasional** (Aceh hingga Sulawesi Tengah) serta **Zoom Pulau Jawa (11 DPD)** dengan interaksi sinkron antara pin peta, diagram batang vertikal, dan panel ringkasan wilayah.
- **Analitik Komposisi & Ekspor**: Grafik donat proporsi **Skala Usaha** (`UMKM`, `UKM`, `Menengah`, `PT Besar`), **Badan Usaha**, dan **Orientasi Pasar** (*Eksportir* vs *Pasar Lokal*) lengkap dengan akumulasi nilai ekspor (USD/tahun) dan tabel rincian eksportir beserta negara tujuan.
- **Skor Kelengkapan Data**: Indikator persentase kelengkapan profil perusahaan berdasarkan 17 atribut utama Formulir Resmi HIMKI.

### 2. Manajemen Keanggotaan 18 Butir Formulir Resmi HIMKI & Log Program
- **Form Terstruktur Multi-Tab (18 Butir Resmi + Program & Iuran)**:
  1. **Profil & Legalitas**: Nomor anggota, wilayah DPD, badan usaha (`PT`, `CV`, `UD`, `FA`, `Koperasi`, `Lainnya`), status badan usaha (`Swasta Nasional`, `BUMN`, `BUMD`, `PMDN`, `PMA`, `BIRO`, `Perorangan`, `Lainnya`), tahun berdiri, NPWP, skala usaha, status keanggotaan, masa berlaku KTA, dan kompresi logo otomatis.
  2. **Alamat Kantor, Pabrik & Showroom**: Data lengkap *Office*, *Factory*, dan *Showroom* beserta fitur salin cepat antar alamat.
  3. **Pimpinan, Omset & Orientasi Pasar**: Data Owner & PIC, omset tahunan (IDR), proporsi pasar domestik vs ekspor, negara tujuan ekspor, dan nilai ekspor (USD).
  4. **Bidang Usaha, Produk & Kapasitas**: Klasifikasi Furniture/Kerajinan/Pendukung, merek & detail produk, kebutuhan bahan baku, kapasitas produksi (pcs & container/bulan), serta jumlah tenaga kerja tetap dan tidak tetap.
  5. **Dokumen Legalitas, Sertifikat & Foto Produk**: Checklist dokumen legalitas, tautan Google Drive, unggah berkas legalitas ke *private bucket* (`himki-dokumen`) yang diakses melalui **Signed URL**, sertifikasi (`FSC`, `BSCI`, `SNI`, `ISO`, `Fair Trade`, `COC`, `SVLK`, dll.), serta galeri foto produk terkompresi otomatis.
  6. **Keaktifan Organisasi, Iuran & Log Partisipasi Program**: Pelacakan status iuran tahunan (`Lunas`, `Menunggu Pembayaran`, `Menunggak`, `Belum Terdata`), tahun iuran terakhir, serta log partisipasi program nasional (**IFEX**, **Trade Expo Indonesia / TEI**, **HIMKI Academy**, **Furniture Bootcamp**, **Kurasi / PKE LPEI**, **Misi Dagang / Pameran Luar Negeri**, dan **Lainnya**) lengkap dengan filter cepat kurasi anggota di tabel utama.
- **Operasional Massal & Integrasi**: *Floating Bulk Edit*, *Import CSV* (Mode *Upsert* & *Wipe & Replace* khusus Superadmin), *Export CSV/Excel*, dan *Export JSON Wix CMS* untuk sinkronisasi direktori `himki.id`.

### 3. Tata Kelola & Scorecard 18 DPD (`/dpd-governance`)
- **Health Score DPD Otomatis (0–100%)**: Dihitung langsung dari data riil berdasarkan bobot:
  - `40%` — Rata-rata skor kelengkapan data anggota di DPD terkait.
  - `30%` — Kelengkapan profil kepengurusan SK (`ketua_dpd`, `nomor_sk`, `masa_bakti_selesai`, `alamat_sekretariat`).
  - `30%` — Keaktifan organisasi (anggota aktif > 0 serta kepemilikan aset showroom / program daerah).
- **Tracker Masa Bakti SK & Alert Musda**:
  - **Merah (`Wajib Musda / Masa Bakti Habis`)**: Masa bakti telah habis atau tersisa `< 90 hari` (H-3 bulan).
  - **Kuning (`Persiapan Musda`)**: Sisa masa bakti `90–180 hari` (H-6 bulan).
  - **Hijau (`SK Aktif`)**: Sisa masa bakti `> 180 hari`.
  - **Abu-abu (`SK Belum Diinput`)**: Tanggal berakhir masa bakti belum diisi.
- **Direktori Aset & Agenda Pembinaan Daerah**: Pencatatan aset showroom bersama/sentra IKM (misal: *Furniparc Solo Raya*) dan program pembinaan UKM daerah per DPD.

### 4. KTA Digital & Verifikasi Publik Berbasis QR UUID (`/verify/:uuid`)
- Penerbitan **Kartu Tanda Anggota (KTA) Digital** berformat PDF *landscape* resolusi tinggi dengan QR Code permanen berbasis **UUIDv4**.
- Halaman verifikasi publik (`/verify` & `/verify/:lookupKey`) melalui Supabase RPC dengan desain **anti-enumerasi** untuk memastikan keaslian status keanggotaan tanpa mengekspos data sensitif perusahaan.

### 5. Keamanan & RBAC 3 Lapis
- **Kontrol Akses Berbasis Peran (PostgreSQL RLS)**:
  - `superadmin_dpp` (**Superadmin IT**): Akses penuh seluruh 18 DPD, Manajemen Akun Admin, Audit Log, Export JSON Wix CMS, dan satu-satunya peran yang berwenang melakukan penghapusan permanen data anggota.
  - `admin_pusat` (**Admin Sekretariat DPP**): Mengelola data anggota dan tata kelola seluruh 18 DPD tanpa akses hapus permanen, manajemen akun, maupun Audit Log.
  - `admin_dpd` (**Admin DPD Wilayah**): Mengelola data anggota wilayah DPD miliknya (DPD terkunci otomatis), melihat ringkasan nasional Tata Kelola 18 DPD, serta mengedit profil/aset/program milik DPD wilayahnya sendiri.
- **Hardening Keamanan Aplikasi**: Sanitasi URL anti-XSS (`http:`/`https:` strict), *Signed URL* berbatas waktu untuk dokumen legalitas privat, mitigasi *CSV Formula Injection* saat ekspor, serta *Privacy Mode* untuk menyamarkan email dan nomor telepon saat presentasi.

---

## Struktur Direktori Ringkas

```text
src/
├── components/
│   ├── admin/        # Modal tambah user & panel Audit Log
│   ├── dashboard/    # KPI Cards, Peta 18 DPD, Donat Komposisi, Tabel Eksportir
│   ├── dpd/          # Modal Tata Kelola, Aset Showroom & Program Daerah DPD
│   └── members/      # Form 6-Tab, Detail 18 Butir, KTA PDF, Bulk Edit, Import CSV
├── context/          # AuthContext, ToastContext, UIContext (Dark/Privacy/Sidebar)
├── lib/              # Supabase client, kompresi gambar, formatter, export/import, KTA
├── pages/            # Dashboard, Members, DpdGovernance, AdminDpd, Profile, Help, Verify
├── types/            # Definisi tipe TypeScript (Anggota, DPD Governance, Profile)
└── utils/            # Kalkulator Completeness Anggota & Health Score / Musda 18 DPD
supabase/
└── migrations/       # Script migrasi SQL Supabase
```

---

## Panduan Instalasi Lokal

### Prasyarat
- **Node.js** versi `18+` (disarankan LTS `20+`)
- **npm** versi `9+`
- Proyek **Supabase** aktif (PostgreSQL + Auth + Storage)

### 1. Clone Repository & Install Dependensi
```bash
git clone <url-repository-anda>
cd cms-anggota-himki
npm install
```

### 2. Konfigurasi Variabel Lingkungan (`.env`)
Buat file `.env` di root proyek dan isi dengan kredensial proyek Supabase Anda (jangan pernah membagikan atau melakukan *commit* kunci asli ke repositori):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-public-key
```

### 3. Jalankan Migrasi Database Supabase
Jalankan file migrasi SQL di folder `supabase/migrations/` melalui **Supabase SQL Editor** sesuai urutan kebutuhan fitur:
1. `supabase/migrations/2026_kta_admin.sql`
2. `supabase/migrations/2026_ekspor.sql`
3. `supabase/migrations/2026_verify_rpc.sql`
4. `supabase/migrations/2026_formulir_18_butir.sql`
5. `supabase/migrations/2026_governance_phase1.sql`

### 4. Menjalankan Aplikasi

```bash
# Jalankan server pengembangan lokal (Vite HMR)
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

Dikembangkan untuk keperluan internal operasional **Dewan Pengurus Pusat Himpunan Industri Mebel dan Kerajinan Indonesia (DPP HIMKI)** — `anggota.himki.id`.
