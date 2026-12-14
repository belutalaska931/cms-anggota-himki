export const BADAN_USAHA = ['PT', 'CV', 'UD', 'FA', 'Koperasi', 'Lainnya'] as const
export const SKALA_USAHA = ['UMKM', 'UKM', 'Menengah', 'PT Besar'] as const
export const STATUS_KEANGGOTAAN = ['Aktif', 'Non-Aktif', 'Pending Verifikasi'] as const

export const STATUS_IURAN = [
  'Lunas',
  'Menunggu Pembayaran',
  'Menunggak',
  'Belum Terdata',
] as const

export const PROGRAM_PARTISIPASI_OPTIONS = [
  'IFEX',
  'Trade Expo Indonesia (TEI)',
  'HIMKI Academy',
  'Furniture Bootcamp',
  'Kurasi / PKE LPEI',
  'Misi Dagang / Pameran Luar Negeri',
  'Lainnya',
] as const

export const STATUS_BADAN_USAHA_OPTIONS = [
  'Swasta Nasional',
  'BUMN',
  'BUMD',
  'PMDN',
  'PMA',
  'BIRO',
  'Perorangan',
  'Lainnya',
] as const

export const BIDANG_FURNITURE_OPTIONS = ['Kayu', 'Rotan', 'Bambu', 'Metal', 'Plastik'] as const
export const BIDANG_KERAJINAN_OPTIONS = ['Kayu', 'Rotan', 'Bambu', 'Metal', 'Keramik'] as const
export const BIDANG_PENDUKUNG_OPTIONS = ['Kayu Olahan', 'Mesin/Aksesoris'] as const

export const DOKUMEN_LEGALITAS_OPTIONS = [
  '1) NIB',
  '2) NPWP',
  '3) IUI',
  '4) TDI',
  '5) SIUP',
  '6) TDP',
  '7) Surat Izin Lokasi',
  '8) Izin AMDAL',
  '9) UKL-UPL / SPPL',
  '10) Dokumen Legalitas Lainnya / Izin PIRT (khusus IKM)',
] as const

export const SERTIFIKAT_OPTIONS = ['FSC', 'BSCI', 'SNI', 'ISO', 'Fair Trade', 'COC', 'SVLK'] as const

export const NEGARA_EKSPOR_POPULER = [
  'Amerika Serikat',
  'Jepang',
  'Jerman',
  'Belanda',
  'Inggris',
  'Prancis',
  'Italia',
  'Spanyol',
  'Australia',
  'Korea Selatan',
  'Singapura',
  'Uni Emirat Arab',
  'Tiongkok',
] as const

export type BadanUsaha = (typeof BADAN_USAHA)[number]
export type SkalaUsaha = (typeof SKALA_USAHA)[number]
export type StatusKeanggotaan = (typeof STATUS_KEANGGOTAAN)[number]
export type StatusIuran = (typeof STATUS_IURAN)[number]
export type ProgramPartisipasiKategori = (typeof PROGRAM_PARTISIPASI_OPTIONS)[number]

export interface RiwayatPartisipasiItem {
  id: string
  kategori: string
  tahun: number
  keterangan: string
}

export interface AlamatPabrik {
  alamat: string
  email: string
  website: string
  telp: string
  fax: string
}

export interface AlamatShowroom {
  alamat: string
  telp: string
  fax: string
}

export interface BidangUsahaJson {
  furniture: string[]
  furniture_lainnya: string
  kerajinan: string[]
  kerajinan_lainnya: string
  pendukung: string[]
  pendukung_lainnya: string
}

export interface ProdukDetailJson {
  mebel: string
  kerajinan: string
  lainnya: string
}

export interface KebutuhanBahanBakuJson {
  kayu_m3: string
  rotan_ton: string
  bambu: string
  metal_besi: string
  panel_board: string
  lainnya_nama: string
  lainnya_jumlah: string
}

export interface DokumenLegalitasJson {
  checklist: string[]
  link_gdrive: string
  file_path: string | null
  file_name: string | null
}

export interface Anggota {
  id: string
  nomor_anggota: string
  nama_perusahaan: string
  badan_usaha: BadanUsaha
  skala_usaha: SkalaUsaha
  dpd_id: string
  alamat_lengkap: string
  kota_kabupaten: string
  email_utama: string
  telepon_pic: string
  nama_pic: string
  website_url: string | null
  katalog_url: string | null
  status_keanggotaan: StatusKeanggotaan
  logo_url: string | null
  dokumen_legalitas_url: string | null
  created_at?: string
  updated_at?: string
  tanggal_terbit_kta?: string | null
  berlaku_sampai?: string | null
  is_ekspor?: boolean | null
  negara_tujuan_ekspor?: string[] | null
  nilai_ekspor_usd?: number | null
  // Butir 1–18 Formulir Resmi HIMKI
  status_badan_usaha?: string[] | null
  tahun_berdiri?: number | null
  nomor_npwp?: string | null
  alamat_npwp?: string | null
  fax_kantor?: string | null
  alamat_pabrik?: AlamatPabrik | null
  alamat_showroom?: AlamatShowroom | null
  nama_owner?: string | null
  no_hp_owner?: string | null
  omset_tahunan_idr?: number | null
  pasar_dalam_negeri_persen?: number | null
  pasar_luar_negeri_persen?: number | null
  bidang_usaha?: BidangUsahaJson | null
  produk_detail?: ProdukDetailJson | null
  merek_produk?: string | null
  kategori_produk?: string | null
  kebutuhan_bahan_baku?: KebutuhanBahanBakuJson | null
  kapasitas_pcs_bulan?: number | null
  kapasitas_container_bulan?: number | null
  tenaga_kerja_tetap?: number | null
  tenaga_kerja_tidak_tetap?: number | null
  dokumen_legalitas?: DokumenLegalitasJson | null
  sertifikat_dimiliki?: string[] | null
  foto_produk_urls?: string[] | null
  // Keaktifan Organisasi, Iuran & Partisipasi Program HIMKI
  status_iuran?: StatusIuran | null
  tahun_iuran_terakhir?: number | null
  riwayat_partisipasi?: RiwayatPartisipasiItem[] | null
  // Ikatan Akun Portal Mandiri Anggota (Fase 2)
  user_id?: string | null
  dpd?: { id: string; name: string } | null
}

export type AnggotaInput = Omit<Anggota, 'id' | 'created_at' | 'updated_at' | 'dpd' | 'user_id'>
